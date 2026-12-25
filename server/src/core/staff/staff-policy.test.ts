import { describe, expect, it } from 'vitest';

import { SOLO_COOLOFF_MS } from '../alerts/outbox.js';
import { ALERT_BUDGETS } from '../config/alert-budgets.js';
import {
  ADMISSION_SETTLING_MS,
  STAFF_ACTIONS,
  STAFF_PERMISSIONS,
  STAFF_ROLES,
  decideBroadcastApproval,
  decideSoloRelease,
  isStaffRole,
  staffMay,
  type BroadcastParty,
  type SoloReleaseRequest,
  type StaffPrincipal,
  type StaffRole,
} from './staff-policy.js';

const member = (
  staffId: string,
  roles: StaffRole[],
  secondFactorVerified = true,
): StaffPrincipal => ({
  staffId,
  roles,
  secondFactorVerified,
});

describe('the role table is 05 §5.4.3', () => {
  it('editors cannot send notifications at all (C3)', () => {
    expect(STAFF_PERMISSIONS.editor.some((action) => action.startsWith('notification.'))).toBe(
      false,
    );
  });

  it('alert-operators cannot edit incidents (content and reach are separate powers)', () => {
    expect(
      STAFF_PERMISSIONS['alert-operator'].some((action) => action.startsWith('incident.')),
    ).toBe(false);
  });

  it('admin does not inherit send rights, nor incident editing', () => {
    expect(staffMay(member('a', ['admin']), 'notification.approve')).toBe(false);
    expect(staffMay(member('a', ['admin']), 'incident.publish')).toBe(false);
  });

  it('moderators hold the report queue and nothing else', () => {
    expect(STAFF_PERMISSIONS.moderator).toEqual(['report.moderate']);
  });

  it('every action is granted to exactly one role', () => {
    for (const action of STAFF_ACTIONS) {
      expect(STAFF_ROLES.filter((role) => STAFF_PERMISSIONS[role].includes(action))).toHaveLength(
        1,
      );
    }
  });

  it('recognises exactly the four roles', () => {
    expect(STAFF_ROLES.every(isStaffRole)).toBe(true);
    for (const value of ['Editor', 'operator', 'root', '', null, 3]) {
      expect(isStaffRole(value)).toBe(false);
    }
  });
});

describe('staffMay', () => {
  it('grants nothing before the second factor (2FA mandatory, C3)', () => {
    const pending = member('e', [...STAFF_ROLES], false);
    for (const action of STAFF_ACTIONS) expect(staffMay(pending, action)).toBe(false);
  });

  it('unions the roles a member holds', () => {
    const both = member('e', ['editor', 'alert-operator']);
    expect(staffMay(both, 'incident.publish')).toBe(true);
    expect(staffMay(both, 'notification.approve')).toBe(true);
    expect(staffMay(both, 'staff.manage')).toBe(false);
  });

  it('a member with no roles may do nothing', () => {
    for (const action of STAFF_ACTIONS) expect(staffMay(member('x', []), action)).toBe(false);
  });
});

const NOW = Date.UTC(2027, 6, 1);
const DAY = 86_400_000;

const party = (
  principal: StaffPrincipal,
  overrides: Partial<Omit<BroadcastParty, 'principal'>> = {},
): BroadcastParty => ({
  principal,
  admittedAt: NOW - 30 * DAY,
  admittedBy: 'root',
  credentialId: `key-${principal.staffId}`,
  ...overrides,
});

describe('decideBroadcastApproval: the two-person rule (A3)', () => {
  const creator = party(member('c', ['editor', 'alert-operator']));
  const operator = party(member('o', ['alert-operator']));
  const reason = (reason: string) => ({ kind: 'refused', reason });

  it('approves an independent alert-operator with their own security key', () => {
    expect(decideBroadcastApproval(creator, operator, NOW)).toEqual({ kind: 'approved' });
  });

  it('refuses self-approval even when the creator holds alert-operator', () => {
    expect(decideBroadcastApproval(creator, creator, NOW)).toEqual(reason('same_person'));
  });

  it('refuses an approver without the role — admin included', () => {
    for (const roles of [['editor'], ['admin'], ['moderator']] as StaffRole[][]) {
      expect(decideBroadcastApproval(creator, party(member('o', roles)), NOW)).toEqual(
        reason('not_alert_operator'),
      );
    }
  });

  it('refuses when either side has not passed 2FA', () => {
    const pending = party(member('p', ['alert-operator'], false));
    expect(decideBroadcastApproval(pending, operator, NOW)).toEqual(
      reason('second_factor_missing'),
    );
    expect(decideBroadcastApproval(creator, pending, NOW)).toEqual(reason('second_factor_missing'));
  });

  it('refuses an approver the creator let in, however long ago', () => {
    const puppet = party(member('o', ['alert-operator']), { admittedBy: 'c', admittedAt: 0 });
    expect(decideBroadcastApproval(creator, puppet, NOW)).toEqual(reason('admitted_by_creator'));
  });

  it('lets the founder approve what the second person they admitted has created', () => {
    const second = party(member('c', ['editor']), { admittedBy: 'o' });
    const founder = party(member('o', ['alert-operator']), { admittedBy: 'o' });
    expect(decideBroadcastApproval(second, founder, NOW)).toEqual({ kind: 'approved' });
  });

  it('refuses either side admitted less than seven days ago, and accepts exactly seven', () => {
    const at = (admittedAt: number, id: string) =>
      party(member(id, ['alert-operator']), { admittedAt });
    const settled = NOW - ADMISSION_SETTLING_MS;
    expect(ADMISSION_SETTLING_MS).toBe(7 * DAY);
    expect(decideBroadcastApproval(creator, at(settled + 1, 'o'), NOW)).toEqual(
      reason('admitted_too_recently'),
    );
    expect(decideBroadcastApproval(at(settled + 1, 'c'), operator, NOW)).toEqual(
      reason('admitted_too_recently'),
    );
    expect(decideBroadcastApproval(creator, at(settled, 'o'), NOW)).toEqual({ kind: 'approved' });
    expect(decideBroadcastApproval(creator, at(Number.NaN, 'o'), NOW)).toEqual(
      reason('admitted_too_recently'),
    );
  });

  it('refuses a shared key, an approver without one, and an unrecorded admission', () => {
    const o = member('o', ['alert-operator']);
    expect(decideBroadcastApproval(creator, party(o, { credentialId: 'key-c' }), NOW)).toEqual(
      reason('same_credential'),
    );
    expect(decideBroadcastApproval(creator, party(o, { credentialId: null }), NOW)).toEqual(
      reason('security_key_required'),
    );
    expect(decideBroadcastApproval(creator, party(o, { admittedBy: null }), NOW)).toEqual(
      reason('admission_unknown'),
    );
  });
});

describe('decideSoloRelease: the single-operator mode (ADR-004 A1.4)', () => {
  const request: SoloReleaseRequest = {
    operator: party(member('o', ['alert-operator'])),
    secondPersonAvailable: false,
    eventId: 'fw-2027-abcde',
    typedEventId: 'fw-2027-abcde',
    newestDecidedAt: NOW - SOLO_COOLOFF_MS,
    soloReleasesForEvent: 0,
    soloReleasesInWindow: 1,
  };

  it('releases one cooled-off event the operator has re-read', () => {
    expect(decideSoloRelease(request, NOW)).toEqual({ kind: 'approved' });
  });

  it.each<[string, Partial<SoloReleaseRequest>]>([
    ['second_factor_missing', { operator: party(member('o', ['alert-operator'], false)) }],
    ['not_alert_operator', { operator: party(member('o', ['admin'])) }],
    [
      'security_key_required',
      { operator: party(member('o', ['alert-operator']), { credentialId: null }) },
    ],
    ['second_person_available', { secondPersonAvailable: true }],
    ['not_an_event_release', { eventId: null, typedEventId: '' }],
    ['preview_not_confirmed', { typedEventId: 'fw-2027-abcdf' }],
    ['cooloff_not_served', { newestDecidedAt: NOW - SOLO_COOLOFF_MS + 1 }],
    ['event_cap_reached', { soloReleasesForEvent: 1 }],
    ['window_cap_reached', { soloReleasesInWindow: 2 }],
  ])('refuses with %s', (reason, change) => {
    expect(decideSoloRelease({ ...request, ...change }, NOW)).toEqual({ kind: 'refused', reason });
  });

  it('cannot be loosened by a caller-supplied budget', () => {
    const loose = {
      ...ALERT_BUDGETS.values,
      selfApprovalCaps: { perEvent: 9, perWindow: 9, windowMs: 1 },
    };
    expect(decideSoloRelease({ ...request, soloReleasesForEvent: 1 }, NOW, loose)).toEqual({
      kind: 'refused',
      reason: 'event_cap_reached',
    });
  });
});
