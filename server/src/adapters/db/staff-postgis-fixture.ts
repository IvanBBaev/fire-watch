import type { Pool } from 'pg';
import type { StaffStore } from '../../core/ports/staff-stores.js';
import { createPgStaffStore } from './pg-staff-store.js';

export function staffFixture(pool: Pool, at: number) {
  const staff = createPgStaffStore(pool);
  let emailCounter = 0;

  async function newMember(roles: Parameters<StaffStore['createMember']>[0]['roles'] = ['editor']) {
    emailCounter += 1;
    // Only the first member of a database may be admitted without an actor.
    const { rows } = await pool.query<{ id: string }>(
      'SELECT id::text FROM staff_members ORDER BY created_at, id LIMIT 1',
    );
    const created = await staff.createMember(
      { email: `staff${String(emailCounter)}@example.org`, displayName: 'Staff', roles },
      { actorId: rows[0]?.id ?? null, at },
    );
    if (created.kind !== 'created') throw new Error('member not created');
    return created.staffId;
  }

  async function auditActions(entityId: string): Promise<string[]> {
    const { rows } = await pool.query<{ action: string }>(
      'SELECT action FROM staff_audit_log WHERE entity_id = $1 ORDER BY id',
      [entityId],
    );
    return rows.map((r) => r.action);
  }

  return { staff, newMember, auditActions };
}
