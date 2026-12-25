/**
 * The canary's pure half (TASKS J1): one probe in flight at a time, measured end to end.
 *
 * Each cycle observes the probe in flight. An acknowledged probe yields its round trip
 * and the next is injected once {@link CANARY_INTERVAL_MS} has passed; an unacknowledged
 * one yields its age so far — a stuck path reads as a steadily growing number, which is what lets an armed threshold page on it
 * without a separate timeout. Only one probe is ever outstanding, so a dead path costs one
 * row, not one row per minute.
 */

import type { EpochMs } from '../ports/clock.js';
import type { CanaryInjection } from '../ports/canary-probe.js';
import { OUTBOX_QUEUE_PAGE_SECONDS } from './meta-alert-params.js';

export interface CanaryState {
  readonly inFlight: CanaryInjection | null;
  /** The last completed round trip, reported while the next probe is in flight. */
  readonly lastRoundTripMs: number | null;
  /** When the last probe was injected, or `null` before the first. */
  readonly lastInjectedAt: EpochMs | null;
}

export const INITIAL_CANARY_STATE: CanaryState = {
  inFlight: null,
  lastRoundTripMs: null,
  lastInjectedAt: null,
};

/**
 * One canary an hour. Each is a message in the operator's chat, so one per monitor cycle
 * would be 1,440 a day and would bury the pages it exists to protect. Between canaries the
 * outbox queue-age alert covers any real alert that is stuck.
 */
export const CANARY_INTERVAL_MS = 60 * 60_000;

export interface CanaryOutcome {
  readonly state: CanaryState;
  /** Seconds; `null` before the first probe completes and while nothing is in flight. */
  readonly readingSeconds: number | null;
  /** True when nothing is in flight and a probe is due, or the last one was too slow. */
  readonly reinject: boolean;
}

export function settleCanary(
  state: CanaryState,
  ackedAt: EpochMs | null,
  now: EpochMs,
  intervalMs: number = CANARY_INTERVAL_MS,
): CanaryOutcome {
  const probe = state.inFlight;
  const due = state.lastInjectedAt === null || now - state.lastInjectedAt >= intervalMs;
  // A trip slow enough to page is measured again at once. Otherwise its reading would hold
  // the page for the rest of the hour after the path recovered, and hide the next fault.
  const slow = (ms: number | null): boolean => ms !== null && ms > OUTBOX_QUEUE_PAGE_SECONDS * 1000;
  if (probe === null) {
    return {
      state,
      readingSeconds: toSeconds(state.lastRoundTripMs),
      reinject: due || slow(state.lastRoundTripMs),
    };
  }
  if (ackedAt === null) {
    const pendingMs = Math.max(0, now - probe.injectedAt);
    // The larger of the last completed trip and the age of this one: a path that was fast
    // an hour ago and has been silent since must not keep reporting the fast number.
    const readingMs = Math.max(pendingMs, state.lastRoundTripMs ?? 0);
    return { state, readingSeconds: toSeconds(readingMs), reinject: false };
  }
  const roundTripMs = Math.max(0, ackedAt - probe.injectedAt);
  return {
    state: { ...state, inFlight: null, lastRoundTripMs: roundTripMs },
    readingSeconds: toSeconds(roundTripMs),
    reinject: due || slow(roundTripMs),
  };
}

function toSeconds(ms: number | null): number | null {
  return ms === null ? null : Math.floor(ms / 1000);
}
