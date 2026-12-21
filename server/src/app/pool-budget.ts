import { LOCKED_LOOPS } from '../core/ports/loop-lock.js';
import { ConfigError } from './config.js';

// One API and one worker. Include every optional loop even if disabled at boot.
export const API_POOLS = {
  health: 2,
  snapshot: 4,
  stream: 1,
  auth: 4,
  account: 4,
  sesFeedback: 1,
} as const;

export const WORKER_POOLS = {
  startLock: 1,
  loopLocks: LOCKED_LOOPS.length,
  ingest: 1,
  identity: 2,
  outlines: 1,
  reports: 2,
  monitor: 2,
  dispatch: 1,
  purge: 1,
  alertEvaluation: 2,
  alertDigest: 2,
  mirror: 1,
  lightning: 1,
} as const;

// Compose adds 20% headroom above the application and operations minimum.
export const POSTGRES_MAX_CONNECTIONS = 58;
export const OPERATIONS_RESERVE = 12;

function sum(pools: Readonly<Record<string, number>>): number {
  return Object.values(pools).reduce((total, max) => total + max, 0);
}

export const API_CONNECTIONS = sum(API_POOLS);
export const WORKER_CONNECTIONS = sum(WORKER_POOLS);

export function assertPoolBudget(maxConnections: number): void {
  const required = API_CONNECTIONS + WORKER_CONNECTIONS + OPERATIONS_RESERVE;
  if (!Number.isSafeInteger(maxConnections) || maxConnections < required) {
    throw new ConfigError(
      `PostgreSQL max_connections=${maxConnections} cannot cover ${required} connections including the operations reserve`,
    );
  }
}
