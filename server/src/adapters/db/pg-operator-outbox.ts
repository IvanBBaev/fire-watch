/**
 * {@link CanaryProbe} and {@link OperatorOutboxQueue} over `operator_outbox` (migration 064).
 *
 * `inject` resumes an unacknowledged probe instead of adding one, so a worker restart does
 * not reset the age of a canary that is stuck. A probe older than a day is dropped: after a
 * database restore it would report an age that says nothing about the path today.
 */

import type { CanaryProbe } from '../../core/ports/canary-probe.js';
import { isoFromEpochMs } from '../../core/ports/clock.js';
import type { OperatorOutboxQueue } from '../../core/ports/operator-outbox.js';
import { epochMs, string } from './pg-rows.js';

export interface PgOperatorOutboxPool {
  query<Row extends Record<string, unknown>>(
    text: string,
    values?: readonly unknown[],
  ): Promise<{ rows: Row[]; rowCount: number | null }>;
}

const DAY_MS = 86_400_000;
export const OPERATOR_OUTBOX_RETENTION_MS = 7 * DAY_MS;
export const CANARY_RESUME_MAX_AGE_MS = DAY_MS;
const LAST_ERROR_MAX_CHARS = 500;

const PRUNE = `
DELETE FROM operator_outbox
WHERE created_at < $1::timestamptz
   OR (kind = 'canary' AND provider_ack_at IS NULL AND created_at < $2::timestamptz)`;

const SELECT_OUTSTANDING = `
SELECT id::text AS id, created_at FROM operator_outbox
WHERE kind = 'canary' AND provider_ack_at IS NULL
ORDER BY id LIMIT 1`;

const INSERT_CANARY = `
INSERT INTO operator_outbox (kind, created_at, next_attempt_at)
VALUES ('canary', $1::timestamptz, $1::timestamptz)
RETURNING id::text AS id, created_at`;

const SELECT_ACK = `SELECT provider_ack_at FROM operator_outbox WHERE id = $1::bigint`;

// 20 s, 40 s, … capped at 5 min: several attempts fit inside the 10 min paging threshold.
const CLAIM = `
UPDATE operator_outbox SET
  attempts = attempts + 1,
  next_attempt_at = $1::timestamptz
    + make_interval(secs => LEAST(300, 20 * power(2, LEAST(attempts, 10))))
WHERE id = (
  SELECT id FROM operator_outbox
  WHERE provider_ack_at IS NULL AND next_attempt_at <= $1::timestamptz
  ORDER BY id LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id::text AS id`;

const ACKNOWLEDGE = `
UPDATE operator_outbox SET provider_ack_at = $2::timestamptz, last_error = NULL
WHERE id = $1::bigint AND provider_ack_at IS NULL`;

const RECORD_FAILURE = `
UPDATE operator_outbox SET last_error = $2
WHERE id = $1::bigint AND provider_ack_at IS NULL`;

export function createPgOperatorOutbox(
  pool: PgOperatorOutboxPool,
): CanaryProbe & OperatorOutboxQueue {
  return {
    async inject(now) {
      await pool.query(PRUNE, [
        isoFromEpochMs(now - OPERATOR_OUTBOX_RETENTION_MS),
        isoFromEpochMs(now - CANARY_RESUME_MAX_AGE_MS),
      ]);
      const outstanding = await pool.query(SELECT_OUTSTANDING);
      const row =
        outstanding.rows[0] ?? (await pool.query(INSERT_CANARY, [isoFromEpochMs(now)])).rows[0];
      if (row === undefined) throw new Error('the canary insert returned no row');
      return {
        probeId: string(row['id'], 'id'),
        injectedAt: epochMs(row['created_at'], 'created_at'),
      };
    },
    async observe(probeId) {
      const row = (await pool.query(SELECT_ACK, [probeId])).rows[0];
      if (row === undefined || row['provider_ack_at'] === null) return null;
      return epochMs(row['provider_ack_at'], 'provider_ack_at');
    },
    async claim(now) {
      const row = (await pool.query(CLAIM, [isoFromEpochMs(now)])).rows[0];
      return row === undefined ? null : { id: string(row['id'], 'id'), kind: 'canary' };
    },
    async acknowledge(id, at) {
      await pool.query(ACKNOWLEDGE, [id, isoFromEpochMs(at)]);
    },
    async recordFailure(id, error) {
      await pool.query(RECORD_FAILURE, [id, error.slice(0, LAST_ERROR_MAX_CHARS)]);
    },
  };
}
