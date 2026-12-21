import { assertSourceId, isLifecycleState } from '@fire-watch/contracts';
import { canonicalJson } from '../../core/determinism/canonical-json.js';
import { DISPLAY_TIERS, type DisplayTier } from '../../core/lifecycle/types.js';
import { isoFromEpochMs } from '../../core/ports/clock.js';
import type {
  ClusteringRun,
  EventScore,
  StoredCluster,
  StoredMember,
  StoredTickEvent,
} from '../../core/ports/clustering-store.js';
import type { HullVertex, SurvivorUpdate } from '../../core/registry/merge-plan.js';
import type { ScoringDetection } from '../../core/scoring/features.js';
import { epochMs, field, number, seqFrom, string } from './pg-rows.js';

/**
 * One array per `AGGREGATE_UNNEST` column, `$2` onward. `scores` must name the same
 * events in the same order as `updates` (the port's contract); a misaligned pair would
 * write one event's score onto another, so it is checked rather than trusted.
 */
export function aggregateArrays(
  updates: readonly SurvivorUpdate[],
  scores: readonly EventScore[],
  quantumKm: number,
): readonly unknown[][] {
  if (
    scores.length !== updates.length ||
    scores.some((score, i) => score.publicId !== updates[i]?.publicId)
  ) {
    throw new Error(
      `${String(scores.length)} scores do not align with ${String(updates.length)} ` +
        'aggregates by public id; every rewritten event is scored, in aggregate order',
    );
  }
  return [
    updates.map((u) => u.publicId),
    updates.map((u) => u.startedAtIso),
    updates.map((u) => u.lastDetectionAtIso),
    updates.map((u) => u.detectionCount),
    updates.map((u) => canonicalJson(u.sourceMix)),
    updates.map((u) => Number(u.centroidLatCanonical)),
    updates.map((u) => Number(u.centroidLonCanonical)),
    updates.map((u) => hullWkt(u.hull)),
    updates.map((u) => u.hullDiameterQuanta * quantumKm),
    updates.map((u) => u.needsReview),
    scores.map((s) => s.score),
    scores.map((s) => s.paramsVersion),
    ...verdictArrays(scores),
  ];
}

/**
 * The invalidation and stamp columns of `STATIC_SOURCE_INVALIDATION`, in its source
 * row's order: `score_invalidated`, its reason, verdict, mask version, policy version.
 */
export function verdictArrays(scores: readonly EventScore[]): readonly unknown[][] {
  return [
    scores.map((s) => s.invalidated),
    scores.map((s) => s.invalidatedReason),
    scores.map((s) => s.staticSource?.verdict ?? null),
    scores.map((s) => s.staticSource?.maskVersion ?? null),
    scores.map((s) => s.staticSource?.policyVersion ?? null),
  ];
}

/**
 * The hull as a closed WKT ring, or `null` for a point or a segment — the case the
 * nullable `hull` column exists for (`SurvivorUpdate.hull`). `ST_GeomFromText(NULL)` is
 * NULL, so the statements need no branch.
 */
export function hullWkt(hull: readonly HullVertex[]): string | null {
  const [first] = hull;
  if (first === undefined || hull.length < 3) return null;
  const ring = [...hull, first].map((v) => `${v.lonCanonical} ${v.latCanonical}`);
  return `POLYGON((${ring.join(', ')}))`;
}

export function decodeRun(row: unknown): ClusteringRun {
  const kind = string(field(row, 'kind'), 'kind');
  if (kind !== 'live' && kind !== 'offline') {
    throw new Error(`clustering_runs.kind holds a value outside live/offline: ${kind}`);
  }
  const ticked = field(row, 'lifecycle_ticked_at');
  return {
    id: seqFrom(field(row, 'id'), 'id'),
    kind,
    configVersion: string(field(row, 'config_version'), 'config_version'),
    configDigest: string(field(row, 'config_digest'), 'config_digest'),
    lifecycleTickedAtMs: ticked === null ? null : epochMs(ticked, 'lifecycle_ticked_at'),
  };
}

export function decodeMember(row: unknown): StoredMember {
  return {
    detectionUid: string(field(row, 'detection_uid'), 'detection_uid'),
    source: assertSourceId(string(field(row, 'source'), 'source')),
    acqTsIso: isoFromEpochMs(epochMs(field(row, 'acq_ts'), 'acq_ts')),
    latCanonical: string(field(row, 'lat'), 'lat'),
    lonCanonical: string(field(row, 'lon'), 'lon'),
    scanKm: nullableNumber(field(row, 'scan_km'), 'scan_km'),
    trackKm: nullableNumber(field(row, 'track_km'), 'track_km'),
    frpMw: nullableNumber(field(row, 'frp_mw'), 'frp_mw'),
  };
}

/** Rows of `SELECT_WORKING_SET`, ordered by cluster, folded into clusters. */
export function groupClusters(rows: readonly unknown[]): StoredCluster[] {
  const clusters: StoredCluster[] = [];
  let current: { head: Omit<StoredCluster, 'members'>; members: StoredMember[] } | null = null;
  for (const row of rows) {
    const id = seqFrom(field(row, 'cluster_id'), 'cluster_id');
    if (current === null || current.head.id !== id) {
      if (current !== null) clusters.push({ ...current.head, members: current.members });
      current = {
        head: {
          id,
          publicId: string(field(row, 'public_id'), 'public_id'),
          seedDetectionUid: string(field(row, 'seed_detection_uid'), 'seed_detection_uid'),
          mintedAt: epochMs(field(row, 'minted_at'), 'minted_at'),
          configVersion: string(field(row, 'config_version'), 'config_version'),
          sourceRegistryVersion: string(
            field(row, 'source_registry_version'),
            'source_registry_version',
          ),
        },
        members: [],
      };
    }
    current.members.push(decodeMember(row));
  }
  if (current !== null) clusters.push({ ...current.head, members: current.members });
  return clusters;
}

export function decodeTickHead(row: unknown, publicId: string): Omit<StoredTickEvent, 'members'> {
  const status = string(field(row, 'status'), 'status');
  if (!isLifecycleState(status)) {
    throw new Error(`fire_events.status holds a value outside the lifecycle: ${status}`);
  }
  const tier = string(field(row, 'display_tier'), 'display_tier');
  const displayTier = DISPLAY_TIERS.find(
    (candidate): candidate is DisplayTier => candidate === tier,
  );
  if (displayTier === undefined) {
    throw new Error(`fire_events.display_tier holds a value outside the tiers: ${tier}`);
  }
  const inactive = field(row, 'inactive_since');
  const day = field(row, 'geo_weight_day');
  const seen = field(row, 'lifecycle_seen_detection_at');
  const blind = field(row, 'lifecycle_blind_since');
  return {
    publicId,
    status,
    displayTier,
    inactiveSinceMs: inactive === null ? null : epochMs(inactive, 'inactive_since'),
    missEvidence: number(field(row, 'miss_evidence'), 'miss_evidence'),
    geoWeightSpent:
      day === null
        ? null
        : {
            utcDayStartMs: epochMs(day, 'geo_weight_day'),
            weight: number(field(row, 'geo_weight_spent'), 'geo_weight_spent'),
          },
    blindSinceMs: blind === null ? null : epochMs(blind, 'lifecycle_blind_since'),
    seenDetectionAtMs: seen === null ? null : epochMs(seen, 'lifecycle_seen_detection_at'),
  };
}

export function decodeScoringDetection(row: unknown): ScoringDetection {
  const confidence = string(field(row, 'confidence'), 'confidence');
  if (confidence !== 'low' && confidence !== 'nominal' && confidence !== 'high') {
    throw new Error(`detections.confidence holds a value outside the mapping: ${confidence}`);
  }
  const dayNight = field(row, 'day_night');
  if (dayNight !== null && dayNight !== 'D' && dayNight !== 'N') {
    throw new Error(`detections.day_night holds a value outside D/N: ${JSON.stringify(dayNight)}`);
  }
  return {
    detectionUid: string(field(row, 'detection_uid'), 'detection_uid'),
    source: assertSourceId(string(field(row, 'source'), 'source')),
    acqTsIso: isoFromEpochMs(epochMs(field(row, 'acq_ts'), 'acq_ts')),
    latCanonical: string(field(row, 'lat'), 'lat'),
    lonCanonical: string(field(row, 'lon'), 'lon'),
    confidence,
    dayNight,
    frpMw: nullableNumber(field(row, 'frp_mw'), 'frp_mw'),
    scanKm: nullableNumber(field(row, 'scan_km'), 'scan_km'),
    trackKm: nullableNumber(field(row, 'track_km'), 'track_km'),
    // No land-cover layer is consulted; the §3.6 guard keeps a detection nobody asked about.
    overOrAdjacentToWater: null,
  };
}

export function nullableNumber(value: unknown, name: string): number | null {
  return value === null ? null : number(value, name);
}
