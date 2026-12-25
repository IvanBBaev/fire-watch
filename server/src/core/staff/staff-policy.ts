/**
 * The staff plane's authorization rules, as pure functions (TASKS I1; 05 §5.4.3, C3, A3).
 *
 * 05 names four roles and says what each may and may not do. This module turns that list
 * into one table ({@link STAFF_PERMISSIONS}) and two decisions:
 *
 *   * {@link staffMay}: may this staff principal take this action at all? A principal whose
 *     session has not passed a second factor may do nothing — 2FA is mandatory (C3), so
 *     "signed in, 2FA pending" is a state with no powers, not a weaker role.
 *   * {@link decideBroadcastApproval}: the two-person rule (A3). The approver must hold
 *     `alert-operator`, be 2FA'd with a security key, and be a different human from the
 *     creator. A second account is not a second human, so the rule also compares who let
 *     each of them in, how long ago, and which key they used (review 28 E-5).
 *   * {@link decideSoloRelease}: what one operator may do while no such second person
 *     exists (ADR-004 A1.4).
 *
 * The separation 05 asks for is visible in the table rather than in branches: `editor`
 * holds no `notification.*` action, `alert-operator` holds no `incident.*` action, and
 * `admin` inherits nothing — "does not inherit send rights" is the absence of a row.
 *
 * What is not here: the second-factor mechanisms themselves (WebAuthn, TOTP — the TOTP
 * arithmetic is `adapters/crypto/totp.ts`), the staff session store, and the HTTP plane on
 * its own subdomain. No approval surface calls the two decisions yet; the one that is built
 * must, and must write both identities to the audit trail.
 */

import { SOLO_COOLOFF_MS } from '../alerts/outbox.js';
import { ALERT_BUDGETS, clampToShipped } from '../config/alert-budgets.js';
import type { AlertBudgetParams } from '../config/alert-budgets.js';
import type { EpochMs } from '../ports/clock.js';

export const STAFF_ROLES = ['editor', 'alert-operator', 'moderator', 'admin'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const STAFF_ACTIONS = [
  'incident.draft',
  'incident.review',
  'incident.publish',
  'notification.approve',
  'report.moderate',
  'staff.manage',
  'config.edit',
  'audit.read',
] as const;
export type StaffAction = (typeof STAFF_ACTIONS)[number];

/**
 * 05 §5.4.3, role by role. `incident.review` sits with `editor`: the C4 second review is a
 * second *editor*, and the incident workflow (`incident-log-workflow.ts`) refuses anyone
 * who wrote the version as its reviewer. `audit.read` is `admin` only — the trail is
 * evidence about staff, so the people it records do not curate their own view of it.
 */
export const STAFF_PERMISSIONS: Readonly<Record<StaffRole, readonly StaffAction[]>> = {
  editor: ['incident.draft', 'incident.review', 'incident.publish'],
  'alert-operator': ['notification.approve'],
  moderator: ['report.moderate'],
  admin: ['staff.manage', 'config.edit', 'audit.read'],
};

export interface StaffPrincipal {
  readonly staffId: string;
  readonly roles: readonly StaffRole[];
  /** True only once this session has passed WebAuthn, TOTP or a recovery code. */
  readonly secondFactorVerified: boolean;
}

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === 'string' && (STAFF_ROLES as readonly string[]).includes(value);
}

export function staffMay(principal: StaffPrincipal, action: StaffAction): boolean {
  if (!principal.secondFactorVerified) return false;
  return principal.roles.some((role) => STAFF_PERMISSIONS[role].includes(action));
}

/** A member let in more recently than this is not yet an independent second person. */
export const ADMISSION_SETTLING_MS = 7 * 86_400_000;

/** One side of a two-person decision: the session's powers plus where the member came from. */
export interface BroadcastParty {
  readonly principal: StaffPrincipal;
  /** `StaffMember.admittedAt`: creation, or the latest re-admission. */
  readonly admittedAt: EpochMs;
  /** `StaffMember.admittedBy`; null when unrecorded, which is refused. */
  readonly admittedBy: string | null;
  /** The WebAuthn credential this session was verified with; null for any other factor. */
  readonly credentialId: string | null;
}

export type BroadcastRefusal =
  | 'second_factor_missing'
  | 'not_alert_operator'
  | 'same_person'
  | 'security_key_required'
  | 'same_credential'
  | 'admission_unknown'
  | 'admitted_by_creator'
  | 'admitted_too_recently';

export type BroadcastApprovalDecision =
  { readonly kind: 'approved' } | { readonly kind: 'refused'; readonly reason: BroadcastRefusal };

/**
 * A3: creator ≠ approver, both 2FA'd; the approver holds `alert-operator`, used a security
 * key the creator did not, and was not let in by the creator. Neither side may have been let
 * in within {@link ADMISSION_SETTLING_MS}, so an account made for the occasion serves on
 * neither side of the decision.
 *
 * The approver may have admitted the creator: a two-person team has to start somewhere. The
 * cost is that an operator who keeps an aged second account can still pass; software cannot
 * tell that apart from two people, which is why solo work goes through
 * {@link decideSoloRelease} and is recorded as solo.
 */
export function decideBroadcastApproval(
  creator: BroadcastParty,
  approver: BroadcastParty,
  at: EpochMs,
): BroadcastApprovalDecision {
  if (!creator.principal.secondFactorVerified || !approver.principal.secondFactorVerified) {
    return refused('second_factor_missing');
  }
  if (!staffMay(approver.principal, 'notification.approve')) return refused('not_alert_operator');
  if (creator.principal.staffId === approver.principal.staffId) return refused('same_person');
  if (approver.credentialId === null) return refused('security_key_required');
  if (approver.credentialId === creator.credentialId) return refused('same_credential');
  if (creator.admittedBy === null || approver.admittedBy === null) {
    return refused('admission_unknown');
  }
  if (approver.admittedBy === creator.principal.staffId) return refused('admitted_by_creator');
  // Negated so that a NaN or a future admission refuses too.
  const settled = (party: BroadcastParty): boolean =>
    at - party.admittedAt >= ADMISSION_SETTLING_MS;
  if (!settled(creator) || !settled(approver)) return refused('admitted_too_recently');
  return { kind: 'approved' };
}

function refused(reason: BroadcastRefusal): { kind: 'refused'; reason: BroadcastRefusal } {
  return { kind: 'refused', reason };
}

export interface SoloReleaseRequest {
  readonly operator: Pick<BroadcastParty, 'principal' | 'credentialId'>;
  /** Whether any other member could approve under {@link decideBroadcastApproval}. */
  readonly secondPersonAvailable: boolean;
  /** The event whose deferred rows are released; null for a notice about no event. */
  readonly eventId: string | null;
  /** What the operator typed after re-reading the impact preview. */
  readonly typedEventId: string;
  /** `decided_at` of the newest row in the batch: the whole batch must have cooled off. */
  readonly newestDecidedAt: EpochMs;
  readonly soloReleasesForEvent: number;
  /** Solo releases inside the rolling window of `selfApprovalCaps`. */
  readonly soloReleasesInWindow: number;
}

export type SoloReleaseRefusal =
  | 'second_factor_missing'
  | 'not_alert_operator'
  | 'security_key_required'
  | 'second_person_available'
  | 'not_an_event_release'
  | 'preview_not_confirmed'
  | 'cooloff_not_served'
  | 'event_cap_reached'
  | 'window_cap_reached';

/**
 * ADR-004 A1.4's single-operator mode, `approval_mode = 'solo_cooloff'`: one operator may
 * release one event's rows held above budget B, after the cool-off, having re-read the
 * preview, within the caps. It can never send a notice that belongs to no event, and it
 * raises neither B nor G — a released row still passes the gateway's ceilings.
 */
export function decideSoloRelease(
  request: SoloReleaseRequest,
  at: EpochMs,
  budgets: AlertBudgetParams = ALERT_BUDGETS.values,
):
  | { readonly kind: 'approved' }
  | { readonly kind: 'refused'; readonly reason: SoloReleaseRefusal } {
  const refuse = (reason: SoloReleaseRefusal) => ({ kind: 'refused', reason }) as const;
  const { operator } = request;
  const caps = clampToShipped(budgets).selfApprovalCaps;
  if (!operator.principal.secondFactorVerified) return refuse('second_factor_missing');
  if (!staffMay(operator.principal, 'notification.approve')) return refuse('not_alert_operator');
  if (operator.credentialId === null) return refuse('security_key_required');
  if (request.secondPersonAvailable) return refuse('second_person_available');
  if (request.eventId === null) return refuse('not_an_event_release');
  if (request.typedEventId !== request.eventId) return refuse('preview_not_confirmed');
  if (!(at - request.newestDecidedAt >= SOLO_COOLOFF_MS)) return refuse('cooloff_not_served');
  if (!(request.soloReleasesForEvent < caps.perEvent)) return refuse('event_cap_reached');
  if (!(request.soloReleasesInWindow < caps.perWindow)) return refuse('window_cap_reached');
  return { kind: 'approved' };
}
