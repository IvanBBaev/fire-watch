import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { epochMsFromIso } from '../../core/ports/clock.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';
import { staffFixture } from './staff-postgis-fixture.js';

const AT = epochMsFromIso('2026-10-22T08:00:00Z');
const SEALED = { ciphertext: new Uint8Array(48).fill(7), keyId: 'staff-totp-2026-10' };

function codeHash(n: number): Uint8Array {
  return new Uint8Array(32).fill(n);
}

describe.skipIf(!dockerAvailable())('pg-staff-store as fire_watch_app', () => {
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
  it('creates a member with roles, refuses a second with the same email, and audits once', async () => {
    const bootstrap = () =>
      fixture.staff.createMember(
        { email: 'lead@example.org', displayName: 'Lead', roles: ['admin', 'editor'] },
        { actorId: null, ip: '192.0.2.10', at: AT },
      );
    // Two bootstraps race on the empty table: one gets in, the other must name an actor.
    const raced = await Promise.all([bootstrap(), bootstrap()]);
    expect(raced.map((result) => result.kind).sort()).toEqual(['actor_required', 'created']);
    const created = raced[0].kind === 'created' ? raced[0] : raced[1];
    if (created.kind !== 'created') throw new Error('expected a new member');
    expect(await fixture.staff.findMember(created.staffId)).toEqual({
      staffId: created.staffId,
      email: 'lead@example.org',
      displayName: 'Lead',
      roles: ['admin', 'editor'],
      disabled: false,
      admittedAt: AT,
      admittedBy: created.staffId,
    });
    const again = await fixture.staff.createMember(
      { email: 'lead@example.org', displayName: 'Other', roles: [] },
      { actorId: created.staffId, at: AT },
    );
    expect(again).toEqual({ kind: 'email_taken' });
    expect(await fixture.auditActions(created.staffId)).toEqual(['staff.manage']);
    const { rows } = await pool.query<{ actor_id: string; ip: string }>(
      'SELECT actor_id::text, host(ip) AS ip FROM staff_audit_log WHERE entity_id = $1',
      [created.staffId],
    );
    expect(rows).toEqual([{ actor_id: created.staffId, ip: '192.0.2.10' }]);
  });

  it('refuses a member without an actor once anyone exists', async () => {
    await fixture.newMember();
    const email = 'second-bootstrap@example.org';
    expect(
      await fixture.staff.createMember(
        { email, displayName: 'Second', roles: ['admin'] },
        { actorId: null, at: AT },
      ),
    ).toEqual({ kind: 'actor_required' });
    const { rows } = await pool.query('SELECT 1 FROM staff_members WHERE email = $1', [email]);
    expect(rows).toEqual([]);
  });

  it('refuses an email that is not lower case', async () => {
    const actorId = await fixture.newMember(['admin']);
    await expect(
      fixture.staff.createMember(
        { email: 'Mixed@Example.org', displayName: 'M', roles: [] },
        { actorId, at: AT },
      ),
    ).rejects.toThrow(/check constraint/);
  });

  it('accepts each TOTP step once, in order, and exactly once under a race', async () => {
    const id = await fixture.newMember();
    await fixture.staff.enrollTotp(id, { sealed: SEALED, algorithm: 'sha1' }, [codeHash(1)], {
      actorId: id,
      at: AT,
    });
    expect((await fixture.staff.findTotpFactor(id))?.lastUsedStep).toBeNull();

    expect(await fixture.staff.advanceTotpStep(id, 100)).toBe(true);
    expect(await fixture.staff.advanceTotpStep(id, 100)).toBe(false);
    expect(await fixture.staff.advanceTotpStep(id, 99)).toBe(false);

    const raced = await Promise.all(
      Array.from({ length: 4 }, () => fixture.staff.advanceTotpStep(id, 101)),
    );
    expect(raced.filter(Boolean)).toHaveLength(1);
    expect((await fixture.staff.findTotpFactor(id))?.lastUsedStep).toBe(101);
  });

  it('round-trips the sealed secret as bytes', async () => {
    const id = await fixture.newMember();
    await fixture.staff.enrollTotp(id, { sealed: SEALED, algorithm: 'sha256' }, [], {
      actorId: id,
      at: AT,
    });
    expect(await fixture.staff.findTotpFactor(id)).toEqual({
      sealed: SEALED,
      algorithm: 'sha256',
      lastUsedStep: null,
    });
  });

  it('spends a recovery code once, and re-enrollment voids the old set and the step', async () => {
    const id = await fixture.newMember();
    await fixture.staff.enrollTotp(
      id,
      { sealed: SEALED, algorithm: 'sha1' },
      [codeHash(1), codeHash(2)],
      {
        actorId: id,
        at: AT,
      },
    );
    await fixture.staff.advanceTotpStep(id, 500);

    expect(await fixture.staff.consumeRecoveryCode(id, codeHash(1), { at: AT })).toBe(true);
    expect(await fixture.staff.consumeRecoveryCode(id, codeHash(1), { at: AT })).toBe(false);
    expect(await fixture.staff.consumeRecoveryCode(id, codeHash(9), { at: AT })).toBe(false);

    await fixture.staff.enrollTotp(id, { sealed: SEALED, algorithm: 'sha1' }, [codeHash(3)], {
      actorId: id,
      at: AT,
    });
    expect(await fixture.staff.consumeRecoveryCode(id, codeHash(2), { at: AT })).toBe(false);
    expect(await fixture.staff.consumeRecoveryCode(id, codeHash(3), { at: AT })).toBe(true);
    expect((await fixture.staff.findTotpFactor(id))?.lastUsedStep).toBeNull();

    expect(await fixture.auditActions(id)).toEqual([
      'staff.manage',
      'staff.second_factor_enrolled',
      'staff.recovery_code_used',
      'staff.second_factor_enrolled',
      'staff.recovery_code_used',
    ]);
  });

  it('locks a disabled member out of every second-factor path', async () => {
    const id = await fixture.newMember();
    await fixture.staff.enrollTotp(id, { sealed: SEALED, algorithm: 'sha1' }, [codeHash(4)], {
      actorId: id,
      at: AT,
    });
    await pool.query('UPDATE staff_members SET disabled_at = now() WHERE id = $1', [id]);

    expect(await fixture.staff.findTotpFactor(id)).toBeNull();
    expect(await fixture.staff.advanceTotpStep(id, 1)).toBe(false);
    expect(await fixture.staff.consumeRecoveryCode(id, codeHash(4), { at: AT })).toBe(false);
    await expect(
      fixture.staff.enrollTotp(id, { sealed: SEALED, algorithm: 'sha1' }, [], {
        actorId: id,
        at: AT,
      }),
    ).rejects.toThrow(/disabled/);
    expect((await fixture.staff.findMember(id))?.disabled).toBe(true);
  });

  describe('WebAuthn credentials (migration 027)', () => {
    let keyCounter = 0;
    function credential(signCount = 0) {
      keyCounter += 1;
      return {
        credentialId: new Uint8Array(32).fill(keyCounter),
        publicKeyCose: new Uint8Array(77).fill(0xa5),
        algorithm: -7 as const,
        signCount,
        backupEligible: false,
        label: `Key ${String(keyCounter)}`,
      };
    }

    it('enrolls keys, refuses a credential id already held, and audits only the win', async () => {
      const a = await fixture.newMember();
      const b = await fixture.newMember();
      const key = credential(5);
      expect(
        await fixture.staff.enrollWebAuthnCredential(a, key, [codeHash(9)], { actorId: a, at: AT }),
      ).toEqual({ kind: 'enrolled' });
      expect(
        await fixture.staff.enrollWebAuthnCredential(b, key, [codeHash(10)], {
          actorId: b,
          at: AT,
        }),
      ).toEqual({ kind: 'credential_taken' });
      expect(await fixture.auditActions(b)).toEqual(['staff.manage']);
      // The losing enrollment left b's (empty) codes alone.
      expect(await fixture.staff.consumeRecoveryCode(b, codeHash(10), { at: AT })).toBe(false);
      expect(await fixture.staff.consumeRecoveryCode(a, codeHash(9), { at: AT })).toBe(true);

      const found = await fixture.staff.findWebAuthnCredential(key.credentialId);
      expect(found).toMatchObject({ staffId: a, signCount: 5, algorithm: -7, lastUsedAt: null });
      expect(found?.publicKeyCose).toEqual(key.publicKeyCose);
      await fixture.staff.enrollWebAuthnCredential(a, credential(), null, { actorId: a, at: AT });
      expect((await fixture.staff.listWebAuthnCredentials(a)).map((c) => c.label)).toHaveLength(2);
      expect(await fixture.auditActions(a)).toEqual([
        'staff.manage',
        'staff.second_factor_enrolled',
        'staff.recovery_code_used',
        'staff.second_factor_enrolled',
      ]);
    });

    it('lets exactly one of two racing assertions advance the counter', async () => {
      const id = await fixture.newMember();
      const key = credential(7);
      await fixture.staff.enrollWebAuthnCredential(id, key, null, { actorId: id, at: AT });
      const results = await Promise.all([
        fixture.staff.advanceWebAuthnSignCount(key.credentialId, 8, AT + 1000),
        fixture.staff.advanceWebAuthnSignCount(key.credentialId, 8, AT + 1000),
      ]);
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await fixture.staff.advanceWebAuthnSignCount(key.credentialId, 8, AT + 2000)).toBe(
        false,
      );
      expect(await fixture.staff.advanceWebAuthnSignCount(key.credentialId, 3, AT + 2000)).toBe(
        false,
      );
      expect(await fixture.staff.findWebAuthnCredential(key.credentialId)).toMatchObject({
        signCount: 8,
        lastUsedAt: AT + 1000,
      });
    });

    it('keeps accepting a passkey whose counter stays at zero', async () => {
      const id = await fixture.newMember();
      const key = credential(0);
      await fixture.staff.enrollWebAuthnCredential(id, key, null, { actorId: id, at: AT });
      expect(await fixture.staff.advanceWebAuthnSignCount(key.credentialId, 0, AT + 1)).toBe(true);
      expect(await fixture.staff.advanceWebAuthnSignCount(key.credentialId, 0, AT + 2)).toBe(true);
    });

    it('locks a disabled member out of their keys', async () => {
      const id = await fixture.newMember();
      const key = credential(1);
      await fixture.staff.enrollWebAuthnCredential(id, key, null, { actorId: id, at: AT });
      await pool.query('UPDATE staff_members SET disabled_at = now() WHERE id = $1', [id]);
      expect(await fixture.staff.findWebAuthnCredential(key.credentialId)).toBeNull();
      expect(await fixture.staff.listWebAuthnCredentials(id)).toEqual([]);
      expect(await fixture.staff.advanceWebAuthnSignCount(key.credentialId, 2, AT)).toBe(false);
      await expect(
        fixture.staff.enrollWebAuthnCredential(id, credential(), null, { actorId: id, at: AT }),
      ).rejects.toThrow(/disabled/);
    });

    it('refuses an algorithm the verifier does not accept', async () => {
      const id = await fixture.newMember();
      await expect(
        pool.query(
          `INSERT INTO staff_webauthn_credentials
             (credential_id, staff_id, public_key_cose, algorithm, sign_count, backup_eligible,
              label, enrolled_at)
           VALUES ($1, $2, $3, -35, 0, false, 'k', now())`,
          [Buffer.alloc(16, 0xee), id, Buffer.alloc(77, 1)],
        ),
      ).rejects.toThrow(/check constraint/);
    });
  });

  it('rolls back both member and roles when the audit insert is rejected', async () => {
    const actorId = await fixture.newMember(['admin']);
    await db.query(
      'ALTER TABLE staff_audit_log ADD CONSTRAINT reject_audit CHECK (false) NOT VALID',
    );
    const email = 'rollback@example.org';
    try {
      await expect(
        fixture.staff.createMember(
          { email, displayName: 'Rollback', roles: ['editor'] },
          { actorId, at: AT },
        ),
      ).rejects.toMatchObject({ code: '23514', constraint: 'reject_audit' });
      expect((await db.query('SELECT id FROM staff_members WHERE email=$1', [email])).rows).toEqual(
        [],
      );
    } finally {
      await db.query('ALTER TABLE staff_audit_log DROP CONSTRAINT reject_audit');
    }
    expect(
      await fixture.staff.createMember(
        { email, displayName: 'Retry', roles: ['editor'] },
        { actorId, at: AT },
      ),
    ).toMatchObject({ kind: 'created' });
  });

  it('serializes competing role replacements and audits only the change', async () => {
    const admin = await fixture.newMember(['admin']);
    const id = await fixture.newMember(['editor', 'moderator']);
    const replace = () =>
      fixture.staff.setRoles(id, ['admin', 'editor'], { actorId: admin, at: AT });
    const results = await Promise.all([replace(), replace()]);
    expect(results.map((r) => r.kind).sort()).toEqual(['changed', 'unchanged']);
    expect((await fixture.staff.findMember(id))?.roles).toEqual(['admin', 'editor']);
    expect(
      await fixture.staff.setRoles(id, ['editor', 'admin'], { actorId: admin, at: AT }),
    ).toEqual({ kind: 'unchanged' });
    expect(await fixture.auditActions(id)).toEqual(['staff.manage', 'staff.manage']);
  });
});
