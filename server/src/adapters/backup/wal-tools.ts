/**
 * The file and process side of the WAL archive (TASKS R5-SRE-11): the spool Postgres writes
 * into, `pg_basebackup`, and the data directory a restore lays out.
 *
 * `age` and `tar` run on the host; the Postgres tools run in the database container through
 * the connection's prefix, as for the nightly dump (`pg-backup-tools.ts`).
 */

import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
  appendFile,
} from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { createGunzip } from 'node:zlib';

import type { StagedArtifact } from '../../core/backup/ports.js';
import { isSystemId, isWalFileName, isWalSegmentName } from '../../core/backup/wal-archive.js';
import type {
  BaseBackupProducer,
  SpooledWalFile,
  WalDatabase,
  WalLedger,
  WalRestoreWorkspace,
  WalSpool,
} from '../../core/backup/wal-run.js';
import { canonicalJson } from '../../core/determinism/canonical-json.js';
import { isoFromEpochMs } from '../../core/ports/clock.js';
import { pgCommand, type PgConnection } from './pg-backup-tools.js';
import type { ProcessRunner } from './process-runner.js';

const GZ = '.gz';
const BASE_STAGING_FILE = 'base-backup.tar.gz.age';

/** Tablespaces are not used, so one tar on stdout is the whole cluster. */
export const PG_BASEBACKUP_ARGS = [
  '-D',
  '-',
  '--format=tar',
  // The archive supplies the WAL; the server waits until the last segment it needs is there.
  '--wal-method=none',
  '--checkpoint=fast',
  '--compress=client-gzip:6',
  '--max-rate=32M',
  '--no-password',
] as const;

export interface AgeOptions {
  readonly ageCommand?: string;
}

export function createFsWalSpool(
  runner: ProcessRunner,
  options: AgeOptions & {
    /** The host side of the directory `archive_command` writes to. */
    readonly spoolDir: string;
    readonly stagingDir: string;
    readonly ageRecipient: string;
  },
): WalSpool {
  const checked = (fileName: string): string => {
    if (!isWalFileName(fileName)) throw new RangeError('not a WAL file name');
    return fileName;
  };
  const stagedPath = (fileName: string): string =>
    join(options.stagingDir, `${checked(fileName)}.gz.age`);

  return {
    async list(): Promise<readonly SpooledWalFile[]> {
      const files: SpooledWalFile[] = [];
      for (const name of (await readdir(options.spoolDir)).sort()) {
        // A `.tmp` is a copy still being written.
        const fileName = name.endsWith(GZ) ? name.slice(0, -GZ.length) : '';
        if (!isWalFileName(fileName)) continue;
        const { mtimeMs } = await stat(join(options.spoolDir, name));
        files.push({ fileName, writtenAtMs: Math.floor(mtimeMs) });
      }
      return files;
    },

    async encrypt(fileName): Promise<StagedArtifact> {
      await mkdir(options.stagingDir, { recursive: true, mode: 0o700 });
      const path = stagedPath(fileName);
      // Left by a run that died between encrypting and uploading.
      await rm(path, { force: true });
      const { bytes, sha256 } = await runner.pipeline(
        [
          {
            command: options.ageCommand ?? 'age',
            args: ['-r', options.ageRecipient],
            label: 'age',
          },
        ],
        { inputFile: join(options.spoolDir, `${checked(fileName)}${GZ}`), outputFile: path },
      );
      return { path, bytes, sha256 };
    },

    async segmentSystemId(fileName) {
      const path = join(options.spoolDir, `${checked(fileName)}${GZ}`);
      return walHeaderSystemId(await readGzipHead(path, LONG_HEADER_BYTES));
    },

    async discard(fileName) {
      await rm(join(options.spoolDir, `${checked(fileName)}${GZ}`), { force: true });
      await rm(stagedPath(fileName), { force: true });
    },
  };
}

/**
 * The ledger as two small JSON files, one per writer (see {@link WalLedger}): `filePath` for
 * `ship`, and `<filePath>.base` for `base`. Each is replaced whole, never edited.
 */
export function createFsWalLedger(filePath: string): WalLedger {
  const basePath = `${filePath}.base`;

  /** A missing or damaged file reads as empty; the next upload rebuilds it. */
  async function load(path: string): Promise<Record<string, unknown>> {
    try {
      const parsed: unknown = JSON.parse(await readFile(path, 'utf8'));
      return typeof parsed === 'object' && parsed !== null ? { ...parsed } : {};
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) {
        return {};
      }
      throw error;
    }
  }
  async function save(path: string, body: Record<string, string | number | null>): Promise<void> {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(`${path}.tmp`, `${canonicalJson(body)}\n`, { mode: 0o600 });
    await rename(`${path}.tmp`, path);
  }
  const segment = (value: unknown): value is string =>
    typeof value === 'string' && isWalSegmentName(value);

  return {
    async lastSystemId() {
      const id = (await load(filePath))['system_id'];
      return typeof id === 'string' && isSystemId(id) ? id : null;
    },
    async read(systemId) {
      const row = await load(filePath);
      const { recovery_point_ms: point, last_segment: last, last_written_ms: written } = row;
      const gap = row['gap_before'] ?? null;
      // Another cluster's recovery point says nothing about this one.
      if (row['system_id'] !== systemId || !segment(last)) return null;
      if (typeof point !== 'number' || typeof written !== 'number') return null;
      if (gap !== null && !segment(gap)) return null;
      return { recoveryPointMs: point, lastSegment: last, lastWrittenMs: written, gapBefore: gap };
    },
    write: (systemId, state) =>
      save(filePath, {
        system_id: systemId,
        recovery_point_ms: state.recoveryPointMs,
        last_segment: state.lastSegment,
        last_written_ms: state.lastWrittenMs,
        gap_before: state.gapBefore,
      }),
    async readBase(systemId) {
      const row = await load(basePath);
      const { start_segment: start, taken_at_ms: taken } = row;
      if (row['system_id'] !== systemId || !segment(start) || typeof taken !== 'number')
        return null;
      return { startSegment: start, takenAtMs: taken };
    },
    writeBase: (systemId, base) =>
      save(basePath, {
        system_id: systemId,
        start_segment: base.startSegment,
        taken_at_ms: base.takenAtMs,
      }),
  };
}

const LONG_HEADER_BYTES = 32;
const XLP_LONG_HEADER = 0x0002;

/**
 * The system identifier in a WAL segment's first page (`XLogLongPageHeaderData`): flags at
 * byte 2, the identifier at byte 24, little-endian on both architectures we run. Null when
 * the page does not start with a long header.
 */
export function walHeaderSystemId(page: Buffer): string | null {
  if (page.length < LONG_HEADER_BYTES || (page.readUInt16LE(2) & XLP_LONG_HEADER) === 0)
    return null;
  const id = page.readBigUInt64LE(24);
  return id === 0n ? null : id.toString();
}

async function readGzipHead(path: string, bytes: number): Promise<Buffer> {
  const source = createReadStream(path);
  const plain = createGunzip();
  source.on('error', (error) => plain.destroy(error));
  let head = Buffer.alloc(0);
  try {
    for await (const chunk of source.pipe(plain)) {
      head = Buffer.concat([head, chunk as Buffer]);
      if (head.length >= bytes) break;
    }
  } finally {
    source.destroy();
  }
  return head.subarray(0, bytes);
}

/** `\gexec` runs each generated statement by itself: VACUUM cannot run in a transaction. */
export const VACUUM_PERSONAL_SQL = `SELECT format('VACUUM public.%I', c.relname)
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
JOIN pg_class r ON r.oid = coalesce(pg_partition_root(c.oid)::oid, c.oid)
LEFT JOIN public.table_backup_class b ON b.table_name = r.relname
WHERE c.relkind = 'r'
  AND coalesce(b.class, 'personal') = 'personal'
  AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e')
ORDER BY c.relname
\\gexec
`;

export function createPsqlWalDatabase(
  runner: ProcessRunner,
  connection: PgConnection,
): WalDatabase {
  const psql = async (sql: string): Promise<string> => {
    const args = ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'];
    const target = ['-U', connection.user, '-d', connection.database];
    const { stdout } = await runner.run(pgCommand(connection, 'psql', [...args, ...target]), sql);
    return stdout.trim();
  };
  return {
    async systemId() {
      const id = await psql('SELECT system_identifier FROM pg_control_system();');
      if (!isSystemId(id)) throw new Error('psql did not answer with a system identifier');
      return id;
    },
    async currentSegment() {
      const name = await psql('SELECT pg_walfile_name(pg_current_wal_lsn());');
      if (!isWalSegmentName(name)) throw new Error('psql did not answer with a WAL segment name');
      return name;
    },
    async vacuum() {
      await psql(VACUUM_PERSONAL_SQL);
    },
  };
}

export function createPgBaseBackupProducer(
  runner: ProcessRunner,
  options: AgeOptions & {
    readonly connection: PgConnection;
    readonly stagingDir: string;
    readonly ageRecipient: string;
  },
): BaseBackupProducer {
  return {
    async produce() {
      await mkdir(options.stagingDir, { recursive: true, mode: 0o700 });
      const path = join(options.stagingDir, BASE_STAGING_FILE);
      await rm(path, { force: true });
      const { bytes, sha256 } = await runner.pipeline(
        [
          pgCommand(options.connection, 'pg_basebackup', [
            '-U',
            options.connection.user,
            ...PG_BASEBACKUP_ARGS,
          ]),
          {
            command: options.ageCommand ?? 'age',
            args: ['-r', options.ageRecipient],
            label: 'age',
          },
        ],
        { outputFile: path },
      );
      return { path, bytes, sha256 };
    },
    async discard(artifact) {
      await rm(artifact.path, { force: true });
    },
  };
}

/** Where the server that opens the restored directory finds the decrypted WAL. */
export const RESTORED_WAL_DIR = 'fw-restored-wal';

/**
 * A new data directory. The WAL lives inside it, so moving the one directory to its server
 * moves everything recovery needs, whatever path it is mounted at: Postgres runs
 * `restore_command` with the data directory as its working directory.
 */
export function createWalRestoreWorkspace(
  runner: ProcessRunner,
  options: AgeOptions & {
    readonly dataDir: string;
    readonly workDir: string;
    readonly ageIdentityFile: string;
  },
): WalRestoreWorkspace {
  const age = {
    command: options.ageCommand ?? 'age',
    args: ['-d', '-i', options.ageIdentityFile],
    label: 'age',
  };
  const walDir = join(options.dataDir, RESTORED_WAL_DIR);
  return {
    async prepare() {
      await mkdir(options.workDir, { recursive: true, mode: 0o700 });
      await mkdir(options.dataDir, { recursive: true, mode: 0o700 });
      if ((await readdir(options.dataDir)).length > 0) {
        throw new Error('the data directory is not empty; a restore never lands on data');
      }
    },
    downloadPath(name) {
      if (basename(name) !== name || name.startsWith('.')) {
        throw new RangeError('not a plain file name');
      }
      return join(options.workDir, name);
    },
    async unpackBase(encryptedPath) {
      await runner.pipeline(
        [age, { command: 'tar', args: ['-xzf', '-', '-C', options.dataDir], label: 'tar' }],
        { inputFile: encryptedPath },
      );
      await mkdir(walDir, { mode: 0o700 });
    },
    async unpackWal(encryptedPath, fileName) {
      if (!isWalFileName(fileName)) throw new RangeError('not a WAL file name');
      await runner.pipeline([age], {
        inputFile: encryptedPath,
        outputFile: join(walDir, `${fileName}${GZ}`),
      });
    },
    async discard(path) {
      await rm(path, { force: true });
    },
    async configureRecovery(targetMs) {
      const lines = [
        '',
        '# Written by wal-cli restore.',
        `restore_command = 'gunzip -c ${RESTORED_WAL_DIR}/%f.gz > %p'`,
        "recovery_target_timeline = 'latest'",
        "recovery_target_action = 'promote'",
        // Postgres reads this before it loads time zone abbreviations, so `Z` is refused.
        ...(targetMs === null
          ? []
          : [`recovery_target_time = '${isoFromEpochMs(targetMs).replace(/Z$/, '+00')}'`]),
        '',
      ];
      await appendFile(join(options.dataDir, 'postgresql.auto.conf'), lines.join('\n'));
      await writeFile(join(options.dataDir, 'recovery.signal'), '', { mode: 0o600 });
    },
  };
}
