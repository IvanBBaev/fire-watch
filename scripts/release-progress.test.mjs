import { describe, expect, it } from 'vitest';
import { ciLine, ledger, recordedCi, replaceSummary, summary, ticks } from './release-progress.mjs';

const tasks = [
  '<!-- release-summary:begin -->',
  '| Main CI | old |',
  '<!-- release-summary:end -->',
  '| ID | Item | Source | Status | Est h | Proven on host | Accepted |',
  '|---|---|---|---|---|---|---|',
  '| A | docs | x | `done` | 6 | — | 2026-10-30 GP-1 |',
  '| B | host | x | `done` | 2 | 2027-01-10 drill record | — |',
  '| C | wait | x | `blocked-owner` | 2 | — | — |',
  '',
  '- [x] **A1 — Done.**',
  '- [~] **B1 — Landed.**',
  '- [ ] **C1 — Open.**',
  '- [~] **V2-A1 — Off release.**',
].join('\n');
const counts = {
  fitDecisions: 2,
  pendingCopyKeys: 3,
  founderSection: { unstruck: 4 },
  v2: { built: 1, offReleaseHours: 8 },
  v3: { built: 1, offReleaseHours: 12 },
};

describe('release progress', () => {
  it('reports built, host-proven and accepted hours separately', () => {
    const text = summary(tasks, counts, 'run');
    expect(text).toContain('| Built | **80.0 %** (8.0 of 10.0 h) |');
    expect(text).toContain('| Proven on host | **20.0 %** (2.0 of 10.0 h) |');
    expect(text).toContain('| Founder-accepted | **60.0 %** (6.0 of 10.0 h) |');
    expect(text).toContain('V2 8 h (1 built), V3 12 h (1 built)');
  });
  it('leaves V2 and V3 out of the release tick counts', () => {
    expect(ticks(tasks)).toEqual({ total: 3, done: 1, landed: 1, open: 1 });
  });
  it('refuses evidence without a date, unknown statuses and invalid hours', () => {
    expect(() => ledger(tasks.replace('2027-01-10 drill record', 'yes'))).toThrow(/evidence/u);
    expect(() => ledger(tasks.replace('`blocked-owner`', '`soon`'))).toThrow(/status/u);
    expect(() => ledger(tasks.replace('| 6 |', '| |'))).toThrow(/hours/u);
  });
  it('replaces only the summary and keeps the recorded CI line for the offline check', () => {
    expect(recordedCi(tasks)).toBe('old');
    const next = replaceSummary(tasks, '| Main CI | new |');
    expect(recordedCi(next)).toBe('new');
    expect(next.split('release-summary:end')[1]).toBe(tasks.split('release-summary:end')[1]);
  });
  it('records a failed run as failed and rejects a missing one', () => {
    const run = {
      id: 7,
      html_url: 'https://example.test/7',
      conclusion: 'failure',
      head_sha: 'abcdef0123',
      updated_at: '2026-12-24T00:00:00Z',
    };
    expect(ciLine(run)).toBe('[7](https://example.test/7) failure at `abcdef0` (2026-12-24)');
    expect(() => ciLine(undefined)).toThrow(/No completed/u);
  });
});
