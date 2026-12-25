#!/usr/bin/env node
/**
 * The WAL archive (TASKS R5-SRE-11; OPERATIONS §5, §6.2 rule 9):
 *
 *   node server/dist/app/wal-cli.js ship      # every minute: upload the spooled WAL
 *   node server/dist/app/wal-cli.js base      # weekly: vacuum and take a base backup
 *   node server/dist/app/wal-cli.js restore --data-dir=<new dir> --target-time=<instant>
 *
 * `ship` and `base` run on the host from the compose directory, as `backup-cli.ts` does.
 * `restore` runs where the read credential and the age identity are, never on the VM; it only
 * lays out a data directory, and runbook 02 says how to start a server on it.
 *
 * Paging is Grafana's, from the two textfile gauges (`infra/metrics/rules/wal.yaml`). A run
 * that fails or never happens leaves its gauge behind, which is what those rules read.
 *
 * Exit codes: 0 — done; 1 — failed; 2 — misconfiguration.
 */

import { join } from 'node:path';

import { createProcessRunner } from '../adapters/backup/process-runner.js';
import {
  createFsWalLedger,
  createFsWalSpool,
  createPgBaseBackupProducer,
  createPsqlWalDatabase,
  createWalRestoreWorkspace,
} from '../adapters/backup/wal-tools.js';
import { systemClock } from '../adapters/clock/system-clock.js';
import { runBaseBackup, runWalRestore, runWalShip } from '../core/backup/wal-run.js';
import { canonicalJson } from '../core/determinism/canonical-json.js';
import { isoFromEpochMs } from '../core/ports/clock.js';
import { loadBackupConfig, loadRestoreConfig } from './backup-config.js';
import { createConfiguredBackupStore } from './backup-stores.js';
import { ConfigError } from './config.js';
import { processLog } from './logging.js';
import { loadMetricsTextfileDir } from './metrics-config.js';
import { writeWalTextfile } from './metrics-wiring.js';
import { parseWalArgs, readWalSpoolDir, type WalArgs } from './wal-config.js';

const EXIT_MISCONFIGURED = 2;
const log = processLog();
const runner = createProcessRunner();

async function restore(args: Extract<WalArgs, { command: 'restore' }>): Promise<void> {
  const config = loadRestoreConfig(process.env);
  const summary = await runWalRestore(args, {
    reader: createConfiguredBackupStore(config.store, systemClock, () => undefined),
    workspace: createWalRestoreWorkspace(runner, {
      dataDir: args.dataDir,
      workDir: config.workDir,
      ageIdentityFile: config.ageIdentityFile,
    }),
  });
  log.line(
    canonicalJson({
      wal_restore: {
        base: summary.baseKey,
        wal_files: summary.walFiles,
        gap_after: summary.gapAfter,
        target_time: summary.targetTime,
        data_dir: args.dataDir,
      },
    }),
  );
}

async function archive(command: 'ship' | 'base'): Promise<void> {
  const config = loadBackupConfig(process.env);
  const textfileDir = loadMetricsTextfileDir(process.env);
  const stagingDir = join(config.stagingDir, 'wal');
  const connection = {
    execPrefix: config.pg.execPrefix,
    user: config.pg.user,
    database: config.database,
  };
  const database = createPsqlWalDatabase(runner, connection);
  const writer = createConfiguredBackupStore(config.store, systemClock, (key) => {
    log.note({ swept: key });
  });
  const { ageRecipient } = config;
  const ledger = createFsWalLedger(join(config.stagingDir, 'wal-archive.json'));

  if (command === 'base') {
    const summary = await runBaseBackup({
      database,
      producer: createPgBaseBackupProducer(runner, { connection, stagingDir, ageRecipient }),
      writer,
      ledger,
      clock: systemClock,
    });
    log.line(canonicalJson({ wal_base_backup: { key: summary.key, bytes: summary.bytes } }));
    if (textfileDir !== null) await writeWalTextfile(textfileDir, 'base_backup', summary.takenAtMs);
    return;
  }

  const summary = await runWalShip({
    database,
    spool: createFsWalSpool(runner, {
      spoolDir: readWalSpoolDir(process.env),
      stagingDir,
      ageRecipient,
    }),
    writer,
    ledger,
    clock: systemClock,
  });
  // A quiet minute prints nothing: 1,440 identical lines a day would bury the others.
  if (summary.shipped > 0 || summary.status !== 'ok' || summary.gapBefore !== null) {
    log.line(
      canonicalJson({
        wal_ship: {
          shipped: summary.shipped,
          recovery_point:
            summary.recoveryPointMs === null ? null : isoFromEpochMs(summary.recoveryPointMs),
          lag_seconds: summary.lagSeconds,
          status: summary.status,
          gap_before: summary.gapBefore,
        },
      }),
    );
  }
  if (textfileDir !== null && summary.recoveryPointMs !== null) {
    await writeWalTextfile(textfileDir, 'recovery_point', summary.recoveryPointMs);
  }
}

async function main(): Promise<number> {
  const args = parseWalArgs(process.argv.slice(2));
  if (args.command === 'restore') await restore(args);
  else await archive(args.command);
  return 0;
}

process.exitCode = await main().catch((error: unknown) => {
  log.fatal(error);
  return error instanceof ConfigError ? EXIT_MISCONFIGURED : 1;
});
