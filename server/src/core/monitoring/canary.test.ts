import { describe, expect, it } from 'vitest';

import {
  CANARY_INTERVAL_MS,
  INITIAL_CANARY_STATE,
  settleCanary,
  type CanaryState,
} from './canary.js';

const PROBE = { probeId: 'p1', injectedAt: 1_000_000 };
const IN_FLIGHT = { inFlight: PROBE, lastInjectedAt: PROBE.injectedAt };

describe('settleCanary', () => {
  it('asks for a first probe and has no reading before one completes', () => {
    const outcome = settleCanary(INITIAL_CANARY_STATE, null, 0);
    expect(outcome.reinject).toBe(true);
    expect(outcome.readingSeconds).toBeNull();
  });

  it('reports the growing age of an unacknowledged probe, without re-injecting', () => {
    const state: CanaryState = { ...IN_FLIGHT, lastRoundTripMs: null };
    const outcome = settleCanary(state, null, PROBE.injectedAt + 125_000);
    expect(outcome).toEqual({ state, readingSeconds: 125, reinject: false });
  });

  it('reports the round trip of an acknowledged probe and waits out the hour before the next', () => {
    const state: CanaryState = { ...IN_FLIGHT, lastRoundTripMs: null };
    const outcome = settleCanary(state, PROBE.injectedAt + 4_500, PROBE.injectedAt + 60_000);
    expect(outcome).toEqual({
      state: { inFlight: null, lastRoundTripMs: 4_500, lastInjectedAt: PROBE.injectedAt },
      readingSeconds: 4,
      reinject: false,
    });

    const justBefore = PROBE.injectedAt + CANARY_INTERVAL_MS - 1;
    expect(settleCanary(outcome.state, null, justBefore).reinject).toBe(false);
    expect(settleCanary(outcome.state, null, justBefore + 1)).toEqual({
      state: outcome.state,
      readingSeconds: 4,
      reinject: true,
    });
  });

  it('never lets a fast past trip mask a probe that is younger but still pending', () => {
    const state: CanaryState = { ...IN_FLIGHT, lastRoundTripMs: 30_000 };
    expect(settleCanary(state, null, PROBE.injectedAt + 5_000).readingSeconds).toBe(30);
    expect(settleCanary(state, null, PROBE.injectedAt + 90_000).readingSeconds).toBe(90);
  });

  it('measures again at once after a trip slow enough to page', () => {
    const state: CanaryState = { ...IN_FLIGHT, lastRoundTripMs: null };
    const slow = settleCanary(state, PROBE.injectedAt + 870_000, PROBE.injectedAt + 900_000);
    expect(slow).toMatchObject({ readingSeconds: 870, reinject: true });
    // Also when the injection that should have followed did not happen.
    expect(settleCanary(slow.state, null, PROBE.injectedAt + 960_000).reinject).toBe(true);
    const next = { probeId: 'p2', injectedAt: PROBE.injectedAt + 900_000 };
    const recovered: CanaryState = {
      ...slow.state,
      inFlight: next,
      lastInjectedAt: next.injectedAt,
    };
    expect(
      settleCanary(recovered, next.injectedAt + 3_000, next.injectedAt + 60_000),
    ).toMatchObject({ readingSeconds: 3, reinject: false });
  });
});
