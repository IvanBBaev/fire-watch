/**
 * The off-box half of the delivery canary (TASKS J1): one healthchecks.io ping per canary
 * the provider acknowledged. Silence pages, whichever part stopped: monitors loop, database,
 * dispatch loop, Telegram, or the VM. Like `meta-alerts`, the slug is not a
 * `HeartbeatJobId`: the canary is not a budgeted job and the public page never shows it.
 */

import { assertPingBaseUrl, HEARTBEAT_TIMEOUT_MS } from './healthchecks-heartbeat.js';

/** The check an operator creates first: period 1 h, grace 30 min. */
export const CANARY_CHECK_SLUG = 'alert-canary';

export interface HealthchecksCanaryPingOptions {
  /** `https://hc-ping.com/<ping-key>`, a secret. */
  readonly pingBaseUrl: string;
  readonly fetch?: typeof globalThis.fetch;
  /** Told about a ping that did not land, with the URL redacted. */
  readonly onError?: (reason: string) => void;
}

/** The returned function never throws. */
export function createHealthchecksCanaryPing(
  options: HealthchecksCanaryPingOptions,
): () => Promise<void> {
  const baseUrl = assertPingBaseUrl(options.pingBaseUrl);
  const doFetch = options.fetch ?? globalThis.fetch;
  return async () => {
    try {
      const response = await doFetch(`${baseUrl}/${CANARY_CHECK_SLUG}`, {
        method: 'POST',
        signal: AbortSignal.timeout(HEARTBEAT_TIMEOUT_MS),
        body: '',
      });
      await response.body?.cancel().catch(() => undefined);
      if (!response.ok) options.onError?.(`canary ping rejected with HTTP ${response.status}`);
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error);
      options.onError?.(reason.split(baseUrl).join('<HEARTBEAT_URL>'));
    }
  };
}
