/**
 * The three WAL archive jobs (TASKS R5-SRE-11), over ports:
 *
 *   * {@link runWalShip} — every minute: encrypt and upload what Postgres left in the spool,
 *     oldest first, deleting each file only after its upload landed;
 *   * {@link runBaseBackup} — weekly: vacuum, `pg_basebackup`, encrypt, upload;
 *   * {@link runWalRestore} — by hand: lay out a data directory that recovers to an instant.
 *
 * `archive_command` only copies into the spool. It cannot encrypt or upload: the database
 * container has no `age`, no credential and no route out, and it should stay that way.
 */

import type { Clock, EpochMs } from '../ports/clock.js';
import { isoFromEpochMs } from '../ports/clock.js';
import type { BackupObjectReader, BackupObjectWriter, StagedArtifact } from './ports.js';
import {
  baseBackupKey,
  followsSegment,
  isWalSegmentName,
  planWalRestore,
  WAL_PREFIX,
  walFileKey,
  walLag,
  type RestoreRequest,
  type WalLagStatus,
} from './wal-archive.js';

export interface SpooledWalFile {
  /** The WAL file's own name, without the spool's `.gz`. */
  readonly fileName: string;
  /** When Postgres last wrote the segment; what it holds was committed by then. */
  readonly writtenAtMs: EpochMs;
}

export interface WalSpool {
  /** Complete files only, in name order. */
  list(): Promise<readonly SpooledWalFile[]>;
  encrypt(fileName: string): Promise<StagedArtifact>;
  /** The cluster a spooled segment says it belongs to; null when it does not say. */
  segmentSystemId(fileName: string): Promise<string | null>;
  /** Deletes the spooled file and its encrypted copy. */
  discard(fileName: string): Promise<void>;
}

export interface WalShipState {
  /** The newest instant a restore can reach. It stands still while there is a hole. */
  readonly recoveryPointMs: EpochMs;
  readonly lastSegment: string;
  readonly lastWrittenMs: EpochMs;
  /** The first segment after a hole no base backup is past yet, or null. */
  readonly gapBefore: string | null;
}

export interface WalBaseRecord {
  readonly startSegment: string;
  readonly takenAtMs: EpochMs;
}

/**
 * What was shipped, kept on the host. The two jobs run at the same time, so each record has
 * one writer: `ship` the state, `base` the base. Both answer null for another cluster.
 */
export interface WalLedger {
  /** The cluster `ship` last worked for. */
  lastSystemId(): Promise<string | null>;
  read(systemId: string): Promise<WalShipState | null>;
  write(systemId: string, state: WalShipState): Promise<void>;
  readBase(systemId: string): Promise<WalBaseRecord | null>;
  writeBase(systemId: string, base: WalBaseRecord): Promise<void>;
}

export interface WalDatabase {
  systemId(): Promise<string>;
  currentSegment(): Promise<string>;
  /** Removes dead row versions from the personal tables, so a physical copy holds no erased row. */
  vacuum(): Promise<void>;
}

export interface BaseBackupProducer {
  /** `pg_basebackup | age` into staging. */
  produce(): Promise<StagedArtifact>;
  discard(artifact: StagedArtifact): Promise<void>;
}

export interface WalShipSummary {
  readonly shipped: number;
  readonly recoveryPointMs: EpochMs | null;
  readonly lagSeconds: number | null;
  readonly status: WalLagStatus;
  /** See {@link WalShipState.gapBefore}. */
  readonly gapBefore: string | null;
}

/**
 * The state after one more segment. Later segments are uploaded across a hole all the same,
 * because the next base backup needs them, but they do not move the recovery point: replay
 * stops at the hole. Archiving that was off for a while leaves exactly this.
 */
function afterSegment(state: WalShipState | null, file: SpooledWalFile): WalShipState {
  const { fileName: lastSegment, writtenAtMs: lastWrittenMs } = file;
  if (state === null) {
    return { recoveryPointMs: lastWrittenMs, lastSegment, lastWrittenMs, gapBefore: null };
  }
  const gapBefore = followsSegment(state.lastSegment, lastSegment) ? state.gapBefore : lastSegment;
  const recoveryPointMs =
    gapBefore === null ? Math.max(state.recoveryPointMs, lastWrittenMs) : state.recoveryPointMs;
  return { recoveryPointMs, lastSegment, lastWrittenMs, gapBefore };
}

/** Closes the hole once a base backup starts after it and the WAL reaches past that backup. */
function pastGap(state: WalShipState | null, base: WalBaseRecord | null): WalShipState | null {
  if (state === null || state.gapBefore === null || base === null) return state;
  if (base.startSegment < state.gapBefore || state.lastWrittenMs < base.takenAtMs) return state;
  return { ...state, gapBefore: null, recoveryPointMs: state.lastWrittenMs };
}

/**
 * The cluster's id from the segments themselves, for a database that does not answer: a
 * Postgres that will not start is when the spooled WAL matters most. Every segment must name
 * the cluster last shipped for, or the files could land in another cluster's archive.
 */
async function offlineSystemId(
  spool: WalSpool,
  ledger: WalLedger,
  files: readonly SpooledWalFile[],
): Promise<string | null> {
  const known = await ledger.lastSystemId();
  if (known === null) return null;
  for (const { fileName } of files) {
    if (isWalSegmentName(fileName) && (await spool.segmentSystemId(fileName)) !== known)
      return null;
  }
  return known;
}

export async function runWalShip(deps: {
  readonly database: Pick<WalDatabase, 'systemId'>;
  readonly spool: WalSpool;
  readonly writer: BackupObjectWriter;
  readonly ledger: WalLedger;
  readonly clock: Clock;
}): Promise<WalShipSummary> {
  const files = await deps.spool.list();
  let systemId: string;
  try {
    systemId = await deps.database.systemId();
  } catch (error) {
    const known = await offlineSystemId(deps.spool, deps.ledger, files);
    if (known === null) throw error;
    systemId = known;
  }
  let state = await deps.ledger.read(systemId);
  let shipped = 0;
  // In order and stopping at the first failure: a later segment without this one is a gap,
  // and moving the recovery point past a gap would report a restore that cannot happen.
  for (const file of files) {
    const artifact = await deps.spool.encrypt(file.fileName);
    await deps.writer.upload(walFileKey(systemId, file.fileName), artifact, {
      sha256: artifact.sha256,
      'written-at': isoFromEpochMs(file.writtenAtMs),
    });
    if (isWalSegmentName(file.fileName)) {
      state = afterSegment(state, file);
      await deps.ledger.write(systemId, state);
    }
    await deps.spool.discard(file.fileName);
    shipped += 1;
  }
  const settled = pastGap(state, await deps.ledger.readBase(systemId));
  if (settled !== null && settled !== state) await deps.ledger.write(systemId, settled);
  const recoveryPointMs = settled?.recoveryPointMs ?? null;
  const lag = walLag(recoveryPointMs, deps.clock.now());
  // An empty spool is not success by itself: a failing archive_command also leaves it empty.
  // That is why the lag is measured from the recovery point and not from this run.
  return {
    shipped,
    recoveryPointMs,
    lagSeconds: lag.seconds,
    status: lag.status,
    gapBefore: settled?.gapBefore ?? null,
  };
}

export interface BaseBackupSummary {
  readonly key: string;
  readonly bytes: number;
  readonly takenAtMs: EpochMs;
}

export async function runBaseBackup(deps: {
  readonly database: WalDatabase;
  readonly producer: BaseBackupProducer;
  readonly writer: BackupObjectWriter;
  readonly ledger: Pick<WalLedger, 'writeBase'>;
  readonly clock: Clock;
}): Promise<BaseBackupSummary> {
  const systemId = await deps.database.systemId();
  await deps.database.vacuum();
  const startSegment = await deps.database.currentSegment();
  const artifact = await deps.producer.produce();
  try {
    // Stamped at the end: a base backup can only recover to an instant after it finished.
    const takenAtMs = deps.clock.now();
    const key = baseBackupKey(systemId, takenAtMs, startSegment);
    await deps.writer.upload(key, artifact, { sha256: artifact.sha256 });
    await deps.ledger.writeBase(systemId, { startSegment, takenAtMs });
    return { key, bytes: artifact.bytes, takenAtMs };
  } finally {
    await deps.producer.discard(artifact);
  }
}

export interface WalRestoreWorkspace {
  /** Refuses a data directory that exists and is not empty. */
  prepare(): Promise<void>;
  downloadPath(name: string): string;
  unpackBase(encryptedPath: string): Promise<void>;
  /** Decrypts one WAL file into the directory `restore_command` reads. */
  unpackWal(encryptedPath: string, fileName: string): Promise<void>;
  discard(path: string): Promise<void>;
  /** Writes `recovery.signal` and the recovery settings. */
  configureRecovery(targetMs: EpochMs | null): Promise<void>;
}

export interface WalRestoreSummary {
  readonly baseKey: string;
  readonly walFiles: number;
  /** The last segment before a hole in the archive, or null when it is continuous. */
  readonly gapAfter: string | null;
  readonly targetTime: string | null;
}

export async function runWalRestore(
  request: RestoreRequest,
  deps: { readonly reader: BackupObjectReader; readonly workspace: WalRestoreWorkspace },
): Promise<WalRestoreSummary> {
  const listed = await deps.reader.list(WAL_PREFIX);
  const plan = planWalRestore(
    listed.map((object) => object.key),
    request,
  );
  await deps.workspace.prepare();

  const fetchInto = async (
    key: string,
    name: string,
    unpack: (path: string) => Promise<void>,
  ): Promise<void> => {
    const path = deps.workspace.downloadPath(name);
    try {
      const fetched = await deps.reader.download(key, path);
      if (fetched === null) throw new Error(`${key} disappeared between listing and download`);
      if (fetched.recordedSha256 === null || fetched.recordedSha256 !== fetched.sha256) {
        throw new Error(`${key} does not match the sha256 recorded at upload`);
      }
      await unpack(path);
    } finally {
      await deps.workspace.discard(path);
    }
  };

  await fetchInto(plan.base.key, 'base.tar.gz.age', (path) => deps.workspace.unpackBase(path));
  for (const file of plan.wal) {
    await fetchInto(file.key, `${file.fileName}.gz.age`, (path) =>
      deps.workspace.unpackWal(path, file.fileName),
    );
  }
  await deps.workspace.configureRecovery(request.targetMs);
  return {
    baseKey: plan.base.key,
    walFiles: plan.wal.length,
    gapAfter: plan.gapAfter,
    targetTime: request.targetMs === null ? null : isoFromEpochMs(request.targetMs),
  };
}
