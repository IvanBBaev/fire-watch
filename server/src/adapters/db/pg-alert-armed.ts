import type { Pool } from 'pg';

// K1 is a current snapshot. Deleted zones and revoked channels cannot be reconstructed
// from last_seen_at, so the operator cannot request a historical as-of date.
const SNAPSHOT = `
WITH activity AS (
  SELECT account_id, max(last_seen_at) AS seen
  FROM account_sessions
  WHERE last_seen_at > statement_timestamp() - interval '720 hours'
    AND last_seen_at <= statement_timestamp()
  GROUP BY account_id
), live AS (
  SELECT activity.seen,
    EXISTS (
      SELECT 1 FROM watch_zones z
      WHERE z.account_id = a.id AND z.deleted_at IS NULL AND z.centre_ciphertext IS NOT NULL
    ) AND EXISTS (
      SELECT 1 FROM channel_subscriptions c
      WHERE c.account_id = a.id AND c.revoked_at IS NULL
        AND c.confirmed_at <= statement_timestamp() AND c.endpoint <> ''
    ) AS armed
  FROM accounts a LEFT JOIN activity ON activity.account_id = a.id
  WHERE a.deleted_at IS NULL
)
SELECT statement_timestamp() AS measured_at,
       count(*) FILTER (WHERE armed)::integer AS armed,
       count(*) FILTER (WHERE armed AND seen > statement_timestamp() - interval '168 hours')::integer AS weekly,
       count(seen)::integer AS active_30d
FROM live`;

export async function alertArmedSnapshot(pool: Pool) {
  const { rows } = await pool.query<{
    measured_at: Date;
    armed: number;
    weekly: number;
    active_30d: number;
  }>(SNAPSHOT);
  const row = rows[0];
  if (!row) throw new Error('Missing K1 aggregate');
  return {
    metric: 'alert_armed_v1',
    measured_at: row.measured_at.toISOString(),
    alert_armed_accounts: row.armed,
    alert_armed_weekly_users: row.weekly,
    active_accounts_30d: row.active_30d,
  };
}
