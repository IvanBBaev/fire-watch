/**
 * The alert-path canary (TASKS J1) — port only.
 *
 * A probe is a synthetic alert that must travel the **real** path: written to the outbox,
 * claimed and dispatched by the notification gateway, and acknowledged by a provider. An
 * implementation that delivers it any other way proves nothing about the path users
 * depend on, and one that sends it directly would also break the dependency-cruiser rule
 * `only-the-gateway-sends`.
 *
 * The adapter is `adapters/db/pg-operator-outbox.ts`: a row in the operator outbox (GP-20),
 * drained by the dispatch loop to the operator bot. It runs only with the operator channel
 * configured and dispatch enabled; otherwise the monitor has no probe and reads `null`.
 *
 * Its limit: it does not run the claim SQL of the user `alert_outbox`. The queue-age
 * meta-alert watches that.
 */

import type { EpochMs } from './clock.js';

export interface CanaryInjection {
  /** Opaque to the core; the adapter's handle on the probe it wrote. */
  readonly probeId: string;
  readonly injectedAt: EpochMs;
}

export interface CanaryProbe {
  /** Enqueues one probe, or resumes the one still unacknowledged. Never sends. */
  inject(now: EpochMs): Promise<CanaryInjection>;
  /** The provider acknowledgement instant for a probe, or `null` while it has none. */
  observe(probeId: string): Promise<EpochMs | null>;
}
