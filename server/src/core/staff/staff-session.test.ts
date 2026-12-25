import { describe, expect, it } from 'vitest';

import type { AuthTokens } from '../ports/auth-stores.js';
import { epochMsFromIso } from '../ports/clock.js';
import type {
  StaffRecoveryCodes,
  StaffSessionStore,
  StaffStore,
  StaffTotpCodes,
  StaffWebAuthnCeremonies,
  StoredStaffSession,
  StoredWebAuthnCredential,
} from '../ports/staff-stores.js';
import {
  authenticateStaffSession,
  beginTotpEnrollment,
  beginWebAuthn,
  disableStaffMember,
  finishTotpEnrollment,
  finishWebAuthnAssertion,
  finishWebAuthnRegistration,
  offboardStaffMember,
  readmitStaffMember,
  removeStaffTotpFactor,
  removeWebAuthnCredential,
  startStaffSession,
  useRecoveryCode,
  useTotpCode,
  type StaffSessionDeps,
} from './staff-session.js';
import { STAFF_SESSION_POLICY, type StoredChallenge } from './staff-session-policy.js';

const AT = epochMsFromIso('2026-10-22T08:00:00Z');
const STAFF = 'staff-1';
const KEY = new Uint8Array([7, 7, 7]);
const COLLEAGUE_KEY = new Uint8Array([8, 8, 8]);

/** In-memory fakes with just enough behaviour to drive the flows. */
function world(
  options: { factors?: number; credential?: boolean; assertion?: boolean; totp?: boolean } = {},
) {
  let tokenSeq = 0;
  let lastTotpStep: number | null = null;
  const failures = new Map<string, number>();
  const sessions = new Map<string, StoredStaffSession & { tokenHash: string }>();
  const challenges = new Map<string, StoredChallenge>();
  const credentials: StoredWebAuthnCredential[] =
    options.credential === false
      ? []
      : [
          {
            credentialId: KEY,
            staffId: STAFF,
            publicKeyCose: new Uint8Array(32),
            algorithm: -7,
            signCount: 1,
            backupEligible: false,
            label: 'key',
            enrolledAt: AT,
            lastUsedAt: null,
          },
        ];
  const calls: string[] = [];
  const hex = (bytes: Uint8Array) => [...bytes].join(',');
  const tokens: AuthTokens = {
    mint() {
      tokenSeq += 1;
      const token = `token-${tokenSeq}`;
      return { token, hash: new TextEncoder().encode(token.padEnd(32, '.')) };
    },
    hash: (token) => new TextEncoder().encode(token.padEnd(32, '.')),
    newId: () => `session-${sessions.size + 1}`,
  };
  const sessionStore: StaffSessionStore = {
    insert(s) {
      sessions.set(s.id, {
        id: s.id,
        staffId: s.staffId,
        uaFamily: s.uaFamily,
        roles: ['admin'],
        memberDisabled: false,
        createdAt: s.at,
        lastSeenAt: s.at,
        idleExpiresAt: s.idleExpiresAt,
        absoluteExpiresAt: s.absoluteExpiresAt,
        secondFactorAt: null,
        secondFactorMethod: null,
        secondFactorCredentialId: null,
        revokedAt: null,
        tokenHash: hex(s.tokenHash),
      });
      return Promise.resolve(true);
    },
    findByTokenHash: (hash) =>
      Promise.resolve([...sessions.values()].find((s) => s.tokenHash === hex(hash)) ?? null),
    touch: (id) => Promise.resolve(sessions.get(id)?.revokedAt === null),
    putChallenge(id, challenge) {
      challenges.set(id, challenge);
      return Promise.resolve(true);
    },
    takeChallenge(id) {
      const taken = challenges.get(id) ?? null;
      challenges.delete(id);
      return Promise.resolve(taken);
    },
    markSecondFactor(id, input, context) {
      const s = sessions.get(id);
      if (s === undefined || s.secondFactorAt !== null || s.revokedAt !== null) {
        return Promise.resolve(false);
      }
      sessions.set(id, {
        ...s,
        secondFactorAt: context.at,
        secondFactorMethod: input.method,
        secondFactorCredentialId: input.credentialId,
        idleExpiresAt: input.idleExpiresAt,
        tokenHash: hex(input.newTokenHash),
      });
      calls.push(`markSecondFactor:${input.method}`);
      return Promise.resolve(true);
    },
    recordSecondFactorFailure(id, limit) {
      const s = sessions.get(id);
      if (s === undefined || s.revokedAt !== null || s.secondFactorAt !== null) {
        return Promise.resolve(null);
      }
      const count = (failures.get(id) ?? 0) + 1;
      failures.set(id, count);
      const revoked = count >= limit;
      if (revoked) sessions.set(id, { ...s, revokedAt: AT });
      calls.push(`failure:${count}`);
      return Promise.resolve({ failures: count, revoked });
    },
    revoke: () => Promise.resolve(true),
  };
  const staff = {
    findMember: (staffId: string) =>
      Promise.resolve(
        staffId === STAFF
          ? {
              staffId,
              email: 'a@example.org',
              displayName: 'A',
              roles: [],
              disabled: false,
              admittedAt: 0,
              admittedBy: staffId,
            }
          : null,
      ),
    consumeEnrollmentCode: (_id: string, hash: Uint8Array) =>
      Promise.resolve(hex(hash) === hex(new TextEncoder().encode('approved'.padEnd(32, '.')))),
    countSecondFactors: () => Promise.resolve(options.factors ?? credentials.length),
    listWebAuthnCredentials: () => Promise.resolve(credentials),
    listAllWebAuthnCredentialIds: () =>
      Promise.resolve([...credentials.map((c) => c.credentialId), COLLEAGUE_KEY]),
    findWebAuthnCredential: (id: Uint8Array) =>
      Promise.resolve(credentials.find((c) => hex(c.credentialId) === hex(id)) ?? null),
    advanceWebAuthnSignCount: (_id: Uint8Array, count: number) => {
      calls.push(`advance:${count}`);
      return Promise.resolve(true);
    },
    enrollWebAuthnCredential: (
      _staffId: string,
      _credential: unknown,
      codes: readonly Uint8Array[] | null,
    ) => {
      calls.push(`enroll:${codes === null ? 'no-codes' : codes.length}`);
      return Promise.resolve({ kind: 'enrolled' as const });
    },
    consumeRecoveryCode: (_staffId: string, hash: Uint8Array) =>
      Promise.resolve(hex(hash) === hex(new Uint8Array(32).fill(9))),
    removeWebAuthnCredential: () => {
      calls.push('remove');
      return Promise.resolve({ kind: 'removed' as const, sessionsRevoked: 1 });
    },
    findTotpFactor: () =>
      Promise.resolve(
        options.totp === true
          ? {
              sealed: { ciphertext: new Uint8Array(48), keyId: 'k1' },
              algorithm: 'sha1' as const,
              lastUsedStep: lastTotpStep,
            }
          : null,
      ),
    advanceTotpStep: (_staffId: string, step: number) => {
      if (lastTotpStep !== null && step <= lastTotpStep) return Promise.resolve(false);
      lastTotpStep = step;
      calls.push(`advanceTotp:${step}`);
      return Promise.resolve(true);
    },
    enrollTotp: (
      _staffId: string,
      factor: { sealed: { ciphertext: Uint8Array; keyId: string } },
      codes: readonly Uint8Array[],
    ) => {
      lastTotpStep = null;
      calls.push(
        `enrollTotp:${factor.sealed.keyId}:${factor.sealed.ciphertext.length}:${codes.length}`,
      );
      return Promise.resolve();
    },
    removeTotpFactor: () => {
      calls.push('removeTotp');
      return Promise.resolve({ kind: 'removed' as const, sessionsRevoked: 1 });
    },
    offboardMember: (staffId: string) => {
      calls.push('offboard');
      return Promise.resolve(
        staffId === 'gone'
          ? { kind: 'not_found' as const }
          : {
              kind: 'offboarded' as const,
              wasLive: true,
              sessionsRevoked: 1,
              webauthnRemoved: 1,
              totpRemoved: 0,
              recoveryCodesRemoved: 10,
              rolesRemoved: ['admin'],
            },
      );
    },
    readmitMember: (staffId: string, roles: readonly string[]) => {
      calls.push(`readmit:${roles.join(',')}`);
      const kind: Record<string, string> = {
        gone: 'not_found',
        live: 'already_live',
        holding: 'not_offboarded',
      };
      return Promise.resolve({ kind: kind[staffId] ?? 'readmitted' });
    },
    disableMember: () => {
      calls.push('disable');
      return Promise.resolve({ kind: 'disabled' as const, sessionsRevoked: 2 });
    },
  } as unknown as StaffStore;
  const ceremonies: StaffWebAuthnCeremonies = {
    challenge: () => new Uint8Array(32).fill(1),
    verifyRegistration: () => ({
      kind: 'accepted',
      credential: {
        credentialId: new Uint8Array([8]),
        publicKeyCose: new Uint8Array(32),
        algorithm: -7,
        signCount: 0,
        backupEligible: true,
      },
    }),
    verifyAssertion: () =>
      options.assertion === false
        ? { kind: 'refused', reason: 'bad_signature' }
        : { kind: 'accepted', signCount: 2 },
  };
  const recoveryCodes: StaffRecoveryCodes = {
    issue: () => [{ display: 'AAAA-BBBB', hash: new Uint8Array(32) }],
    hash: (raw) =>
      raw === 'good' ? new Uint8Array(32).fill(9) : raw === 'bad' ? null : new Uint8Array(32),
  };
  // A stand-in for the sealed verifier: '123456' is the current step (100), '000000' an
  // older one, '111111' a replayed one; anything else of six digits is wrong.
  const totp: StaffTotpCodes = {
    issue({ staffId, account }) {
      calls.push(`issueTotp:${account}`);
      return {
        sealed: { ciphertext: new Uint8Array(48).fill(staffId.length), keyId: 'k2' },
        algorithm: 'sha1',
        secret: 'JBSWY3DPEHPK3PXP',
        otpauthUri: `otpauth://totp/Fire%20Watch:${encodeURIComponent(account)}?secret=JBSWY3DPEHPK3PXP`,
      };
    },
    verify({ code, factor }) {
      if (!/^\d{6}$/.test(code)) return { kind: 'refused', reason: 'malformed' };
      if (code === '111111') return { kind: 'refused', reason: 'replayed' };
      const step = code === '123456' ? 100 : code === '000000' ? 99 : null;
      if (step === null) return { kind: 'refused', reason: 'wrong_code' };
      if (factor.lastUsedStep !== null && step <= factor.lastUsedStep) {
        return { kind: 'refused', reason: 'replayed' };
      }
      return { kind: 'accepted', step };
    },
  };
  const deps: StaffSessionDeps = {
    sessions: sessionStore,
    staff,
    tokens,
    ceremonies,
    recoveryCodes,
  };
  return { deps, calls, sessions, totp, challenges };
}

async function pendingSession(deps: StaffSessionDeps): Promise<StoredStaffSession> {
  const started = await startStaffSession(
    deps,
    { staffId: STAFF, uaFamily: 'firefox' },
    { at: AT },
  );
  if (started.kind !== 'started') throw new Error('not started');
  const auth = await authenticateStaffSession(deps, started.token, AT);
  if (auth.kind !== 'authenticated') throw new Error('not authenticated');
  expect(auth.state).toBe('pending_second_factor');
  expect(auth.principal.secondFactorVerified).toBe(false);
  return auth.session;
}

const assertion = {
  credentialId: KEY,
  clientDataJSON: new Uint8Array(1),
  authenticatorData: new Uint8Array(1),
  signature: new Uint8Array(1),
};

describe('staff session flows', () => {
  it('denies both first enrollment paths without an authorized code', async () => {
    const { deps, totp, challenges, calls } = world({ factors: 0, credential: false });
    const session = await pendingSession(deps);
    for (const code of [undefined, 'wrong']) {
      expect(await beginWebAuthn(deps, session, 'webauthn.register', AT, code)).toEqual({
        kind: 'refused',
        reason: 'not_allowed',
      });
      expect(await beginTotpEnrollment({ ...deps, totp }, session, AT, code)).toEqual({
        kind: 'refused',
        reason: 'not_allowed',
      });
    }
    expect(challenges.size).toBe(0);
    expect(calls).toEqual([]);
  });

  it('withholds the token when off-boarding wins the session insert race', async () => {
    const { deps } = world();
    const sessions = { ...deps.sessions, insert: () => Promise.resolve(false) };
    expect(
      await startStaffSession(
        { ...deps, sessions },
        { staffId: STAFF, uaFamily: 'firefox' },
        { at: AT },
      ),
    ).toEqual({ kind: 'member_unavailable' });
  });

  it('refuses to start a session for an unknown member', async () => {
    const { deps } = world();
    expect(await startStaffSession(deps, { staffId: 'nobody', uaFamily: 'x' }, { at: AT })).toEqual(
      { kind: 'member_unavailable' },
    );
  });

  it('elevates a pending session with a WebAuthn assertion and rotates the token', async () => {
    const { deps, calls } = world();
    const session = await pendingSession(deps);
    const begun = await beginWebAuthn(deps, session, 'webauthn.authenticate', AT);
    expect(begun.kind).toBe('challenge');
    const finished = await finishWebAuthnAssertion(deps, session, assertion, { at: AT + 1 });
    expect(finished).toEqual({ kind: 'verified', token: 'token-2' });
    expect(calls).toEqual(['advance:2', 'markSecondFactor:webauthn']);
    expect((await authenticateStaffSession(deps, 'token-1', AT + 2)).kind).toBe('unauthenticated');
    const after = await authenticateStaffSession(deps, 'token-2', AT + 2);
    expect(after.kind === 'authenticated' && after.principal.secondFactorVerified).toBe(true);
  });

  it('answers a challenge once', async () => {
    const { deps } = world({ assertion: false });
    const session = await pendingSession(deps);
    await beginWebAuthn(deps, session, 'webauthn.authenticate', AT);
    expect(await finishWebAuthnAssertion(deps, session, assertion, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'ceremony_refused',
    });
    expect(await finishWebAuthnAssertion(deps, session, assertion, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'no_challenge',
    });
  });

  it('refuses an expired challenge and one issued for registration', async () => {
    const { deps } = world();
    const session = await pendingSession(deps);
    await beginWebAuthn(deps, session, 'webauthn.authenticate', AT);
    expect(
      await finishWebAuthnAssertion(deps, session, assertion, { at: AT + 5 * 60_000 }),
    ).toEqual({ kind: 'refused', reason: 'challenge_expired' });
    const fresh = world({ factors: 0, credential: false });
    const pending = await pendingSession(fresh.deps);
    await beginWebAuthn(fresh.deps, pending, 'webauthn.register', AT, 'approved');
    expect(await finishWebAuthnAssertion(fresh.deps, pending, assertion, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'wrong_purpose',
    });
  });

  it("refuses another member's credential", async () => {
    const { deps } = world();
    const session = await pendingSession(deps);
    await beginWebAuthn(deps, session, 'webauthn.authenticate', AT);
    const other = { ...assertion, credentialId: new Uint8Array([1]) };
    expect(await finishWebAuthnAssertion(deps, session, other, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'unknown_credential',
    });
  });

  it('enrolls the first key from a pending session, prints codes and elevates', async () => {
    const { deps, calls } = world({ factors: 0, credential: false });
    const session = await pendingSession(deps);
    expect((await beginWebAuthn(deps, session, 'webauthn.register', AT, 'approved')).kind).toBe(
      'challenge',
    );
    const result = await finishWebAuthnRegistration(
      deps,
      session,
      { clientDataJSON: new Uint8Array(1), attestationObject: new Uint8Array(1), label: ' key ' },
      { at: AT },
    );
    expect(result).toEqual({ kind: 'enrolled', recoveryCodes: ['AAAA-BBBB'], token: 'token-2' });
    expect(calls).toEqual(['enroll:1', 'markSecondFactor:webauthn']);
  });

  it("excludes every staff member's key from registration, and offers only own keys to sign in", async () => {
    const own = world();
    const signingIn = await pendingSession(own.deps);
    expect(await beginWebAuthn(own.deps, signingIn, 'webauthn.authenticate', AT)).toMatchObject({
      credentialIds: [KEY],
    });
    const fresh = world({ factors: 0, credential: false });
    const enrolling = await pendingSession(fresh.deps);
    expect(
      await beginWebAuthn(fresh.deps, enrolling, 'webauthn.register', AT, 'approved'),
    ).toMatchObject({ credentialIds: [COLLEAGUE_KEY] });
  });

  it('does not let a pending session add a second key', async () => {
    const { deps } = world({ factors: 1 });
    const session = await pendingSession(deps);
    expect(await beginWebAuthn(deps, session, 'webauthn.register', AT, 'approved')).toEqual({
      kind: 'refused',
      reason: 'not_allowed',
    });
  });

  it('elevates with a recovery code and refuses a bad one', async () => {
    const { deps, calls } = world();
    const session = await pendingSession(deps);
    expect(await useRecoveryCode(deps, session, 'bad', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
    expect(await useRecoveryCode(deps, session, 'unknown', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
    expect(await useRecoveryCode(deps, session, 'good', { at: AT })).toEqual({
      kind: 'verified',
      token: 'token-2',
    });
    // 'bad' cannot be a code (not counted); 'unknown' could be a guess (counted).
    expect(calls).toEqual(['failure:1', 'markSecondFactor:recovery_code']);
  });

  it('applies the policy before removing a key or disabling a member', async () => {
    const { deps, calls } = world();
    const pending = { staffId: STAFF, roles: ['admin'] as const, secondFactorVerified: false };
    expect(
      await removeWebAuthnCredential(
        deps,
        pending,
        { staffId: STAFF, credentialId: KEY },
        { at: AT },
      ),
    ).toEqual({ kind: 'refused', reason: 'second_factor_missing' });
    const admin = { ...pending, secondFactorVerified: true };
    expect(await disableStaffMember(deps, admin, STAFF, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'self_change',
    });
    expect(calls).toEqual([]);
    expect(await disableStaffMember(deps, admin, 'staff-2', { at: AT })).toEqual({
      kind: 'disabled',
      sessionsRevoked: 2,
    });
    expect(
      await removeWebAuthnCredential(
        deps,
        admin,
        { staffId: STAFF, credentialId: KEY },
        { at: AT },
      ),
    ).toEqual({ kind: 'removed', sessionsRevoked: 1 });
  });

  it('elevates with a TOTP code, advances the step and refuses its replay', async () => {
    const { deps, calls, totp } = world({ totp: true });
    const session = await pendingSession(deps);
    expect(await useTotpCode({ ...deps, totp }, session, '123456', { at: AT })).toEqual({
      kind: 'verified',
      token: 'token-2',
    });
    expect(calls).toEqual(['advanceTotp:100', 'markSecondFactor:totp']);
    const second = await pendingSession(deps);
    expect(await useTotpCode({ ...deps, totp }, second, '123456', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
    expect(calls.slice(2)).toEqual(['failure:1']);
  });

  it('refuses a TOTP code when the step CAS loses the race', async () => {
    const { deps, calls, totp } = world({ totp: true });
    const session = await pendingSession(deps);
    // The verifier saw the stale step; the store already holds 100.
    await deps.staff.advanceTotpStep(STAFF, 100);
    const stale = { ...totp, verify: () => ({ kind: 'accepted' as const, step: 100 }) };
    expect(await useTotpCode({ ...deps, totp: stale }, session, '123456', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
    expect(calls).toEqual(['advanceTotp:100', 'failure:1']);
    expect(await useTotpCode({ ...deps, totp }, session, '999999', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
  });

  it('refuses TOTP to a member without the factor and to a verified session', async () => {
    const without = world();
    const pending = await pendingSession(without.deps);
    expect(
      await useTotpCode({ ...without.deps, totp: without.totp }, pending, '123456', { at: AT }),
    ).toEqual({ kind: 'refused', reason: 'not_allowed' });
    const { deps, totp } = world({ totp: true });
    const session = await pendingSession(deps);
    await useTotpCode({ ...deps, totp }, session, '123456', { at: AT });
    const verified = { ...session, secondFactorAt: AT, secondFactorMethod: 'totp' as const };
    expect(await useTotpCode({ ...deps, totp }, verified, '000000', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'not_allowed',
    });
  });

  it('does not count a malformed code but ends the session at the failure cap', async () => {
    const { deps, calls, totp } = world({ totp: true });
    const session = await pendingSession(deps);
    expect(await useTotpCode({ ...deps, totp }, session, '12ab', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
    expect(calls).toEqual([]);
    const cap = STAFF_SESSION_POLICY.maxSecondFactorFailures;
    for (let attempt = 1; attempt < cap; attempt++) {
      expect(await useTotpCode({ ...deps, totp }, session, '999999', { at: AT })).toEqual({
        kind: 'refused',
        reason: 'invalid_code',
      });
    }
    // Recovery-code guesses count against the same session.
    expect(await useRecoveryCode(deps, session, 'unknown', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'session_ended',
    });
    expect(calls).toHaveLength(cap);
    expect(await useTotpCode({ ...deps, totp }, session, '123456', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'session_ended',
    });
  });

  it('applies the policy before removing the TOTP factor or off-boarding a member', async () => {
    const { deps, calls } = world();
    const pending = { staffId: STAFF, roles: ['admin'] as const, secondFactorVerified: false };
    expect(await removeStaffTotpFactor(deps, pending, { staffId: STAFF }, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'second_factor_missing',
    });
    const editor = { staffId: STAFF, roles: ['editor'] as const, secondFactorVerified: true };
    expect(await removeStaffTotpFactor(deps, editor, { staffId: 'staff-2' }, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'not_permitted',
    });
    expect(await offboardStaffMember(deps, editor, 'staff-2', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'not_permitted',
    });
    const admin = { ...pending, secondFactorVerified: true };
    expect(await offboardStaffMember(deps, admin, STAFF, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'self_change',
    });
    expect(calls).toEqual([]);
    expect(await removeStaffTotpFactor(deps, editor, { staffId: STAFF }, { at: AT })).toEqual({
      kind: 'removed',
      sessionsRevoked: 1,
    });
    expect(await offboardStaffMember(deps, admin, 'gone', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'not_found',
    });
    expect((await offboardStaffMember(deps, admin, 'staff-2', { at: AT })).kind).toBe('offboarded');
    expect(calls).toEqual(['removeTotp', 'offboard', 'offboard']);
  });

  it('re-admits an off-boarded member under the policy, mapping the store refusals', async () => {
    const { deps, calls } = world();
    const pending = { staffId: STAFF, roles: ['admin'] as const, secondFactorVerified: false };
    const editor = { staffId: STAFF, roles: ['editor'] as const, secondFactorVerified: true };
    const admin = { ...pending, secondFactorVerified: true };
    const back = (staffId: string) => ({ staffId, roles: ['editor'] as const });
    expect(await readmitStaffMember(deps, pending, back('staff-2'), { at: AT })).toEqual({
      kind: 'refused',
      reason: 'second_factor_missing',
    });
    expect(await readmitStaffMember(deps, editor, back('staff-2'), { at: AT })).toEqual({
      kind: 'refused',
      reason: 'not_permitted',
    });
    expect(await readmitStaffMember(deps, admin, back(STAFF), { at: AT })).toEqual({
      kind: 'refused',
      reason: 'self_change',
    });
    expect(calls).toEqual([]);
    for (const [staffId, reason] of [
      ['gone', 'not_found'],
      ['live', 'already_live'],
      ['holding', 'not_offboarded'],
    ] as const) {
      expect(await readmitStaffMember(deps, admin, back(staffId), { at: AT })).toEqual({
        kind: 'refused',
        reason,
      });
    }
    expect(await readmitStaffMember(deps, admin, back('staff-2'), { at: AT })).toEqual({
      kind: 'readmitted',
    });
    expect(calls).toEqual(Array.from({ length: 4 }, () => 'readmit:editor'));
  });
});

describe('TOTP enrollment', () => {
  it('enrolls a first factor from a pending session, prints codes and elevates', async () => {
    const { deps, calls, totp, challenges } = world({ factors: 0, credential: false });
    const session = await pendingSession(deps);
    const begun = await beginTotpEnrollment({ ...deps, totp }, session, AT, 'approved');
    expect(begun.kind === 'secret' ? begun.secret : null).toBe('JBSWY3DPEHPK3PXP');
    expect(begun.kind === 'secret' ? begun.otpauthUri : '').toContain('a%40example.org');
    const parked = challenges.get(session.id);
    expect(parked?.purpose).toBe('totp.enroll');
    expect(parked?.purpose === 'totp.enroll' ? parked.keyId : null).toBe('k2');
    expect(parked?.expiresAt).toBe(AT + STAFF_SESSION_POLICY.challengeTtlMs);

    const done = await finishTotpEnrollment({ ...deps, totp }, session, '123456', { at: AT });
    expect(done).toEqual({ kind: 'enrolled', recoveryCodes: ['AAAA-BBBB'], token: 'token-2' });
    expect(calls).toEqual([
      'issueTotp:a@example.org',
      'enrollTotp:k2:48:1',
      'advanceTotp:100',
      'markSecondFactor:totp',
    ]);
    expect(challenges.has(session.id)).toBe(false);
    // The confirming code cannot be replayed to sign in.
    const again = await pendingSession(deps);
    expect(await useTotpCode({ ...deps, totp }, again, '123456', { at: AT })).toMatchObject({
      kind: 'refused',
    });
  });

  it('keeps the pending secret after a wrong code and does not count it', async () => {
    const { deps, calls, totp, challenges } = world({ factors: 0, credential: false });
    const session = await pendingSession(deps);
    await beginTotpEnrollment({ ...deps, totp }, session, AT, 'approved');
    const parked = challenges.get(session.id);
    for (const code of ['999999', '12ab']) {
      expect(
        await finishTotpEnrollment({ ...deps, totp }, session, code, { at: AT + 1000 }),
      ).toEqual({ kind: 'refused', reason: 'invalid_code' });
      expect(challenges.get(session.id)).toEqual(parked);
    }
    expect(calls.filter((call) => call.startsWith('failure'))).toEqual([]);
    expect(
      (await finishTotpEnrollment({ ...deps, totp }, session, '123456', { at: AT + 2000 })).kind,
    ).toBe('enrolled');
  });

  it('re-enrolls from a verified session without a new token', async () => {
    const { deps, calls, totp } = world({ totp: true });
    const pending = await pendingSession(deps);
    await useTotpCode({ ...deps, totp }, pending, '000000', { at: AT });
    const verified = { ...pending, secondFactorAt: AT, secondFactorMethod: 'totp' as const };
    expect((await beginTotpEnrollment({ ...deps, totp }, verified, AT)).kind).toBe('secret');
    expect(await finishTotpEnrollment({ ...deps, totp }, verified, '123456', { at: AT })).toEqual({
      kind: 'enrolled',
      recoveryCodes: ['AAAA-BBBB'],
      token: null,
    });
    expect(calls).toContain('enrollTotp:k2:48:1');
    expect(calls.filter((call) => call === 'markSecondFactor:totp')).toHaveLength(1);
  });

  it('refuses a pending session of a member who already has a factor', async () => {
    const { deps, totp, challenges } = world();
    const session = await pendingSession(deps);
    expect(await beginTotpEnrollment({ ...deps, totp }, session, AT, 'approved')).toEqual({
      kind: 'refused',
      reason: 'not_allowed',
    });
    expect(challenges.has(session.id)).toBe(false);
  });

  it('refuses without a pending secret, after it expires, or for another ceremony', async () => {
    const { deps, totp } = world({ factors: 0, credential: false });
    const session = await pendingSession(deps);
    expect(await finishTotpEnrollment({ ...deps, totp }, session, '123456', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'no_challenge',
    });
    await beginTotpEnrollment({ ...deps, totp }, session, AT, 'approved');
    const late = AT + STAFF_SESSION_POLICY.challengeTtlMs;
    expect(await finishTotpEnrollment({ ...deps, totp }, session, '123456', { at: late })).toEqual({
      kind: 'refused',
      reason: 'challenge_expired',
    });
    await beginWebAuthn(deps, session, 'webauthn.register', AT, 'approved');
    expect(await finishTotpEnrollment({ ...deps, totp }, session, '123456', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'wrong_purpose',
    });
  });
});
