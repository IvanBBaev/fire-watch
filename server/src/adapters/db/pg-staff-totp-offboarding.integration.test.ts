/**
 * TOTP as a staff session's second factor, its removal, the wrong-code cap and member
 * off-boarding (TASKS I1, migration 030) against a real Postgres, driven through the core
 * flows with the real sealer, verifier and token issuer: a code elevates once and its
 * replay is refused, the fifth wrong code ends the session, the TOTP factor is never the
 * last one removed, and off-boarding leaves a member with nothing to sign in with — each
 * on the audit trail in its own transaction. An off-boarded member is re-admitted with new
 * roles and no old factor. A TOTP enrollment (migration 031) parks the
 * sealed secret in the session's challenge slot and confirms it with a code.
 *
 * Skipped when there is no Docker daemon, which is the normal state of a laptop here;
 * `FIRE_WATCH_REQUIRE_DOCKER=1` in CI turns that skip into a failure.
 */

import { randomBytes } from 'node:crypto';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  ERASURE_PLAN_VERSION,
  STAFF_OFFBOARDING_DELETES,
} from '../../core/erasure/erasure-plan.js';
import { epochMsFromIso } from '../../core/ports/clock.js';
import type { StaffSessionStore, StaffStore } from '../../core/ports/staff-stores.js';
import { hashEntityState } from '../../core/staff/staff-audit.js';
import { STAFF_SESSION_POLICY } from '../../core/staff/staff-session-policy.js';
import {
  beginTotpEnrollment,
  issueStaffEnrollmentCode,
  finishTotpEnrollment,
  startStaffSession,
  useTotpCode,
} from '../../core/staff/staff-session.js';
import { createAesGcmTotpSealer } from '../crypto/aes-gcm-totp-sealer.js';
import { createAuthTokens } from '../crypto/auth-tokens.js';
import { createStaffRecoveryCodes, createStaffTotpCodes } from '../crypto/staff-ceremonies.js';
import { base32Decode, hotp, totpStep } from '../crypto/totp.js';
import { createPgStaffSessionStore } from './pg-staff-session-store.js';
import { sha256Hex } from './pg-staff-store.js';

import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';
import { staffFixture } from './staff-postgis-fixture.js';

const AT = epochMsFromIso('2026-10-22T08:00:00Z');
const sealer = createAesGcmTotpSealer({
  active: { id: 'staff-totp-test', key: randomBytes(32) },
  retired: [],
});

describe.skipIf(!dockerAvailable())('staff TOTP sign-in, removal and off-boarding', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let pool: Pool;
  let fixture: ReturnType<typeof staffFixture>;
  beforeAll(async () => {
    container = await new PostgreSqlContainer(postgisImage).start();
    ({ db, pool } = await migratePostgis(container.getConnectionUri()));
    fixture = staffFixture(pool, AT);
  }, 300_000);
  afterAll(async () => {
    await pool?.end();
    await db?.end();
    await container?.stop();
  });
  let sessions: StaffSessionStore;
  let staff: StaffStore;
  let deps: Parameters<typeof useTotpCode>[0];
  /** Enrolls a fresh TOTP secret and returns it, so the test can compute codes. */
  async function enrollTotp(staffId: string, codeFill = 1): Promise<Uint8Array> {
    const secret = new Uint8Array(randomBytes(20));
    await staff.enrollTotp(
      staffId,
      { sealed: sealer.seal(staffId, secret), algorithm: 'sha1' },
      [new Uint8Array(32).fill(codeFill)],
      { actorId: staffId, at: AT },
    );
    return secret;
  }

  async function pendingSession(staffId: string) {
    const started = await startStaffSession(deps, { staffId, uaFamily: 'firefox' }, { at: AT });
    if (started.kind !== 'started') throw new Error('session not started');
    const session = await sessions.findByTokenHash(
      deps.tokens.hash(started.token) ?? new Uint8Array(),
    );
    if (session === null) throw new Error('session not found');
    return session;
  }

  beforeAll(() => {
    staff = fixture.staff;
    sessions = createPgStaffSessionStore(pool);
    deps = {
      staff,
      sessions,
      tokens: createAuthTokens(),
      totp: createStaffTotpCodes(sealer, { issuer: 'Fire Watch' }),
    };
  }, 300_000);

  it('elevates with a TOTP code once, audits the sign-in, and refuses the replay', async () => {
    const id = await fixture.newMember();
    const secret = await enrollTotp(id);
    const code = hotp(secret, totpStep(AT));
    const first = await pendingSession(id);
    const result = await useTotpCode(deps, first, code, { at: AT, ip: '192.0.2.7' });
    expect(result.kind).toBe('verified');
    if (result.kind !== 'verified') return;
    const elevated = await sessions.findByTokenHash(
      deps.tokens.hash(result.token) ?? new Uint8Array(),
    );
    expect(elevated).toMatchObject({ secondFactorMethod: 'totp', secondFactorCredentialId: null });
    expect(await fixture.auditActions(first.id)).toEqual(['staff.sign_in']);
    expect((await staff.findTotpFactor(id))?.lastUsedStep).toBe(totpStep(AT));

    const second = await pendingSession(id);
    expect(await useTotpCode(deps, second, code, { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
    const { rows } = await pool.query<{ failures: number }>(
      'SELECT second_factor_failures AS failures FROM staff_sessions WHERE id = $1',
      [second.id],
    );
    expect(rows[0]?.failures).toBe(1);
  });

  it('lets exactly one of two sessions racing with one code elevate', async () => {
    const id = await fixture.newMember();
    const secret = await enrollTotp(id);
    const code = hotp(secret, totpStep(AT));
    const [a, b] = [await pendingSession(id), await pendingSession(id)];
    const raced = await Promise.all([
      useTotpCode(deps, a, code, { at: AT }),
      useTotpCode(deps, b, code, { at: AT }),
    ]);
    expect(raced.filter((r) => r.kind === 'verified')).toHaveLength(1);
  });

  it('ends the session on the last allowed wrong code and audits why', async () => {
    const id = await fixture.newMember();
    await enrollTotp(id);
    const session = await pendingSession(id);
    const max = STAFF_SESSION_POLICY.maxSecondFactorFailures;
    // A typo is not a guess: a malformed code is not counted.
    expect(await useTotpCode(deps, session, '12', { at: AT })).toEqual({
      kind: 'refused',
      reason: 'invalid_code',
    });
    const results = [];
    for (let i = 0; i < max; i++) {
      // Two different wrong codes cannot both match one step, so at most one could be right.
      results.push(await useTotpCode(deps, session, i % 2 === 0 ? '000000' : '999999', { at: AT }));
    }
    const reasons = results.map((r) => (r.kind === 'refused' ? r.reason : r.kind));
    expect(reasons.at(-1)).toBe('session_ended');
    expect(reasons.slice(0, -1).every((r) => r === 'invalid_code' || r === 'verified')).toBe(true);
    const { rows } = await pool.query<{ revoked: boolean; failures: number }>(
      `SELECT revoked_at IS NOT NULL AS revoked, second_factor_failures AS failures
       FROM staff_sessions WHERE id = $1`,
      [session.id],
    );
    if (reasons.includes('verified')) return; // a 1-in-10^6 hit: the cap was not exercised.
    expect(rows[0]).toEqual({ revoked: true, failures: max });
    expect(await fixture.auditActions(session.id)).toEqual(['staff.sign_out']);
    const { rows: after } = await pool.query<{ after_hash: string }>(
      "SELECT after_hash FROM staff_audit_log WHERE entity_id = $1 AND action = 'staff.sign_out'",
      [session.id],
    );
    expect(after[0]?.after_hash).toBe(
      hashEntityState({ reason: 'too_many_second_factor_failures', failures: max }, sha256Hex),
    );
    // A revoked session is not counted against any more.
    expect(await sessions.recordSecondFactorFailure(session.id, max, { at: AT })).toBeNull();
  });

  it('removes TOTP only beside another factor, ending the sessions it signed', async () => {
    const id = await fixture.newMember();
    const secret = await enrollTotp(id);
    expect(await staff.removeTotpFactor(id, { actorId: id, at: AT })).toEqual({
      kind: 'last_second_factor',
    });
    await staff.enrollWebAuthnCredential(
      id,
      {
        credentialId: new Uint8Array(34).fill(0x30),
        publicKeyCose: new Uint8Array(77).fill(0xa5),
        algorithm: -7,
        signCount: 0,
        backupEligible: false,
        label: 'Backup key',
      },
      null,
      { actorId: id, at: AT },
    );
    const session = await pendingSession(id);
    const verified = await useTotpCode(deps, session, hotp(secret, totpStep(AT)), { at: AT });
    expect(verified.kind).toBe('verified');

    expect(await staff.removeTotpFactor(id, { actorId: id, at: AT + 1 })).toEqual({
      kind: 'removed',
      sessionsRevoked: 1,
    });
    expect(await staff.findTotpFactor(id)).toBeNull();
    expect(await staff.countSecondFactors(id)).toBe(1);
    expect(await staff.removeTotpFactor(id, { actorId: id, at: AT + 2 })).toEqual({
      kind: 'not_found',
    });
    expect(await fixture.auditActions(id)).toContain('staff.second_factor_removed');
  });

  it('off-boards a member: nothing left to sign in with, and a repeat is a no-op', async () => {
    const admin = await fixture.newMember(['admin']);
    const id = await fixture.newMember(['editor', 'moderator']);
    await enrollTotp(id, 9);
    await staff.enrollWebAuthnCredential(
      id,
      {
        credentialId: randomBytes(32),
        publicKeyCose: randomBytes(77),
        algorithm: -7,
        signCount: 0,
        backupEligible: false,
        label: 'Offboarding fixture',
      },
      null,
      { actorId: id, at: AT },
    );
    const old = await pendingSession(id);
    expect(await sessions.revoke(old.id, { at: AT })).toBe(true);
    await pendingSession(id);
    const other = await pendingSession(admin);
    const stale = await staff.findMember(id);
    expect(ERASURE_PLAN_VERSION).toBe('erasure_plan_v9');
    const done = await staff.offboardMember(id, { actorId: admin, at: AT, ip: '192.0.2.8' });
    expect(done).toEqual({
      kind: 'offboarded',
      wasLive: true,
      sessionsRevoked: 1,
      webauthnRemoved: 1,
      totpRemoved: 1,
      recoveryCodesRemoved: 1,
      rolesRemoved: ['editor', 'moderator'],
    });
    expect(await staff.findMember(id)).toMatchObject({ disabled: true, roles: [] });
    expect(await staff.countSecondFactors(id)).toBe(0);
    // A primary sign-in may have read the member before off-boarding committed.
    expect(
      await startStaffSession(
        { ...deps, staff: { ...staff, findMember: () => Promise.resolve(stale) } },
        { staffId: id, uaFamily: 'firefox' },
        { at: AT + 1 },
      ),
    ).toEqual({ kind: 'member_unavailable' });
    for (const table of STAFF_OFFBOARDING_DELETES) {
      const remaining = await pool.query(`SELECT 1 FROM ${table} WHERE staff_id = $1`, [id]);
      expect(remaining.rowCount, table).toBe(0);
    }
    const untouched = await pool.query('SELECT 1 FROM staff_sessions WHERE id = $1', [other.id]);
    expect(untouched.rowCount).toBe(1);
    expect(await staff.offboardMember(id, { actorId: admin, at: AT + 1 })).toEqual({
      kind: 'already_offboarded',
    });
    const manage = (await fixture.auditActions(id)).filter((a) => a === 'staff.manage');
    // createMember's row plus exactly one off-boarding row.
    expect(manage).toHaveLength(2);
    expect(
      await staff.offboardMember('00000000-0000-4000-8000-000000000000', {
        actorId: admin,
        at: AT,
      }),
    ).toEqual({ kind: 'not_found' });
  });

  it('re-admits an off-boarded member with fresh roles and no old factor', async () => {
    const admin = await fixture.newMember(['admin']);
    const adminBefore = await staff.findMember(admin);
    const id = await fixture.newMember(['editor']);
    await enrollTotp(id, 7);
    expect(await staff.readmitMember(id, ['moderator'], { actorId: admin, at: AT })).toEqual({
      kind: 'already_live',
    });
    expect(await staff.disableMember(id, { actorId: admin, at: AT })).toMatchObject({
      kind: 'disabled',
    });
    // Disabled in a hurry but still holding a factor, codes and a role: off-board first.
    expect(await staff.readmitMember(id, ['moderator'], { actorId: admin, at: AT })).toEqual({
      kind: 'not_offboarded',
    });
    expect((await staff.offboardMember(id, { actorId: admin, at: AT })).kind).toBe('offboarded');
    expect(
      await staff.readmitMember(id, ['moderator', 'editor'], {
        actorId: admin,
        at: AT + 1,
        ip: '192.0.2.9',
      }),
    ).toEqual({ kind: 'readmitted' });
    expect(await staff.findMember(id)).toMatchObject({
      disabled: false,
      roles: ['editor', 'moderator'],
      // Re-admission is a new admission for the two-person rule (R5-SEC-5).
      admittedAt: AT + 1,
      admittedBy: admin,
    });
    // Only the member's own admission moves.
    expect(adminBefore).toMatchObject({ admittedAt: AT });
    expect(await staff.findMember(admin)).toEqual(adminBefore);
    expect(await staff.countSecondFactors(id)).toBe(0);
    expect(await staff.findTotpFactor(id)).toBeNull();
    // The old recovery code is gone too.
    expect(await staff.consumeRecoveryCode(id, new Uint8Array(32).fill(7), { at: AT })).toBe(false);
    // A fresh primary sign-in opens a pending session from which the member enrolls anew.
    await pendingSession(id);
    expect(await staff.readmitMember(id, ['editor'], { actorId: admin, at: AT })).toEqual({
      kind: 'already_live',
    });
    const manage = (await fixture.auditActions(id)).filter((a) => a === 'staff.manage');
    // create, disable, off-board, re-admit.
    expect(manage).toHaveLength(4);
    expect(
      await staff.readmitMember('00000000-0000-4000-8000-000000000000', [], {
        actorId: admin,
        at: AT,
      }),
    ).toEqual({ kind: 'not_found' });
  });

  it('binds the code to a member, replaces it, expires it and admits a single concurrent claimant', async () => {
    const actorId = await fixture.newMember(['admin']);
    const id = await fixture.newMember();
    const other = await fixture.newMember();
    const issue = async () => {
      const { hash } = deps.tokens.mint();
      expect(await staff.issueEnrollmentCode(id, hash, AT + 86400000, { actorId, at: AT })).toBe(
        true,
      );
      return hash;
    };
    const previous = await issue();
    const current = await issue();
    const take = (target: string, hash: Uint8Array, at = AT) =>
      staff.consumeEnrollmentCode(target, hash, at, at + 300000);
    expect(await take(id, previous)).toBe(false);
    expect(await take(other, current)).toBe(false);
    expect(await take(id, current, AT + 86400000)).toBe(false);
    const results = await Promise.all([take(id, current), take(id, current)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await staff.issueEnrollmentCode(id, previous, AT + 86400000, { actorId, at: AT })).toBe(
      false,
    );
    expect(await fixture.auditActions(id)).toEqual([
      'staff.manage',
      'staff.manage',
      'staff.manage',
    ]);
  });

  it('does not restore an outstanding grant on re-admission', async () => {
    const actorId = await fixture.newMember(['admin']);
    const id = await fixture.newMember();
    const { hash } = deps.tokens.mint();
    expect(await staff.issueEnrollmentCode(id, hash, AT + 86400000, { actorId, at: AT })).toBe(
      true,
    );
    await staff.offboardMember(id, { actorId, at: AT + 1 });
    expect(await staff.readmitMember(id, ['editor'], { actorId, at: AT + 2 })).toEqual({
      kind: 'readmitted',
    });
    expect(await staff.consumeEnrollmentCode(id, hash, AT + 3, AT + 300000)).toBe(false);
  });

  it('enrolls TOTP through the challenge slot and signs in with it afterwards', async () => {
    const id = await fixture.newMember();
    const enrollDeps = { ...deps, recoveryCodes: createStaffRecoveryCodes() };
    const session = await pendingSession(id);
    const admin = await fixture.newMember(['admin']);
    const actor = { staffId: admin, roles: ['admin'], secondFactorVerified: true } as const;
    const grant = await issueStaffEnrollmentCode(deps, actor, id, { at: AT });
    if (grant.kind !== 'issued') throw new Error('no enrollment grant');
    const begun = await beginTotpEnrollment(enrollDeps, session, AT, grant.code);
    expect((await beginTotpEnrollment(enrollDeps, session, AT, grant.code)).kind).toBe('refused');
    if (begun.kind !== 'secret') throw new Error('no secret issued');
    const { rows: parked } = await pool.query<{ purpose: string; key_id: string; len: number }>(
      `SELECT challenge_purpose AS purpose, challenge_key_id AS key_id,
              octet_length(challenge) AS len
       FROM staff_sessions WHERE id = $1`,
      [session.id],
    );
    expect(parked).toEqual([{ purpose: 'totp.enroll', key_id: 'staff-totp-test', len: 48 }]);
    const secret = base32Decode(begun.secret);
    if (secret === null) throw new Error('secret is not base32');

    expect(
      await finishTotpEnrollment(enrollDeps, session, hotp(secret, totpStep(AT) + 10), {
        at: AT + 1000,
      }),
    ).toMatchObject({ kind: 'refused' });
    const done = await finishTotpEnrollment(enrollDeps, session, hotp(secret, totpStep(AT)), {
      at: AT + 1000,
    });
    expect(done.kind).toBe('enrolled');
    if (done.kind !== 'enrolled') return;
    expect(done.recoveryCodes).toHaveLength(10);
    expect(done.token).not.toBeNull();

    const { rows: cleared } = await pool.query(
      `SELECT challenge, challenge_purpose, challenge_key_id FROM staff_sessions WHERE id = $1`,
      [session.id],
    );
    expect(cleared).toEqual([{ challenge: null, challenge_purpose: null, challenge_key_id: null }]);
    expect(await fixture.auditActions(id)).toContain('staff.second_factor_enrolled');
    // The confirming code is burnt; the next step's code signs in.
    const next = await pendingSession(id);
    expect(
      (await useTotpCode(deps, next, hotp(secret, totpStep(AT)), { at: AT + 2000 })).kind,
    ).toBe('refused');
    const later = AT + 30_000;
    const again = await pendingSession(id);
    expect(
      (await useTotpCode(deps, again, hotp(secret, totpStep(later)), { at: later })).kind,
    ).toBe('verified');
  });

  it('refuses a TOTP key id on a WebAuthn challenge, and a TOTP challenge without one', async () => {
    const id = await fixture.newMember();
    const session = await pendingSession(id);
    await expect(
      pool.query(
        `UPDATE staff_sessions SET challenge = $2, challenge_purpose = 'webauthn.register',
           challenge_expires_at = now(), challenge_key_id = 'k1' WHERE id = $1`,
        [session.id, Buffer.alloc(32)],
      ),
    ).rejects.toThrow(/staff_sessions_challenge_key_id_iff_totp/);
    await expect(
      pool.query(
        `UPDATE staff_sessions SET challenge = $2, challenge_purpose = 'totp.enroll',
           challenge_expires_at = now() WHERE id = $1`,
        [session.id, Buffer.alloc(48)],
      ),
    ).rejects.toThrow(/staff_sessions_challenge_key_id_iff_totp/);
  });
});
