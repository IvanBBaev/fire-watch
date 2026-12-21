import { assertSourceId } from '@fire-watch/contracts';
import type { ClusteringDetection } from '../../core/clustering/types.js';
import { canonicalJson } from '../../core/determinism/canonical-json.js';
import { canonicalPublicId } from '../../core/identity/identity-batch.js';
import { isoFromEpochMs, type EpochMs } from '../../core/ports/clock.js';
import type {
  BatchTransaction,
  BatchWrite,
  ClusteringRun,
  EventScore,
  PendingBatch,
  ScoringDetectionKey,
  StaticSourceStaleEvent,
  StaticSourceStaleQuery,
  StoredCarry,
  StoredMember,
  StoredTickEvent,
  StoredWorkingSet,
  TickTransaction,
} from '../../core/ports/clustering-store.js';
import type {
  ReignitionCandidateEvent,
  ReignitionQuery,
} from '../../core/ports/reignition-reader.js';
import type { AliasLinks } from '../../core/registry/alias-registry.js';
import type { ScoringDetection } from '../../core/scoring/features.js';
import { createPgAlertStateStore } from './pg-alert-state-store.js';
import { createPgEventStatusStore } from './pg-event-status-store.js';
import { epochMs, field, number, seqFrom, string } from './pg-rows.js';
import type { PgClusteringClient, Row } from './clustering-client.js';
import {
  decodeMember,
  groupClusters,
  decodeTickHead,
  decodeScoringDetection,
  nullableNumber,
  aggregateArrays,
  verdictArrays,
  hullWkt,
} from './clustering-rows.js';
import { PG_CLUSTERING_SQL as sql } from './clustering-sql.js';

/**
 * Margin on the reignition radius, in metres. The core re-tests every candidate against
 * the rule on its own planar metric; PostGIS measures on the spheroid. The two disagree by
 * far less than this at Bulgarian latitudes and radii of a few km, and a reader that
 * returns a wider set is correct but slower (the port's contract), so the margin only
 * has to be generous, not exact.
 */
const CANDIDATE_MARGIN_M = 250;

export function batchTransaction(
  client: PgClusteringClient,
  run: ClusteringRun,
  batch: PendingBatch,
  quantumKm: number,
): BatchTransaction {
  let applied = false;
  const alertStates = createPgAlertStateStore(client);

  return {
    async loadDetections(): Promise<readonly ClusteringDetection[]> {
      const { rows } = await client.query<Row>(sql.selectBatchDetections, [
        isoFromEpochMs(batch.availableAt),
        batch.source,
      ]);
      return rows.map((row) => ({
        detectionUid: string(field(row, 'detection_uid'), 'detection_uid'),
        source: assertSourceId(string(field(row, 'source'), 'source')),
        availableAt: epochMs(field(row, 'available_at'), 'available_at'),
        acqTsIso: isoFromEpochMs(epochMs(field(row, 'acq_ts'), 'acq_ts')),
        latCanonical: string(field(row, 'lat'), 'lat'),
        lonCanonical: string(field(row, 'lon'), 'lon'),
        scanKm: nullableNumber(field(row, 'scan_km'), 'scan_km'),
        trackKm: nullableNumber(field(row, 'track_km'), 'track_km'),
      }));
    },

    async loadWorkingSet(activeSince: EpochMs): Promise<StoredWorkingSet> {
      const [clusters, next, ids] = [
        await client.query<Row>(sql.selectWorkingSet, [run.id, isoFromEpochMs(activeSince)]),
        await client.query<Row>(sql.selectNextClusterId),
        await client.query<Row>(sql.selectPublicIds),
      ];
      const [nextRow] = next.rows;
      if (nextRow === undefined) throw new Error('next cluster id query returned no row');
      return {
        clusters: groupClusters(clusters.rows),
        nextClusterId: seqFrom(field(nextRow, 'next_id'), 'next_id'),
        takenPublicIds: ids.rows.map((row) => string(field(row, 'public_id'), 'public_id')),
      };
    },

    async loadAliases(): Promise<AliasLinks> {
      const { rows } = await client.query<Row>(sql.selectAliases);
      return new Map(
        rows.map((row) => [
          string(field(row, 'tombstone'), 'tombstone'),
          string(field(row, 'survivor'), 'survivor'),
        ]),
      );
    },

    loadAlertStates(publicIds) {
      return alertStates.loadStatesForEvents(publicIds);
    },

    async loadScoringDetections(
      keys: readonly ScoringDetectionKey[],
    ): Promise<readonly ScoringDetection[]> {
      if (keys.length === 0) return [];
      const { rows } = await client.query<Row>(sql.selectScoringDetections, [
        keys.map((k) => k.detectionUid),
        keys.map((k) => k.acqTsIso),
      ]);
      return rows.map(decodeScoringDetection);
    },

    async loadCandidates(
      queries: readonly ReignitionQuery[],
    ): Promise<readonly ReignitionCandidateEvent[]> {
      if (queries.length === 0) return [];
      const { rows } = await client.query<Row>(sql.selectReignitionCandidates, [
        run.id,
        queries.map((q) => q.at.lat),
        queries.map((q) => q.at.lon),
        queries.map((q) => q.radiusKm * 1000 + CANDIDATE_MARGIN_M),
        queries.map((q) => isoFromEpochMs(q.notBefore)),
        queries.map((q) => isoFromEpochMs(q.notAfter)),
      ]);
      return rows.map((row) => ({
        clusterId: seqFrom(field(row, 'cluster_id'), 'cluster_id'),
        publicId: string(field(row, 'public_id'), 'public_id'),
        centroid: { lat: number(field(row, 'lat'), 'lat'), lon: number(field(row, 'lon'), 'lon') },
        startedAt: epochMs(field(row, 'started_at'), 'started_at'),
        lastDetectionAt: epochMs(field(row, 'last_detection_at'), 'last_detection_at'),
        // No land-cover column or classifier exists; `null` is rule 5's middle band.
        fuelBand: null,
      }));
    },

    async applyBatch(write: BatchWrite): Promise<void> {
      if (applied) throw new Error('applyBatch called twice in one batch transaction');
      applied = true;
      await applyWrite(client, run, write, quantumKm);
    },
  };
}

/** The ten steps of one batch write, in the order the port's contract lays out. */
async function applyWrite(
  client: PgClusteringClient,
  run: ClusteringRun,
  { batch, result, writes, scores }: BatchWrite,
  quantumKm: number,
): Promise<void> {
  // 1. Seeds, one statement each in ascending engine id, so identity values are drawn in
  //    that order (module docblock). An absorbed seed gets its registry row — its id
  //    must resolve forever (I1) — and no working-set row.
  for (const seeded of writes.seededEvents) {
    const initial = seeded.initial;
    const inserted = await client.query<Row>(sql.insertSeededEvent, [
      initial.publicId,
      isoFromEpochMs(seeded.mintedAt),
      initial.startedAtIso,
      initial.lastDetectionAtIso,
      initial.centroidLatCanonical,
      initial.centroidLonCanonical,
      hullWkt(initial.hull),
      initial.hullDiameterQuanta * quantumKm,
      initial.needsReview,
      initial.detectionCount,
      canonicalJson(initial.sourceMix),
      seeded.configVersion,
      seeded.sourceRegistryVersion,
    ]);
    const [row] = inserted.rows;
    if (row === undefined)
      throw new Error(`fire_events insert of ${initial.publicId} returned no row`);
    if (seeded.absorbed) continue;
    await client.query(sql.insertCluster, [
      run.id,
      seqFrom(field(row, 'id'), 'id'),
      initial.centroidLatCanonical,
      initial.centroidLonCanonical,
      hullWkt(initial.hull),
      initial.startedAtIso,
      initial.lastDetectionAtIso,
      initial.detectionCount,
      seeded.seedDetectionUid,
      isoFromEpochMs(seeded.mintedAt),
    ]);
  }

  // 2. Assignments, each onto the event it belongs to once the batch commits: a detection
  //    that joined a cluster a later detection of the same batch merged away belongs to
  //    the survivor.
  if (result.assignments.length > 0) {
    const assignments = result.assignments;
    await expectCount(
      client,
      sql.insertAssignments,
      [
        run.id,
        assignments.map((a) => canonicalPublicId(writes.merge.aliases, a.publicId)),
        assignments.map((a) => a.detectionUid),
        assignments.map((a) => a.acqTsIso),
      ],
      assignments.length,
      'event_detections assignment',
    );
  }

  // 3–4. New tombstones, then the existing ones whose chain this merge shortened. Both are
  //      the same column write; the trigger bumps `seq` because `merged_into` is projected.
  const redirects = [
    ...writes.merge.tombstones.map((t) => [t.publicId, t.mergedIntoPublicId] as const),
    ...writes.merge.aliasRewrites.map((r) => [r.publicId, r.to] as const),
  ];
  if (redirects.length > 0) {
    await expectCount(
      client,
      sql.updateTombstones,
      [redirects.map(([from]) => from), redirects.map(([, to]) => to)],
      redirects.length,
      'tombstone',
    );
  }

  // 5. Re-attribution, as a copy (module docblock).
  const moves = writes.merge.detectionReattributions;
  if (moves.length > 0) {
    await client.query(sql.copyReattributedDetections, [
      run.id,
      moves.map((m) => m.fromPublicId),
      moves.map((m) => m.toPublicId),
    ]);
  }

  // 6. The absorbed clusters leave the working set.
  if (writes.merge.tombstones.length > 0) {
    await client.query(sql.deleteAbsorbedClusters, [
      run.id,
      writes.merge.tombstones.map((t) => t.publicId),
    ]);
  }

  // 7. Alert state: the netted delete set, then the netted upsert set (the port's order).
  const alertStates = createPgAlertStateStore(client);
  await alertStates.remove(writes.alertStates.deletes);
  await alertStates.upsert(writes.alertStates.upserts);

  // 8. Reignition links. A link that updates nothing would be a claim silently lost.
  const links = writes.reignitionLinks;
  if (links.length > 0) {
    await expectCount(
      client,
      sql.updateReignitionLinks,
      [
        links.map((l) => l.publicId),
        links.map((l) => l.relatedPublicId),
        links.map((l) => l.relationKind),
      ],
      links.length,
      'reignition link',
    );
  }

  // 9. Aggregates — and the D6 score, in the same statement — on both the registry row and
  //    the working-set row, from one set of arrays.
  if (writes.aggregates.length > 0) {
    const arrays = [run.id, ...aggregateArrays(writes.aggregates, scores, quantumKm)];
    await expectCount(
      client,
      sql.updateEventAggregates,
      arrays,
      writes.aggregates.length,
      'event aggregate',
    );
    await expectCount(
      client,
      sql.updateClusterAggregates,
      arrays,
      writes.aggregates.length,
      'cluster aggregate',
    );
  }

  // 10. The ledger row, last: until it commits, the batch is pending.
  const stats = result.stats;
  await client.query(sql.insertLedgerEntry, [
    run.id,
    batch.source,
    isoFromEpochMs(batch.availableAt),
    stats.detections,
    stats.seeded,
    stats.attached,
    stats.merged,
    stats.unattached,
    stats.alreadyAssigned,
  ]);
}

export function tickTransaction(
  client: PgClusteringClient,
  run: ClusteringRun,
  lastTickedAtMs: EpochMs | null,
): TickTransaction {
  return {
    lastTickedAtMs,

    async loadTickEvents(activeSince: EpochMs): Promise<readonly StoredTickEvent[]> {
      const { rows } = await client.query<Row>(sql.selectTickEvents, [
        run.id,
        isoFromEpochMs(activeSince),
      ]);
      const events: StoredTickEvent[] = [];
      let current: { head: Omit<StoredTickEvent, 'members'>; members: StoredMember[] } | null =
        null;
      for (const row of rows) {
        const publicId = string(field(row, 'public_id'), 'public_id');
        if (current === null || current.head.publicId !== publicId) {
          if (current !== null) events.push({ ...current.head, members: current.members });
          current = { head: decodeTickHead(row, publicId), members: [] };
        }
        current.members.push(decodeMember(row));
      }
      if (current !== null) events.push({ ...current.head, members: current.members });
      return events;
    },

    events: createPgEventStatusStore(client),

    async saveCarries(carries: readonly StoredCarry[]): Promise<void> {
      if (carries.length === 0) return;
      await expectCount(
        client,
        sql.updateCarries,
        [
          carries.map((c) => c.publicId),
          carries.map((c) => c.missEvidence),
          carries.map((c) =>
            c.geoWeightSpent === null ? null : isoFromEpochMs(c.geoWeightSpent.utcDayStartMs),
          ),
          carries.map((c) => c.geoWeightSpent?.weight ?? null),
          carries.map((c) =>
            c.seenDetectionAtMs === null ? null : isoFromEpochMs(c.seenDetectionAtMs),
          ),
          carries.map((c) => (c.blindSinceMs === null ? null : isoFromEpochMs(c.blindSinceMs))),
        ],
        carries.length,
        'lifecycle carry',
      );
    },

    async loadStaticSourceStale(
      query: StaticSourceStaleQuery,
    ): Promise<readonly StaticSourceStaleEvent[]> {
      const { rows } = await client.query<Row>(sql.selectStaticSourceStale, [
        run.id,
        isoFromEpochMs(query.activeSince),
        query.maskVersion,
        query.policyVersion,
        query.limit,
      ]);
      const events: { publicId: string; rows: ScoringDetection[] }[] = [];
      for (const row of rows) {
        const publicId = string(field(row, 'public_id'), 'public_id');
        let current = events.at(-1);
        if (current?.publicId !== publicId) {
          current = { publicId, rows: [] };
          events.push(current);
        }
        current.rows.push(decodeScoringDetection(row));
      }
      return events;
    },

    async applyStaticSourceVerdicts(scores: readonly EventScore[]): Promise<void> {
      if (scores.length === 0) return;
      await expectCount(
        client,
        sql.updateStaticSourceVerdicts,
        [
          scores.map((s) => s.publicId),
          scores.map((s) => s.score),
          scores.map((s) => s.paramsVersion),
          ...verdictArrays(scores),
        ],
        scores.length,
        'static-source verdict',
      );
    },

    async markTicked(atMs: EpochMs): Promise<void> {
      await client.query(sql.updateTickedAt, [run.id, isoFromEpochMs(atMs)]);
    },
  };
}

/**
 * Runs a write that must touch exactly `expected` rows. Every such statement joins by
 * public id; a short count means an id the plan named does not exist (or is a tombstone
 * where a live row was required), and committing the rest of the plan would publish a
 * registry the plan never described.
 */
async function expectCount(
  client: PgClusteringClient,
  text: string,
  values: readonly unknown[],
  expected: number,
  what: string,
): Promise<void> {
  const { rowCount } = await client.query(text, values);
  if (rowCount !== expected) {
    throw new Error(
      `${what} write touched ${String(rowCount)} rows, expected ${String(expected)}; ` +
        'the batch is rolled back and retried next cycle',
    );
  }
}
