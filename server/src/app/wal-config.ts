/**
 * Configuration and arguments for the WAL archive CLI (TASKS R5-SRE-11). Shipping and base
 * backups use the nightly backup's configuration; a restore uses the restore's, with its
 * separate read credential (`backup-config.ts`). Two additions:
 *
 *   * FIRE_WATCH_WAL_SPOOL — the host directory mounted into the database container as
 *     `/wal-spool`; default `/var/lib/fire-watch/wal-spool`.
 *   * `restore --data-dir=<new absolute dir> [--target-time=<ISO instant>] [--system-id=<n>]`.
 */

import { isAbsolute } from 'node:path';

import { isSystemId } from '../core/backup/wal-archive.js';
import type { Environment } from './config.js';
import { ConfigError } from './config.js';

export const DEFAULT_WAL_SPOOL = '/var/lib/fire-watch/wal-spool';

export type WalArgs =
  | { readonly command: 'ship' | 'base' }
  | {
      readonly command: 'restore';
      readonly dataDir: string;
      readonly targetMs: number | null;
      readonly systemId: string | null;
    };

const USAGE =
  'usage: ship | base | restore --data-dir=<new dir> [--target-time=<ISO instant>] [--system-id=<n>]';
/** An offset is required: a local time read as UTC restores to the wrong hour. */
const INSTANT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export function parseWalArgs(argv: readonly string[]): WalArgs {
  const [command, ...rest] = argv;
  if (command === 'ship' || command === 'base') {
    if (rest.length > 0) throw new ConfigError(`${command} takes no arguments; ${USAGE}`);
    return { command };
  }
  if (command !== 'restore') throw new ConfigError(USAGE);

  let dataDir = '';
  let targetMs: number | null = null;
  let systemId: string | null = null;
  for (const arg of rest) {
    if (arg.startsWith('--data-dir=')) dataDir = arg.slice('--data-dir='.length);
    else if (arg.startsWith('--target-time=')) {
      const text = arg.slice('--target-time='.length);
      targetMs = INSTANT_RE.test(text) ? Date.parse(text) : Number.NaN;
      if (Number.isNaN(targetMs)) {
        throw new ConfigError('--target-time must be an ISO instant with Z or an offset');
      }
    } else if (arg.startsWith('--system-id=')) {
      systemId = arg.slice('--system-id='.length);
      if (!isSystemId(systemId)) throw new ConfigError('--system-id must be a number');
    } else throw new ConfigError(`unknown argument ${JSON.stringify(arg)}; ${USAGE}`);
  }
  if (!isAbsolute(dataDir)) throw new ConfigError('--data-dir must be an absolute path');
  return { command, dataDir, targetMs, systemId };
}

export function readWalSpoolDir(env: Environment): string {
  const dir = env['FIRE_WATCH_WAL_SPOOL']?.trim() ?? '';
  if (dir === '') return DEFAULT_WAL_SPOOL;
  if (!isAbsolute(dir)) throw new ConfigError('FIRE_WATCH_WAL_SPOOL must be an absolute path');
  return dir;
}
