/**
 * The operator outbox as its sender sees it (TASKS J1, GP-20; migration 064). The monitors
 * loop writes rows through {@link CanaryProbe}; the dispatch loop drains them through the
 * operator gateway.
 */

import type { EpochMs } from './clock.js';

export interface OperatorOutboxRow {
  readonly id: string;
  readonly kind: 'canary';
}

export interface OperatorOutboxQueue {
  /**
   * The oldest due row, or `null`. Claiming already schedules the next attempt, so a sender
   * that dies needs no recovery step.
   */
  claim(now: EpochMs): Promise<OperatorOutboxRow | null>;
  acknowledge(id: string, at: EpochMs): Promise<void>;
  /** Records why an attempt failed. The row stays due at the time the claim set. */
  recordFailure(id: string, error: string): Promise<void>;
}
