import { fileURLToPath } from 'node:url';
import { lintAlert } from '@fire-watch/contracts';
import { expect, it } from 'vitest';
import { renderAlertTemplate } from '../../core/alerts/templates/alert-templates.js';
import { alertEngine } from '../../core/replay/alert-engine.js';
import { runReplay, diffAgainstExpected } from '../../core/replay/runner.js';
import { loadFixture } from './fixture-loader.js';

it('S10 previews a correction for the original zone alert without sending again after quarantine', () => {
  const fixture = loadFixture(fileURLToPath(new URL('../../../fixtures/S10', import.meta.url)));
  const report = runReplay(fixture, alertEngine());
  expect(diffAgainstExpected(report, fixture.expected)).toEqual([]);
  const original = report.alerts.find(
    (row) => row.outcome === 'send' && row.alertType === 'new_fire',
  );
  if (!original) throw new Error('Missing first alert');
  const event = report.events.find((row) => row.publicId === original.publicId);
  const invalidationReason = event?.labels.find((label) => label === 'suspected_static_source');
  expect(invalidationReason).toBe('suspected_static_source');
  const sameZone = report.alerts.filter(
    (row) => row.zoneId === original.zoneId && row.publicId === original.publicId,
  );
  const withdrawn = sameZone.findIndex(
    (row) => row.outcome === 'suppress' && row.reason === 'invalidated',
  );
  expect(withdrawn).toBeGreaterThan(sameZone.indexOf(original));
  expect(sameZone.slice(withdrawn).every((row) => row.outcome === 'suppress')).toBe(true);
  // Replay records decisions, not delivery receipts. Only preview the copy.
  for (const [locale, line] of [
    ['en', 'We withdrew the alert from 13/08/2026, 13:50.'],
    ['bg', 'Оттеглихме известието от 13.08.2026'],
  ] as const) {
    const preview = renderAlertTemplate({
      templateId: 'static_source_withdrawal.v1',
      templateParams: { invalidationReason, alertedAt: original.atIso },
      channel: 'push',
      locale,
      timeZone: 'Europe/Sofia',
    });
    expect(preview.body).toContain(line);
    expect(lintAlert(preview, { voice: 'own' })).toEqual([]);
  }
});
