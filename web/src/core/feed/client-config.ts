/**
 * The fleet-control read (ADR-003 D1 "server-side transport control", A1.1, A1.2): one
 * tiny cached document at `/api/v1/client-config` lets ops turn the stream off or stretch
 * the poll interval for everyone without a deploy. Three fields matter to the
 * transport layer and one to the shell (`launch_tools`), and every one is optional: whatever the document does not say, or says
 * in a shape this reader does not understand, keeps its build-time value. The build-time
 * value is by design what survives client-config being unreachable (A1.2) — so this never
 * throws and never returns less than the defaults it was given.
 *
 * The full document (E4) will carry more — imagery handles (ADR-001 A2.3), demotion
 * flags — and those belong to their own readers; this one is deliberately blind to them.
 */

import type { LaunchTool } from '@fire-watch/contracts';

import type { ClientConfig } from '../config.js';

/** The transport fields ops can move at run time. `transport: 'poll'` is A1.1's demotion. */
export interface ClientConfigOverrides {
  readonly transport?: 'poll' | 'sse';
  readonly pollIntervalMs?: number;
  readonly staticSnapshotUrl?: string | null;
  readonly launchTools?: readonly LaunchTool[];
}

const MIN_POLL_INTERVAL_MS = 5_000;
const MAX_POLL_INTERVAL_MS = 30 * 60_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Field-by-field lenient read: a field that is absent or malformed is simply not an
 * override. Strictness here would turn one typo in an ops document into a fleet-wide
 * loss of the whole document, which is the opposite of what a control surface is for.
 */
export function parseClientConfig(value: unknown): ClientConfigOverrides {
  if (!isRecord(value)) return {};
  const out: { -readonly [K in keyof ClientConfigOverrides]: ClientConfigOverrides[K] } = {};

  const transport = value['transport'];
  if (transport === 'poll' || transport === 'sse') out.transport = transport;

  const interval = value['poll_interval_ms'];
  if (
    typeof interval === 'number' &&
    Number.isFinite(interval) &&
    interval >= MIN_POLL_INTERVAL_MS &&
    interval <= MAX_POLL_INTERVAL_MS
  ) {
    out.pollIntervalMs = Math.round(interval);
  }

  const staticUrl = value['static_snapshot_url'];
  if (staticUrl === null) out.staticSnapshotUrl = null;
  else if (typeof staticUrl === 'string' && staticUrl.length > 0) out.staticSnapshotUrl = staticUrl;

  // Not checked against the known list: a name no control asks about shows nothing.
  const tools = value['launch_tools'];
  if (Array.isArray(tools)) out.launchTools = tools as LaunchTool[];

  return out;
}

export function applyClientConfig(
  defaults: ClientConfig,
  overrides: ClientConfigOverrides,
): ClientConfig {
  return {
    ...defaults,
    ...(overrides.transport !== undefined && { sseEnabled: overrides.transport === 'sse' }),
    ...(overrides.pollIntervalMs !== undefined && { pollIntervalMs: overrides.pollIntervalMs }),
    ...(overrides.staticSnapshotUrl !== undefined && {
      staticSnapshotUrl: overrides.staticSnapshotUrl,
    }),
    ...(overrides.launchTools && { launchTools: overrides.launchTools }),
  };
}

/** One bounded read for transport and imagery. JSON null is a valid response. */
export async function readClientConfigDocument(
  fetchFn: typeof fetch,
  url: string,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1_500);
  try {
    const response = await fetchFn(url, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
    if (response.ok) return (await response.json()) as unknown;
  } catch {
    // Network errors, invalid JSON and timeouts all use the same fallback.
  } finally {
    clearTimeout(timer);
  }
  return undefined;
}

/** Share the boot answer even on failure. Imagery can retry on wake or reconnect. */
export async function fetchClientConfig(
  fetchFn: typeof fetch,
  defaults: ClientConfig,
  onFallback?: () => void,
): Promise<{ config: ClientConfig; document: unknown }> {
  const document = await readClientConfigDocument(fetchFn, defaults.clientConfigUrl);
  if (document === undefined) {
    onFallback?.();
    return { config: defaults, document };
  }
  return { config: applyClientConfig(defaults, parseClientConfig(document)), document };
}
