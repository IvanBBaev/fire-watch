import {
  CLIENT_POLL_INTERVAL_MAX_MS,
  CLIENT_POLL_INTERVAL_MIN_MS,
  LAUNCH_TOOLS,
  type ClientImageryBlock,
  type LaunchTool,
  isImageryApiKey,
  isImageryTileUrlTemplate,
  isLaunchTool,
} from '@fire-watch/contracts';
import { isAbsolute } from 'node:path';
import { trustedPeers } from '../adapters/http/client-key.js';
import { assertPingBaseUrl } from '../adapters/monitoring/healthchecks-heartbeat.js';
import { ARCGIS_FREE_TIER_TILES_PER_PERIOD } from '../core/imagery/imagery-meter.js';
import { type Environment, ConfigError, readHttpBaseUrl } from './config-values.js';

export const ARCGIS_API_KEY_ENV = 'FIRE_WATCH_ARCGIS_API_KEY';
export const ARCGIS_TILE_URL_ENV = 'FIRE_WATCH_ARCGIS_IMAGERY_TILE_URL';
export const ARCGIS_TILE_CEILING_ENV = 'FIRE_WATCH_ARCGIS_TILE_CEILING';

const DEFAULT_DATABASE_ROLE = 'fire_watch_app';

/** Behind the proxy, so the number matters only to the compose file and the proxy config. */
export const DEFAULT_API_PORT = 8080;

const DEFAULT_API_HOST = '127.0.0.1';

/** The web client's own default, so an unset variable changes nothing the fleet does. */
export const DEFAULT_CLIENT_POLL_INTERVAL_MS = 45_000;

export function readImageryHandles(env: Environment): ClientImageryBlock | null {
  const key = env[ARCGIS_API_KEY_ENV]?.trim() ?? '';
  const template = env[ARCGIS_TILE_URL_ENV]?.trim() ?? '';
  if (key === '' && template === '') return null;
  if (key === '' || template === '') {
    throw new ConfigError(
      `${ARCGIS_API_KEY_ENV} and ${ARCGIS_TILE_URL_ENV} are configured together or not at all`,
    );
  }
  // The key is never echoed back, even in a refusal — only what is wrong with it.
  if (!isImageryApiKey(key)) {
    throw new ConfigError(`${ARCGIS_API_KEY_ENV} must be URL-safe characters only`);
  }
  if (!isImageryTileUrlTemplate(template)) {
    throw new ConfigError(
      `${ARCGIS_TILE_URL_ENV} must be an https template with {z}, {x} and {y} and no token, got ${JSON.stringify(template)}`,
    );
  }
  return { tile_url_template: template, api_key: key };
}

export function readImageryCeiling(raw: string | undefined): number | null {
  if (raw === undefined || raw === '') return null;
  const value = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(value) || value < 1 || value >= ARCGIS_FREE_TIER_TILES_PER_PERIOD) {
    throw new ConfigError(
      `${ARCGIS_TILE_CEILING_ENV} must be an integer in [1, ${String(ARCGIS_FREE_TIER_TILES_PER_PERIOD)}), got ${JSON.stringify(raw)}`,
    );
  }
  return value;
}

/** The bounds are the web reader's (contracts): a value outside them would be ignored there. */
export function readClientPollInterval(raw: string | undefined): number {
  if (raw === undefined || raw === '') return DEFAULT_CLIENT_POLL_INTERVAL_MS;
  const ms = Number(raw);
  if (
    !Number.isInteger(ms) ||
    ms < CLIENT_POLL_INTERVAL_MIN_MS ||
    ms > CLIENT_POLL_INTERVAL_MAX_MS
  ) {
    throw new ConfigError(
      `FIRE_WATCH_CLIENT_POLL_INTERVAL_MS must be an integer between ` +
        `${String(CLIENT_POLL_INTERVAL_MIN_MS)} and ${String(CLIENT_POLL_INTERVAL_MAX_MS)} ms, ` +
        `got ${JSON.stringify(raw)}`,
    );
  }
  return ms;
}

/** A misspelt tool refuses to start: silently hiding it would look like a broken switch. */
export function readLaunchTools(raw: string | undefined): readonly LaunchTool[] {
  const tokens = (raw ?? '')
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token !== '');
  return [...new Set(tokens)].map((token) => {
    if (isLaunchTool(token)) return token;
    throw new ConfigError(
      `FIRE_WATCH_LAUNCH_TOOLS: unknown tool "${token}"; known: ${LAUNCH_TOOLS.join(', ')}`,
    );
  });
}

/**
 * Unset is a valid answer — there is no static copy until the publisher exists. Set is
 * an absolute http(s) URL, passed on verbatim: the fleet fetches exactly this string.
 */
export function readStaticSnapshotUrl(raw: string | undefined): string | null {
  if (raw === undefined || raw === '') return null;
  return readHttpBaseUrl(raw, 'FIRE_WATCH_STATIC_SNAPSHOT_URL', raw);
}

/**
 * Unset is a valid answer — a developer box runs no refresh jobs. Set means absolute:
 * the same directory is read by two processes with different working directories, so a
 * relative path would quietly split it into two.
 */
export function readStateDir(raw: string | undefined): string | null {
  if (raw === undefined || raw === '') return null;
  if (!isAbsolute(raw)) {
    throw new ConfigError(
      `FIRE_WATCH_STATE_DIR must be an absolute path, got ${JSON.stringify(raw)}`,
    );
  }
  return raw;
}

export function readHost(raw: string | undefined): string {
  return raw === undefined || raw === '' ? DEFAULT_API_HOST : raw;
}

/** A privileged port would mean the container runs as root for the sake of a number. */
export function readPort(raw: string | undefined): number {
  if (raw === undefined || raw === '') return DEFAULT_API_PORT;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65_535) {
    throw new ConfigError(
      `FIRE_WATCH_API_PORT must be an integer between 1024 and 65535, got ${JSON.stringify(raw)}`,
    );
  }
  return port;
}

/**
 * Absent is a valid answer — a developer box has no dead-man's switch, and inventing one
 * would page a stranger. Present goes through the *adapter's* own gate
 * ({@link assertPingBaseUrl}), not a local copy of it: a weaker copy here once accepted a
 * bare origin — an operator who pasted the host and forgot the ping key — which booted
 * cleanly and only died inside the worker, as a RangeError with no variable name and the
 * generic exit code instead of a ConfigError naming what to fix. Whatever the gate
 * refuses is re-thrown under the variable's name; its messages describe only the shape of
 * the problem, never the value, because the value is the secret itself.
 */
export function readHeartbeatUrl(raw: string | undefined): string | null {
  if (raw === undefined || raw === '') return null;
  try {
    // Returned normalized (trailing slashes stripped), so config and adapter agree on the
    // exact string — the adapter's log redaction matches on it verbatim.
    return assertPingBaseUrl(raw);
  } catch (error: unknown) {
    throw new ConfigError(
      `FIRE_WATCH_HEARTBEAT_URL: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * The header the rate limiter keys on. Unset is a valid answer — a box reached directly
 * keys on the socket address. Set-but-empty is not: the operator meant something, and
 * guessing which something is how a limiter ends up keyed on nothing.
 *
 * `x-forwarded-for` and `forwarded` are refused *by name*: proxies append to those headers
 * rather than overwrite them, so the entry a limiter would read stays whatever the caller
 * wrote — no matter how trustworthy every proxy after it is. Only a header the edge
 * overwrites (for Cloudflare, `cf-connecting-ip`) can be a key the caller does not pick.
 */
export function readClientIpHeader(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  const header = raw.trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(header)) {
    throw new ConfigError(
      `FIRE_WATCH_CLIENT_IP_HEADER must be a header name (letters, digits and dashes), ` +
        `got ${JSON.stringify(raw)}`,
    );
  }
  if (header === 'x-forwarded-for' || header === 'forwarded') {
    throw new ConfigError(
      `FIRE_WATCH_CLIENT_IP_HEADER must name a header the edge overwrites; ${header} is ` +
        'appended to by every proxy on the path, so keying on it hands the rate-limit key ' +
        'to the caller. Use the edge-owned header, e.g. cf-connecting-ip.',
    );
  }
  return header;
}

/**
 * The peers allowed to name the client: a comma-separated list of CIDR ranges. Required with
 * the header, because a header believed from anyone is a rate-limit key anyone can pick, and
 * refused without it, because a list that guards nothing reads as protection.
 */
export function readClientIpTrustedPeers(
  raw: string | undefined,
  header: string | undefined,
): readonly string[] {
  const name = 'FIRE_WATCH_CLIENT_IP_TRUSTED_PEERS';
  const ranges = (raw ?? '')
    .split(',')
    .map((range) => range.trim())
    .filter((range) => range !== '');
  if (header === undefined) {
    if (ranges.length > 0) throw new ConfigError(`${name} needs FIRE_WATCH_CLIENT_IP_HEADER`);
    return [];
  }
  if (ranges.length === 0) {
    throw new ConfigError(
      `FIRE_WATCH_CLIENT_IP_HEADER needs ${name}: the CIDR ranges of the proxy that sets it`,
    );
  }
  try {
    trustedPeers(ranges);
  } catch (error) {
    throw new ConfigError(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
  return ranges;
}

/**
 * The role reaches Postgres as a connection *startup option*, so it has to be a bare
 * identifier: anything else would be a way to smuggle further settings into the session.
 */
export function readRole(role: string | undefined): string {
  if (role === undefined || role === '') return DEFAULT_DATABASE_ROLE;
  if (!/^[a-z_][a-z0-9_]*$/.test(role)) {
    throw new ConfigError(
      `FIRE_WATCH_DB_ROLE must be a lowercase unquoted identifier, got ${JSON.stringify(role)}`,
    );
  }
  return role;
}
