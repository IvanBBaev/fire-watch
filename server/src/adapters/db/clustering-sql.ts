const LOCK_LIVE_RUNS = 'SELECT pg_advisory_xact_lock($1)';

const SELECT_LIVE_RUNS = `
SELECT id::text AS id, kind, config_version, config_digest, lifecycle_ticked_at
  FROM clustering_runs
 WHERE kind = 'live'
 ORDER BY id
`.trim();

const INSERT_LIVE_RUN = `
INSERT INTO clustering_runs (kind, config_version, config_digest, params)
VALUES ('live', $1, $2, $3::jsonb)
RETURNING id::text AS id, kind, config_version, config_digest, lifecycle_ticked_at
`.trim();

/**
 * A batch is pending when the run's ledger does not hold it. The ledger, not a cursor,
 * is the answer: a second ingest writer (the CLI beside the worker, an overlapping
 * deploy) can commit a batch whose `available_at` sorts before one already clustered,
 * and a forward-only high-water mark would never offer it — its rows would sit in the
 * archive unclustered for good.
 *
 * The anti-join is bounded so a run never reaches into the whole archive: batches from
 * `$2` (one active window back) on, plus anything at or after the newest ledger entry,
 * which is the backlog of a worker that was down for longer than a window. A late batch
 * older than both is outside the working set it would attach to and stays unclustered.
 * `COLLATE "C"` makes the source order bytewise, which is the order the engine and the
 * replay sort sources in.
 */
const SELECT_PENDING_BATCHES = `
WITH cursor AS (
  SELECT max(available_at) AS available_at
    FROM clustering_batches
   WHERE clustering_run_id = $1
)
SELECT b.source, b.available_at
  FROM ingest_batches b
  CROSS JOIN cursor c
 WHERE (b.available_at >= $2 OR b.available_at >= c.available_at)
   AND NOT EXISTS (
         SELECT 1 FROM clustering_batches l
          WHERE l.clustering_run_id = $1
            AND l.available_at = b.available_at
            AND l.source = b.source)
 ORDER BY b.available_at, b.source COLLATE "C"
 LIMIT $3
`.trim();

const LOCK_RUN = `
SELECT lifecycle_ticked_at FROM clustering_runs WHERE id = $1 FOR UPDATE
`.trim();

const SELECT_LEDGER_ENTRY = `
SELECT 1 FROM clustering_batches
 WHERE clustering_run_id = $1 AND available_at = $2 AND source = $3
`.trim();

/**
 * Exactly the rows the poll inserted: a detection's `available_at` is the first poll
 * that delivered it, so re-delivered rows belong to their original batch and are not
 * here. Quarantined rows are not evidence of a fire (E1) and are never clustered.
 */
const SELECT_BATCH_DETECTIONS = `
SELECT detection_uid, source, available_at, acq_ts, lat::text AS lat, lon::text AS lon,
       scan_km, track_km
  FROM detections
 WHERE available_at = $1 AND source = $2 AND NOT quarantined
 ORDER BY detection_uid COLLATE "C"
`.trim();

/**
 * The scorer's rows, by `(acq_ts, detection_uid)` so the lookup prunes on the partition key.
 * Only detections the core named as members of a rescored event are asked for, and a member
 * is never quarantined, so there is no quarantine filter to get wrong.
 */
const SELECT_SCORING_DETECTIONS = `
SELECT d.detection_uid, d.source, d.acq_ts, d.lat::text AS lat, d.lon::text AS lon,
       d.confidence, d.day_night, d.frp_mw, d.scan_km, d.track_km
  FROM unnest($1::text[], $2::timestamptz[]) AS k(detection_uid, acq_ts)
  JOIN detections d ON d.acq_ts = k.acq_ts AND d.detection_uid = k.detection_uid
 ORDER BY d.acq_ts, d.detection_uid COLLATE "C"
`.trim();

/** The member columns every member read projects, in `decodeMember`'s names. */
const MEMBER_COLUMNS = `
d.detection_uid, d.source, d.acq_ts, d.lat::text AS lat, d.lon::text AS lon,
d.scan_km, d.track_km, d.frp_mw
`.trim();

/**
 * The working set: live-run clusters whose event is still live, with their members.
 * Members are reached through the cluster's *current* event, which is what makes the
 * copies a merge leaves under a tombstone invisible here.
 */
const SELECT_WORKING_SET = `
SELECT c.id::text AS cluster_id, e.public_id, c.seed_detection_uid, c.minted_at,
       e.config_version, e.source_registry_version,
       ${MEMBER_COLUMNS}
  FROM clusters c
  JOIN fire_events e ON e.id = c.fire_event_id AND e.merged_into IS NULL
  JOIN event_detections ed
    ON ed.clustering_run_id = c.clustering_run_id AND ed.fire_event_id = c.fire_event_id
  JOIN detections d ON d.acq_ts = ed.acq_ts AND d.detection_uid = ed.detection_uid
 WHERE c.clustering_run_id = $1 AND c.last_detection_at >= $2
 ORDER BY c.id, d.acq_ts, d.detection_uid COLLATE "C"
`.trim();

const SELECT_NEXT_CLUSTER_ID = `
SELECT (COALESCE(max(id), 0) + 1)::text AS next_id FROM clusters
`.trim();

const SELECT_PUBLIC_IDS = `
SELECT public_id FROM fire_events ORDER BY public_id COLLATE "C"
`.trim();

const SELECT_ALIASES = `
SELECT t.public_id AS tombstone, s.public_id AS survivor
  FROM fire_events t
  JOIN fire_events s ON s.id = t.merged_into
 ORDER BY t.public_id COLLATE "C"
`.trim();

/**
 * Live, non-invalidated events of the run near any of the queried points and last
 * detected inside that query's window. One statement for the whole batch: the queries
 * arrive as parallel arrays and are joined as a set.
 */
const SELECT_REIGNITION_CANDIDATES = `
SELECT DISTINCT ON (c.id) c.id::text AS cluster_id, e.public_id,
       ST_Y(e.centroid) AS lat, ST_X(e.centroid) AS lon,
       e.started_at, e.last_detection_at
  FROM unnest($2::double precision[], $3::double precision[], $4::double precision[],
              $5::timestamptz[], $6::timestamptz[])
         AS q(lat, lon, radius_m, not_before, not_after)
  JOIN fire_events e
    ON e.merged_into IS NULL
   AND NOT e.invalidated
   AND e.last_detection_at BETWEEN q.not_before AND q.not_after
   AND ST_DWithin(e.centroid::geography,
                  ST_SetSRID(ST_MakePoint(q.lon, q.lat), 4326)::geography,
                  q.radius_m)
  JOIN clusters c ON c.fire_event_id = e.id AND c.clustering_run_id = $1
 ORDER BY c.id
`.trim();

/**
 * A seed's registry row. `status_changed_at` is the minting instant: the event entered
 * `active` when it was minted, and that is the batch instant, not the wall clock.
 */
const INSERT_SEEDED_EVENT = `
INSERT INTO fire_events (
  public_id, status, status_changed_at, display_tier, started_at, last_detection_at,
  centroid, hull, hull_diameter_km, needs_review, detection_count, source_mix,
  config_version, source_registry_version
)
VALUES (
  $1, 'active', $2, 'map', $3, $4,
  ST_SetSRID(ST_MakePoint($6::double precision, $5::double precision), 4326),
  ST_GeomFromText($7, 4326), $8, $9, $10, $11::jsonb,
  $12, $13
)
RETURNING id::text AS id
`.trim();

const INSERT_CLUSTER = `
INSERT INTO clusters (
  clustering_run_id, fire_event_id, centroid, hull, first_detection_at, last_detection_at,
  detection_count, seed_detection_uid, minted_at
)
VALUES (
  $1, $2, ST_SetSRID(ST_MakePoint($4::double precision, $3::double precision), 4326),
  ST_GeomFromText($5, 4326), $6, $7, $8, $9, $10
)
`.trim();

/**
 * `LEFT JOIN` so an assignment to an unknown public id fails the statement on the NOT
 * NULL `fire_event_id` instead of being dropped by an inner join — the same trick, for
 * the same reason, as the alert-state upsert. No `ON CONFLICT`: the engine never assigns a
 * detection it already holds (`alreadyAssigned`), so a conflict here is a bug to surface.
 */
const INSERT_ASSIGNMENTS = `
INSERT INTO event_detections (clustering_run_id, fire_event_id, detection_uid, acq_ts)
SELECT $1, e.id, a.detection_uid, a.acq_ts
  FROM unnest($2::text[], $3::text[], $4::timestamptz[]) AS a(public_id, detection_uid, acq_ts)
  LEFT JOIN fire_events e ON e.public_id = a.public_id
`.trim();

const UPDATE_TOMBSTONES = `
UPDATE fire_events t
   SET merged_into = s.id, updated_at = now()
  FROM unnest($1::text[], $2::text[]) AS m(public_id, merged_into)
  JOIN fire_events s ON s.public_id = m.merged_into
 WHERE t.public_id = m.public_id
`.trim();

const COPY_REATTRIBUTED_DETECTIONS = `
INSERT INTO event_detections (clustering_run_id, fire_event_id, detection_uid, acq_ts)
SELECT $1, t.id, ed.detection_uid, ed.acq_ts
  FROM unnest($2::text[], $3::text[]) AS m(from_id, to_id)
  JOIN fire_events f ON f.public_id = m.from_id
  JOIN fire_events t ON t.public_id = m.to_id
  JOIN event_detections ed ON ed.clustering_run_id = $1 AND ed.fire_event_id = f.id
ON CONFLICT DO NOTHING
`.trim();

/** Working-set rows of the clusters a merge absorbed. The tombstones stay in the registry. */
const DELETE_ABSORBED_CLUSTERS = `
DELETE FROM clusters c
 USING fire_events e
 WHERE c.clustering_run_id = $1
   AND c.fire_event_id = e.id
   AND e.public_id = ANY($2::text[])
`.trim();

const UPDATE_REIGNITION_LINKS = `
UPDATE fire_events e
   SET related_event_id = r.id, relation_kind = l.relation_kind, updated_at = now()
  FROM unnest($1::text[], $2::text[], $3::text[]) AS l(public_id, related_public_id, relation_kind)
  JOIN fire_events r ON r.public_id = l.related_public_id
 WHERE e.public_id = l.public_id AND e.merged_into IS NULL
`.trim();

/**
 * The arrays both aggregate statements unnest, in `aggregateArrays`' order. The score
 * columns ride along in the same unnest (the cluster statement ignores them) so that one
 * set of arrays, aligned by construction, is what both statements read.
 */
const AGGREGATE_UNNEST = `
unnest($2::text[], $3::timestamptz[], $4::timestamptz[], $5::integer[], $6::text[],
       $7::double precision[], $8::double precision[], $9::text[], $10::real[], $11::boolean[],
       $12::real[], $13::text[], $14::boolean[], $15::text[], $16::text[], $17::text[],
       $18::text[])
  AS a(public_id, started_at, last_detection_at, detection_count, source_mix,
       lat, lon, hull, hull_diameter_km, needs_review,
       score, score_params_version, score_invalidated, score_invalidated_reason,
       static_source_verdict, static_source_mask_version, static_source_policy_version)
`.trim();

/**
 * An invalidation no verdict owns — anything curation wrote (or a NULL reason) — over the
 * event row `e`. Only these are sticky.
 */
const STICKY_INVALIDATION = `
e.invalidated AND (e.invalidated_reason IS NULL
                   OR e.invalidated_reason NOT IN ('static_source', 'suspected_static_source'))
`.trim();

/**
 * The `SET` items a static-source verdict writes, over a source row `a` with
 * `score_invalidated`, `score_invalidated_reason` and the three stamp columns (021).
 *
 * The two static-source reasons are owned by the verdict: every rescore rewrites them, so
 * the batch that adds a detection off the source releases a §3.6 override (under §5.2.2
 * that detection would have made an event of its own — a real fire next to a flare is
 * never hidden), the night detection that breaks the §6.2 rule ("zero night detections
 * *ever*") releases the quarantine, and a mask refresh that drops a wrongly mapped source
 * releases every event it decided. Anything else — curation — is
 * {@link STICKY_INVALIDATION}: no rescore clears it, because un-invalidating is a curation
 * decision. A stamp of all NULLs (no evaluator wired) is written as such.
 */
const STATIC_SOURCE_INVALIDATION = `
invalidated = CASE
  WHEN ${STICKY_INVALIDATION} THEN true
  ELSE a.score_invalidated
END,
invalidated_reason = CASE
  WHEN ${STICKY_INVALIDATION} THEN e.invalidated_reason
  WHEN a.score_invalidated THEN a.score_invalidated_reason
  WHEN e.invalidated THEN NULL
  ELSE e.invalidated_reason
END,
static_source_verdict = a.static_source_verdict,
static_source_mask_version = a.static_source_mask_version,
static_source_policy_version = a.static_source_policy_version
`.trim();

/**
 * The projection of every changed live event. FRP is not part of the core's aggregate —
 * it is a scoring input, deliberately absent from identity — so max and sum are taken
 * here from the members the event holds after this batch. 004's trigger draws the `seq`
 * bump iff a projected column actually changed.
 *
 * The D6 score is written here too, never on its own. A score changes only when the member
 * set does (the context inputs are constants — `LIVE_SCORE_CONTEXT`), and a member change
 * already moves `detection_count`/`last_detection_at`, so the one bump the trigger draws
 * for this row covers the score: no extra bump, and never a score change without one — the
 * alert evaluation's `seq` cursor (009) sees every rescore. `score` is `real`; a score is
 * quantised to 1e-6 in [0,1], at most six significant digits, which float4 holds exactly
 * enough to print back (shortest round-trip output, PG ≥ 12) as the same double, so an
 * unchanged score rewritten is an unchanged column and draws no bump.
 *
 * `invalidated` is only ever set here (and by the tick's static-source sweep, with the
 * same rule — {@link STATIC_SOURCE_INVALIDATION}): see there for which invalidation a
 * rescore may clear and which it may not.
 */
const UPDATE_EVENT_AGGREGATES = `
UPDATE fire_events e
   SET started_at = a.started_at,
       last_detection_at = a.last_detection_at,
       detection_count = a.detection_count,
       source_mix = a.source_mix::jsonb,
       centroid = ST_SetSRID(ST_MakePoint(a.lon, a.lat), 4326),
       hull = ST_GeomFromText(a.hull, 4326),
       hull_diameter_km = a.hull_diameter_km,
       needs_review = a.needs_review,
       max_frp_mw = frp.max_frp_mw,
       sum_frp_mw = frp.sum_frp_mw,
       score = a.score,
       score_params_version = a.score_params_version,
       ${STATIC_SOURCE_INVALIDATION},
       updated_at = now()
  FROM ${AGGREGATE_UNNEST}
  CROSS JOIN LATERAL (
    SELECT max(d.frp_mw) AS max_frp_mw, sum(d.frp_mw) AS sum_frp_mw
      FROM fire_events own
      JOIN event_detections ed
        ON ed.clustering_run_id = $1 AND ed.fire_event_id = own.id
      JOIN detections d ON d.acq_ts = ed.acq_ts AND d.detection_uid = ed.detection_uid
     WHERE own.public_id = a.public_id
  ) AS frp
 WHERE e.public_id = a.public_id AND e.merged_into IS NULL
`.trim();

const UPDATE_CLUSTER_AGGREGATES = `
UPDATE clusters c
   SET centroid = ST_SetSRID(ST_MakePoint(a.lon, a.lat), 4326),
       hull = ST_GeomFromText(a.hull, 4326),
       first_detection_at = a.started_at,
       last_detection_at = a.last_detection_at,
       detection_count = a.detection_count,
       updated_at = now()
  FROM ${AGGREGATE_UNNEST}
  JOIN fire_events e ON e.public_id = a.public_id
 WHERE c.clustering_run_id = $1 AND c.fire_event_id = e.id
`.trim();

const INSERT_LEDGER_ENTRY = `
INSERT INTO clustering_batches (
  clustering_run_id, source, available_at, detections, seeded, attached, merged,
  unattached, already_assigned
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
`.trim();

/**
 * Every event of the run the tick still has work on (see `TickTransaction`), with its
 * members. Curated events are returned and left to the core to set aside, so the count
 * of them can be reported rather than silently shrinking the set.
 */
const SELECT_TICK_EVENTS = `
SELECT e.public_id, e.status, e.display_tier, e.inactive_since, e.miss_evidence,
       e.geo_weight_day, e.geo_weight_spent, e.lifecycle_blind_since,
       e.lifecycle_seen_detection_at,
       ${MEMBER_COLUMNS}
  FROM clusters c
  JOIN fire_events e ON e.id = c.fire_event_id
  JOIN event_detections ed
    ON ed.clustering_run_id = c.clustering_run_id AND ed.fire_event_id = c.fire_event_id
  JOIN detections d ON d.acq_ts = ed.acq_ts AND d.detection_uid = ed.detection_uid
 WHERE c.clustering_run_id = $1
   AND e.merged_into IS NULL
   AND NOT e.invalidated
   AND (e.status <> 'archived' OR e.last_detection_at >= $2)
 ORDER BY e.public_id COLLATE "C", d.acq_ts, d.detection_uid COLLATE "C"
`.trim();

/**
 * The tick's static-source sweep (TASKS F16, "rescore on mask change"): live events of the
 * run whose stored verdict was taken against a different mask or policy version than the
 * one loaded — or none (NULL after 021) — with their scoring rows. Same horizon as the
 * tick (archived events older than `activeSince` have nothing left to show or hide).
 * Curation's sticky invalidations are left out: no verdict could change them. Bounded per tick by
 * `$5`, oldest-id first, so a first deploy after 021 converges over a few ticks instead of
 * holding the run lock over the whole registry.
 */
const SELECT_STATIC_SOURCE_STALE = `
WITH stale AS (
  SELECT e.id, e.public_id
    FROM clusters c
    JOIN fire_events e ON e.id = c.fire_event_id
   WHERE c.clustering_run_id = $1
     AND e.merged_into IS NULL
     AND NOT (${STICKY_INVALIDATION})
     AND (e.status <> 'archived' OR e.last_detection_at >= $2)
     AND (e.static_source_mask_version IS DISTINCT FROM $3
          OR e.static_source_policy_version IS DISTINCT FROM $4)
   ORDER BY e.public_id COLLATE "C"
   LIMIT $5
)
SELECT s.public_id, d.detection_uid, d.source, d.acq_ts, d.lat::text AS lat,
       d.lon::text AS lon, d.confidence, d.day_night, d.frp_mw, d.scan_km, d.track_km
  FROM stale s
  JOIN event_detections ed ON ed.clustering_run_id = $1 AND ed.fire_event_id = s.id
  JOIN detections d ON d.acq_ts = ed.acq_ts AND d.detection_uid = ed.detection_uid
 ORDER BY s.public_id COLLATE "C", d.acq_ts, d.detection_uid COLLATE "C"
`.trim();

/**
 * The sweep's write: the verdict, and the score it implies (0 under the override, the
 * formula's otherwise — the members did not change, so for any other verdict this is the
 * score already stored). Invalidation follows {@link STATIC_SOURCE_INVALIDATION}.
 */
const UPDATE_STATIC_SOURCE_VERDICTS = `
UPDATE fire_events e
   SET score = a.score,
       score_params_version = a.score_params_version,
       ${STATIC_SOURCE_INVALIDATION},
       updated_at = now()
  FROM unnest($1::text[], $2::real[], $3::text[], $4::boolean[], $5::text[], $6::text[],
              $7::text[], $8::text[])
         AS a(public_id, score, score_params_version, score_invalidated,
              score_invalidated_reason, static_source_verdict, static_source_mask_version,
              static_source_policy_version)
 WHERE e.public_id = a.public_id AND e.merged_into IS NULL
`.trim();

/**
 * The carry. None of these columns is in 004's trigger list, so writing them every tick
 * moves no `seq` and invalidates no client cache; `updated_at` is left alone for the same
 * reason — it is the timestamp of the last change anyone could see.
 */
const UPDATE_CARRIES = `
UPDATE fire_events e
   SET miss_evidence = c.miss_evidence,
       geo_weight_day = c.geo_weight_day,
       geo_weight_spent = c.geo_weight_spent,
       lifecycle_blind_since = c.blind_since,
       lifecycle_seen_detection_at = c.seen_detection_at
  FROM unnest($1::text[], $2::double precision[], $3::timestamptz[], $4::double precision[],
              $5::timestamptz[], $6::timestamptz[])
         AS c(public_id, miss_evidence, geo_weight_day, geo_weight_spent, seen_detection_at,
              blind_since)
 WHERE e.public_id = c.public_id AND e.merged_into IS NULL
`.trim();

const UPDATE_TICKED_AT = `
UPDATE clustering_runs SET lifecycle_ticked_at = $2 WHERE id = $1
`.trim();

export const PG_CLUSTERING_SQL = Object.freeze({
  lockLiveRuns: LOCK_LIVE_RUNS,
  selectLiveRuns: SELECT_LIVE_RUNS,
  insertLiveRun: INSERT_LIVE_RUN,
  selectPendingBatches: SELECT_PENDING_BATCHES,
  lockRun: LOCK_RUN,
  selectLedgerEntry: SELECT_LEDGER_ENTRY,
  selectBatchDetections: SELECT_BATCH_DETECTIONS,
  selectScoringDetections: SELECT_SCORING_DETECTIONS,
  selectWorkingSet: SELECT_WORKING_SET,
  selectNextClusterId: SELECT_NEXT_CLUSTER_ID,
  selectPublicIds: SELECT_PUBLIC_IDS,
  selectAliases: SELECT_ALIASES,
  selectReignitionCandidates: SELECT_REIGNITION_CANDIDATES,
  insertSeededEvent: INSERT_SEEDED_EVENT,
  insertCluster: INSERT_CLUSTER,
  insertAssignments: INSERT_ASSIGNMENTS,
  updateTombstones: UPDATE_TOMBSTONES,
  copyReattributedDetections: COPY_REATTRIBUTED_DETECTIONS,
  deleteAbsorbedClusters: DELETE_ABSORBED_CLUSTERS,
  updateReignitionLinks: UPDATE_REIGNITION_LINKS,
  updateEventAggregates: UPDATE_EVENT_AGGREGATES,
  updateClusterAggregates: UPDATE_CLUSTER_AGGREGATES,
  insertLedgerEntry: INSERT_LEDGER_ENTRY,
  selectTickEvents: SELECT_TICK_EVENTS,
  selectStaticSourceStale: SELECT_STATIC_SOURCE_STALE,
  updateStaticSourceVerdicts: UPDATE_STATIC_SOURCE_VERDICTS,
  updateCarries: UPDATE_CARRIES,
  updateTickedAt: UPDATE_TICKED_AT,
});
