import { FIRMS_BASE_URL } from '../adapters/firms/firms-http-client.js';
import {
  EUMETSAT_API_BASE_URL,
  type EumetsatCredentials,
} from '../adapters/lightning/eumetsat-datastore-client.js';
import { type Environment, ConfigError, readGroup, readHttpBaseUrl } from './config-values.js';

export type FirmsMode = 'area' | 'keyless';

export interface LightningConfig {
  readonly credentials: EumetsatCredentials;
  readonly baseUrl: string;
}

export const EUMETSAT_CONSUMER_KEY_ENV = 'EUMETSAT_CONSUMER_KEY';
export const EUMETSAT_CONSUMER_SECRET_ENV = 'EUMETSAT_CONSUMER_SECRET';
const EUMETSAT_VARIABLES = [EUMETSAT_CONSUMER_KEY_ENV, EUMETSAT_CONSUMER_SECRET_ENV] as const;

/**
 * 10 minutes — the low end of the DATA-SOURCES §A1 cadence. Three live VIIRS sources at
 * that rate is 18 requests an hour against a quota of 5,000 per 10 minutes, so the cost
 * of polling often is latency on our side, not quota.
 */
export const DEFAULT_POLL_INTERVAL_MS = 600_000;

/** Below this the overlap window stops being the point and the quota starts being one. */
const MIN_POLL_INTERVAL_MS = 60_000;

/** Above this a source could go stale for longer than any freshness budget in §1.2. */
const MAX_POLL_INTERVAL_MS = 3_600_000;

export function readLightning(env: Environment): LightningConfig | null {
  const group = readGroup(env, EUMETSAT_VARIABLES);
  if (group === null) return null;
  if ((env['FIRE_WATCH_STATE_DIR']?.trim() ?? '') === '') {
    throw new ConfigError(
      `${EUMETSAT_CONSUMER_KEY_ENV} is set but FIRE_WATCH_STATE_DIR is not; ` +
        'the lightning job keeps its six hours of products there.',
    );
  }
  return {
    credentials: {
      consumerKey: group[EUMETSAT_CONSUMER_KEY_ENV],
      consumerSecret: group[EUMETSAT_CONSUMER_SECRET_ENV],
    },
    baseUrl: readHttpBaseUrl(
      env['FIRE_WATCH_EUMETSAT_BASE_URL']?.trim(),
      'FIRE_WATCH_EUMETSAT_BASE_URL',
      EUMETSAT_API_BASE_URL,
    ),
  };
}

/**
 * Bounded on both sides. A typo that turns the cadence into 6 seconds burns the quota
 * for every key on the account; one that turns it into 6 hours makes the map quietly
 * wrong, which is worse than making it visibly absent.
 */
export function readPollInterval(raw: string | undefined): number {
  if (raw === undefined || raw === '') return DEFAULT_POLL_INTERVAL_MS;
  const ms = Number(raw);
  if (!Number.isInteger(ms) || ms < MIN_POLL_INTERVAL_MS || ms > MAX_POLL_INTERVAL_MS) {
    throw new ConfigError(
      `FIRE_WATCH_POLL_INTERVAL_MS must be an integer between ${String(MIN_POLL_INTERVAL_MS)} ` +
        `and ${String(MAX_POLL_INTERVAL_MS)} ms, got ${JSON.stringify(raw)}`,
    );
  }
  return ms;
}

/**
 * An absolute http(s) origin, because the key is appended to it as a path segment: a
 * relative or malformed value would put the MAP_KEY somewhere nobody audited.
 * Exported for the backfill CLI, which reads the same variable with the same rules.
 */
export function readBaseUrl(raw: string | undefined): string {
  return readHttpBaseUrl(raw, 'FIRMS_BASE_URL', FIRMS_BASE_URL);
}

/**
 * `area` or `keyless`, case-insensitively. Unset (or blank) defers to the key: a
 * `FIRMS_MAP_KEY` that is *present* — even blank, which `required` then reports — means
 * the operator meant the Area API, so a mistyped key never silently degrades to keyless.
 */
export function readFirmsMode(raw: string | undefined, mapKey: string | undefined): FirmsMode {
  const mode = raw?.trim().toLowerCase();
  if (mode === undefined || mode === '') return mapKey === undefined ? 'keyless' : 'area';
  if (mode === 'area' || mode === 'keyless') return mode;
  throw new ConfigError(
    `FIRE_WATCH_FIRMS_MODE must be area or keyless, got ${JSON.stringify(raw)}`,
  );
}

/**
 * Keyless FIRMS is a development and staging mode (founder ruling 2026-10-30, F9;
 * docs/decisions/founder-2026-10-30/data-policy.md). It cannot run the data-availability
 * check (DATA-SOURCES §A1.2, pitfall 10), cannot backfill and carries no latency
 * guarantee, so a box that declares itself production via `FIRE_WATCH_ENVIRONMENT` —
 * the same variable the metrics agent labels series with — refuses to start on it rather
 * than ingest quietly through it. Unset or any other value leaves the mode alone, so a
 * developer machine without a key keeps ingesting real data.
 */
export function refuseKeylessInProduction(mode: FirmsMode, environment: string | undefined): void {
  if (mode !== 'keyless') return;
  if (environment?.trim().toLowerCase() !== 'production') return;
  throw new ConfigError(
    'FIRMS keyless mode is not allowed when FIRE_WATCH_ENVIRONMENT=production: ' +
      'set FIRMS_MAP_KEY (area mode) on a production box.',
  );
}
