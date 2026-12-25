/**
 * Stable PostgreSQL advisory lock identities. Allocate a new class per purpose,
 * independent of migration numbering. Never recycle or renumber a class: two
 * application versions may rely on mutual exclusion during a deployment.
 */
export const LOCK_CLASSES = {
  authLink: 7007,
  channelOptIn: 7012,
  worker: 7020,
  staffBootstrap: 7030,
  webhook: 7035,
  metaAlertState: 7036,
  migrations: 7040,
} as const;

// PostgreSQL keeps single-bigint keys separate from pairs of int4 keys.
export const LIVE_RUN_LOCK_KEY = 7_331_002;
