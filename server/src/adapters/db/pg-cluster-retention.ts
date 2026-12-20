import {
  retentionBounds,
  type ClusterRetentionRequest,
} from '../../core/clustering/cluster-retention.js';
import type { Pool } from 'pg';

// The identity writer locks this same run before reading the working set.
// Never overlap a busy cycle. Also protect revived events and late arrivals.
const candidates = `
WITH ready AS MATERIALIZED (
 SELECT id FROM clustering_runs
 WHERE id=$1::bigint AND kind='live' AND lifecycle_ticked_at >= $3::timestamptz
 AND statement_timestamp() >= $3::timestamptz
 FOR UPDATE SKIP LOCKED
), eligible AS MATERIALIZED (
 SELECT c.id FROM ready r
 JOIN clusters c ON c.clustering_run_id=r.id
 JOIN fire_events e ON e.id=c.fire_event_id
 WHERE e.status='archived' AND NOT e.needs_review
 AND c.last_detection_at < $2::timestamptz AND c.minted_at < $2::timestamptz AND c.updated_at < $2::timestamptz
 AND e.last_detection_at < $2::timestamptz
 AND EXISTS (SELECT 1 FROM event_detections ed WHERE ed.clustering_run_id=r.id
  AND ed.fire_event_id=e.id AND ed.detection_uid=c.seed_detection_uid)
 ORDER BY c.id LIMIT 500
 FOR UPDATE OF c,e
)`;
const summary = `SELECT EXISTS(SELECT 1 FROM ready) AS ready, count(*)::int AS eligible FROM eligible`;
const preview = candidates + summary;
const apply =
  candidates +
  `, removed AS (
 DELETE FROM clusters c USING eligible WHERE c.id=eligible.id RETURNING c.id
) SELECT totals.*, (SELECT count(*)::int FROM removed) AS removed FROM (` +
  summary +
  `) totals`;

export async function retainClusters(pool: Pool, request: ClusterRetentionRequest) {
  const bounds = retentionBounds(request);
  const { rows } = await pool.query<{ ready: boolean; eligible: number; removed?: number }>(
    request.apply ? apply : preview,
    [request.runId, bounds.cutoff, bounds.notBefore],
  );
  const row = rows[0];
  if (!row) throw new Error('Missing retention summary');
  return { ...bounds, ready: row.ready, eligible: row.eligible, removed: row.removed ?? 0 };
}
