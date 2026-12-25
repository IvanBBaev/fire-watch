/**
 * The WAL archive as data (TASKS R5-SRE-11; OPERATIONS §5 "RPO — v1", §6.2 rule 9).
 *
 *   fw-wal/<system id>/base/20261224T033000Z-000000010000000000000005.tar.gz.age
 *   fw-wal/<system id>/wal/000000010000000000000006.gz.age
 *
 * The system identifier is part of the key because WAL names repeat: a database rebuilt with
 * `initdb` starts again at timeline 1, and its segments must never overwrite, or be replayed
 * into, the archive of the cluster it replaced. A base backup's key carries the first segment
 * its replay can need, so a restore selects everything from the listing alone.
 *
 * **Retention is {@link WAL_RETENTION_DAYS}, half of what rule 9 allows.** Unlike the logical
 * dumps, a base backup and a full-page image copy physical pages, and a page keeps an erased
 * row until VACUUM removes it. The base backup vacuums the database first, and one is taken
 * every {@link BASE_BACKUP_INTERVAL_DAYS} days, so the last artifact that can hold the row is
 * written at most a week after the erasure: 7 + 14 days, plus one for non-current versions,
 * is inside the 30-day horizon. With 28 days of retention it would not be.
 *
 * Pure: instants and listings arrive as arguments.
 */

import type { EpochMs } from '../ports/clock.js';
import { backupTimestamp, parseBackupTimestamp } from './backup-keys.js';

export const WAL_PREFIX = 'fw-wal/';
export const WAL_RETENTION_DAYS = 14;
export const BASE_BACKUP_INTERVAL_DAYS = 7;

/** OPERATIONS §1.3 and thresholds-ops C5-a: warn at 15 min, page at 60 min. */
export const WAL_LAG_WARN_SECONDS = 15 * 60;
export const WAL_LAG_CRITICAL_SECONDS = 60 * 60;

const DAY_SECONDS = 86_400;
/** One missed weekly run. The chain still restores: the previous base lives 14 days. */
export const BASE_BACKUP_WARN_SECONDS = 8 * DAY_SECONDS;
/** Four days before the last base backup expires and the archive stops being restorable. */
export const BASE_BACKUP_CRITICAL_SECONDS = 10 * DAY_SECONDS;

const SYSTEM_ID_RE = /^\d{1,20}$/;
const SEGMENT_RE = /^[0-9A-F]{24}$/;
/** What `archive_command` hands over: a segment, a timeline history, or a backup label. */
const WAL_FILE_RE = /^(?:[0-9A-F]{24}(?:\.partial|\.[0-9A-F]{8}\.backup)?|[0-9A-F]{8}\.history)$/;
const WAL_KEY_RE = /^fw-wal\/(\d{1,20})\/wal\/([0-9A-F]{8}[0-9A-Fa-z.]*)\.gz\.age$/;
const BASE_KEY_RE = /^fw-wal\/(\d{1,20})\/base\/(\d{8}T\d{6}Z)-([0-9A-F]{24})\.tar\.gz\.age$/;

export type WalArchiveKey =
  | {
      readonly kind: 'wal';
      readonly systemId: string;
      readonly fileName: string;
      readonly key: string;
    }
  | {
      readonly kind: 'base';
      readonly systemId: string;
      readonly takenAtMs: EpochMs;
      /** The segment being written when the backup was requested; replay starts at or after it. */
      readonly startSegment: string;
      readonly key: string;
    };

export type BaseBackupKey = Extract<WalArchiveKey, { kind: 'base' }>;

export function isSystemId(text: string): boolean {
  return SYSTEM_ID_RE.test(text);
}

export function isWalFileName(name: string): boolean {
  return WAL_FILE_RE.test(name);
}

export function isWalSegmentName(name: string): boolean {
  return SEGMENT_RE.test(name);
}

export function walFileKey(systemId: string, fileName: string): string {
  if (!isSystemId(systemId)) throw new RangeError('not a PostgreSQL system identifier');
  if (!isWalFileName(fileName)) {
    throw new RangeError(`${JSON.stringify(fileName)} is not a WAL file name`);
  }
  return `${WAL_PREFIX}${systemId}/wal/${fileName}.gz.age`;
}

export function baseBackupKey(systemId: string, takenAtMs: EpochMs, startSegment: string): string {
  if (!isSystemId(systemId)) throw new RangeError('not a PostgreSQL system identifier');
  if (!isWalSegmentName(startSegment)) throw new RangeError('not a WAL segment name');
  return `${WAL_PREFIX}${systemId}/base/${backupTimestamp(takenAtMs)}-${startSegment}.tar.gz.age`;
}

/** The strict inverse of the two builders; null for anything that is not ours. */
export function parseWalArchiveKey(key: string): WalArchiveKey | null {
  const wal = WAL_KEY_RE.exec(key);
  if (wal?.[1] !== undefined && wal[2] !== undefined) {
    return isWalFileName(wal[2]) ? { kind: 'wal', systemId: wal[1], fileName: wal[2], key } : null;
  }
  const base = BASE_KEY_RE.exec(key);
  if (base?.[1] === undefined || base[2] === undefined || base[3] === undefined) return null;
  const takenAtMs = parseBackupTimestamp(base[2]);
  if (takenAtMs === null) return null;
  return { kind: 'base', systemId: base[1], takenAtMs, startSegment: base[3], key };
}

export interface RestorePlan {
  readonly base: BaseBackupKey;
  /** Every WAL file replay can ask for, in name order. */
  readonly wal: readonly Extract<WalArchiveKey, { kind: 'wal' }>[];
  /** The last segment before a hole in the archive, or null when it is continuous. */
  readonly gapAfter: string | null;
}

export interface RestoreRequest {
  /** Restore to this instant; null replays everything archived. */
  readonly targetMs: EpochMs | null;
  /** Needed only when the bucket holds more than one cluster's archive. */
  readonly systemId: string | null;
}

/**
 * Picks the newest base backup taken at or before the target and the WAL from its first
 * segment on. Refuses instead of guessing which cluster is meant.
 *
 * A hole in the segments ends the plan there. With a target that is safe: Postgres stops with
 * an error when the WAL runs out before the target. Without one it would promote at the hole
 * and call it "latest", so that request is refused.
 */
export function planWalRestore(keys: readonly string[], request: RestoreRequest): RestorePlan {
  const parsed = keys.map(parseWalArchiveKey).filter((key) => key !== null);
  const clusters = [...new Set(parsed.map((key) => key.systemId))].sort();
  const systemId = request.systemId ?? (clusters.length === 1 ? clusters[0] : undefined);
  if (systemId === undefined) {
    throw new Error(
      clusters.length === 0
        ? 'the archive is empty'
        : `the archive holds ${String(clusters.length)} clusters (${clusters.join(', ')}); name one`,
    );
  }
  const own = parsed.filter((key) => key.systemId === systemId);
  const base = own
    .filter((key) => key.kind === 'base')
    .filter((key) => request.targetMs === null || key.takenAtMs <= request.targetMs)
    .sort((a, b) => b.takenAtMs - a.takenAtMs)[0];
  if (base === undefined) throw new Error('no base backup was taken at or before the target');

  const wal = own
    .filter((key) => key.kind === 'wal')
    // Histories describe timelines and are always small; keep them all.
    .filter((key) => key.fileName.endsWith('.history') || key.fileName >= base.startSegment)
    .sort((a, b) => (a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0));
  const segments = wal.map((key) => key.fileName).filter(isWalSegmentName);
  if (segments[0] !== base.startSegment) {
    throw new Error(`segment ${base.startSegment}, where the base backup starts, is not archived`);
  }
  let gapAfter: string | null = null;
  for (let i = 1; i < segments.length && gapAfter === null; i += 1) {
    const previous = segments[i - 1] ?? '';
    const current = segments[i] ?? '';
    if (!followsSegment(previous, current)) gapAfter = previous;
  }
  if (gapAfter === null) return { base, wal, gapAfter };
  if (request.targetMs === null) {
    throw new Error(`the archive has a gap after ${gapAfter}; name a target time before it`);
  }
  const last = gapAfter;
  return {
    base,
    wal: wal.filter((key) => key.fileName.endsWith('.history') || key.fileName <= last),
    gapAfter,
  };
}

/**
 * Whether no segment is missing between two that were archived one after the other. A repeat
 * is not a hole, and neither is a new timeline: its history file says where it branched.
 */
export function followsSegment(previous: string, current: string): boolean {
  if (previous.slice(0, 8) !== current.slice(0, 8)) return true;
  return segmentOrdinal(current) <= segmentOrdinal(previous) + 1n;
}

/** Position within a timeline, for the default 16 MiB segments (256 per WAL "log"). */
function segmentOrdinal(name: string): bigint {
  return BigInt(`0x${name.slice(8, 16)}`) * 256n + BigInt(`0x${name.slice(16)}`);
}

export type WalLagStatus = 'no_data' | 'ok' | 'warn' | 'critical';

/** How far back a restore would land right now. */
export function walLag(
  recoveryPointMs: EpochMs | null,
  now: EpochMs,
): { readonly seconds: number | null; readonly status: WalLagStatus } {
  if (recoveryPointMs === null) return { seconds: null, status: 'no_data' };
  const seconds = Math.max(0, Math.floor((now - recoveryPointMs) / 1000));
  if (seconds > WAL_LAG_CRITICAL_SECONDS) return { seconds, status: 'critical' };
  return { seconds, status: seconds > WAL_LAG_WARN_SECONDS ? 'warn' : 'ok' };
}
