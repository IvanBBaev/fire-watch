import { describe, expect, it } from 'vitest';

import { parseFreshnessReport } from './polling-feed.js';

const ROW = {
  row: 'firms:viirs:snpp',
  lastSuccessAt: '2026-08-09T00:52:00Z',
  lastDataAt: '2026-08-09T00:52:00Z',
  ageSeconds: 33_000,
  warnSeconds: 21_600,
  criticalSeconds: 28_800,
  state: 'critical',
  consecutiveFailures: 4,
  pages: true,
  mutedUntil: null,
  muteReason: null,
};

const REPORT = {
  generatedAt: '2026-08-09T10:00:00Z',
  status: 'critical',
  budgetVersion: '2026-08-01',
  rows: [ROW],
};

const BAD_TIMESTAMPS: ReadonlyArray<readonly [string, string]> = [
  ['malformed', 'not-a-timestamp'],
  ['empty', ''],
  ['impossible day', '2026-02-30T10:00:00Z'],
  ['impossible month', '2026-13-01T10:00:00Z'],
  ['impossible hour', '2026-08-09T25:00:00Z'],
  ['local without offset', '2026-08-09T10:00:00'],
];

function withRow(overrides: Record<string, unknown>): unknown {
  return { ...REPORT, rows: [{ ...ROW, ...overrides }] };
}

describe('parseFreshnessReport timestamps', () => {
  it('accepts the baseline report', () => {
    expect(parseFreshnessReport({ ...REPORT })).not.toBeNull();
  });

  it.each(BAD_TIMESTAMPS)('rejects %s generatedAt', (_label, value) => {
    expect(parseFreshnessReport({ ...REPORT, generatedAt: value })).toBeNull();
  });

  it('rejects null generatedAt', () => {
    expect(parseFreshnessReport({ ...REPORT, generatedAt: null })).toBeNull();
  });

  for (const field of ['lastSuccessAt', 'lastDataAt', 'mutedUntil']) {
    it.each(BAD_TIMESTAMPS)(`rejects %s row ${field}`, (_label, value) => {
      expect(parseFreshnessReport(withRow({ [field]: value }))).toBeNull();
    });

    it(`accepts null row ${field}`, () => {
      expect(parseFreshnessReport(withRow({ [field]: null }))).not.toBeNull();
    });
  }

  it('accepts an explicit offset mutedUntil with a free text muteReason', () => {
    const report = withRow({
      mutedUntil: '2026-08-09T14:00:00+02:00',
      muteReason: 'Planned sensor maintenance; see ops note #42.',
    });
    expect(parseFreshnessReport(report)).not.toBeNull();
  });
});

describe('parseFreshnessReport counters and budgets', () => {
  it.each([
    { ageSeconds: -1 },
    { ageSeconds: 0.5 },
    { consecutiveFailures: -1 },
    { consecutiveFailures: 1.5 },
    { consecutiveFailures: Number.MAX_SAFE_INTEGER + 1 },
    { warnSeconds: 0 },
    { warnSeconds: 0.5 },
    { criticalSeconds: ROW.warnSeconds },
    { criticalSeconds: ROW.warnSeconds - 1 },
    { criticalSeconds: ROW.criticalSeconds + 0.5 },
  ])('rejects invalid freshness values %j', (values) => {
    expect(parseFreshnessReport(withRow(values))).toBeNull();
  });

  it('accepts zero age, no failures and a disabled row without an age', () => {
    expect(parseFreshnessReport(withRow({ ageSeconds: 0, consecutiveFailures: 0 }))).not.toBeNull();
    expect(
      parseFreshnessReport(
        withRow({
          state: 'disabled',
          lastSuccessAt: null,
          lastDataAt: null,
          ageSeconds: null,
          consecutiveFailures: 0,
        }),
      ),
    ).not.toBeNull();
  });
});
