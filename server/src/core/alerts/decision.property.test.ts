import fc from 'fast-check';
import { expect, it } from 'vitest';

import { epochMsFromIso } from '../ports/clock.js';
import { alertStateRank, type AlertStateRow } from '../registry/alert-state.js';
import { decideAlert, escalationStep, type AlertDecisionInput } from './alert-decision.js';

const at = epochMsFromIso('2026-08-14T12:00:00Z');
const evidence = fc.record({
  score: fc.integer({ min: 30, max: 100 }).map((percent) => percent / 100),
  burnedAreaHa: fc.option(fc.integer({ min: 1, max: 100 })),
  statusBefore: fc.constantFrom(null, 'no_longer_detected' as const),
});
const history = fc.record({
  scoreBucket: fc.constantFrom('likely' as const, 'confirmed' as const),
  burnedAreaHa: fc.option(fc.integer({ min: 1, max: 50 })),
});

it('never lowers the notification rank or escalation watermark on unchanged evidence', () => {
  fc.assert(
    fc.property(
      evidence,
      history,
      fc.integer({ min: 0, max: 3 }),
      (facts, lastNotified, watermark) => {
        let state: AlertStateRow = {
          zoneId: 'zone-a',
          eventPublicId: 'fw-2026-a1b2c',
          state: watermark === 0 ? 'notified_new' : 'notified_escalation',
          escalationWatermark: watermark,
          seededAtIso: null,
          lastNotifiedAtIso: null,
        };
        const input: AlertDecisionInput = {
          at,
          state,
          lastNotified,
          zoneLastNotifiedAt: null,
          zoneCreation: false,
          zone: {
            zoneId: state.zoneId,
            minScore: 0.45,
            timezone: 'Europe/Sofia',
            quietHoursStart: '22:00',
            quietHoursEnd: '07:00',
            newFireOverridesQuietHours: true,
            distanceKm: 3,
          },
          event: {
            ...facts,
            publicId: state.eventPublicId,
            detectionCount: 3,
            nightHighConfidenceCount: 0,
            geoOnly: false,
            invalidated: false,
            quarantined: false,
            status: 'active',
            relationKind: null,
            startedAt: at - 3_600_000,
            lastDetectionAt: at - 300_000,
          },
        };
        const step = escalationStep(input.event, lastNotified);
        // A suppression writes no row. Re-evaluate the exact same evidence after
        // both the suppression window and a quiet-hours boundary.
        for (const hours of [0, 2, 12, 24]) {
          const decision = decideAlert({ ...input, state, at: at + hours * 3_600_000 });
          const shouldAdvance =
            facts.score >= input.zone.minScore && step > state.escalationWatermark;
          expect(decision.outcome).toBe(shouldAdvance ? 'send' : 'suppress');
          const next = decision.nextState ?? state;
          expect(alertStateRank(next.state)).toBeGreaterThanOrEqual(alertStateRank(state.state));
          expect(next.escalationWatermark).toBeGreaterThanOrEqual(state.escalationWatermark);
          if (decision.outcome !== 'suppress') {
            expect(decision.alertType).toBe('escalation');
            expect(decision.ladderStep).toBeGreaterThan(state.escalationWatermark);
            expect(next.escalationWatermark).toBe(decision.ladderStep);
          }
          state = next;
        }
      },
    ),
    { numRuns: 250 },
  );
});
