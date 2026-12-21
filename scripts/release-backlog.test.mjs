import { describe, expect, it } from 'vitest';
import { backlog } from './release-backlog.mjs';

const files = {
  'docs/TASKS.md':
    '**Pending founder decisions\n- ~~closed~~\n- open\n  - detail\n## Track A\n- [ ] **V2-A1 — Demo.** built, unticked\n- [ ] **V2-A2 — Later.**',
  'docs/V2-FEATURES.md':
    '| V2-A1 | demo | data | base | 8 h | none |\n| V2-A2 | later | data | base | 19 h | none |',
  'docs/V3-WORKPLAN.md':
    '## 2. Items\n| V3-A1 | demo | done | — | — | — | — | 12 |\n| V3-A2 | later | frozen | — | — | — | — | 20 |\n## 3. Rules\n| V3-A1 | other table |',
  'server/src/core/fit/fit-report.ts':
    "export const FIT_DECISIONS: readonly string[] = ['a, b', /* comment */ 'c'];",
  'web/src/core/i18n/catalog-governance.ts':
    "export const PENDING_FOUNDER_REVIEW = ['one'] as const satisfies readonly string[];",
};
describe('release backlog', () => {
  it('counts source entries and credits only built off-release estimates', () => {
    expect(backlog((path) => files[path])).toEqual({
      fitDecisions: 2,
      pendingCopyKeys: 1,
      founderSection: { topLevelEntries: 2, unstruck: 1 },
      v2: { catalog: 2, tracked: 2, built: 1, offReleaseHours: 8 },
      v3: { planned: 2, built: 1, offReleaseHours: 12 },
    });
  });
  it('rejects missing estimates and computed registers instead of reporting zero', () => {
    expect(() => backlog((path) => files[path].replace('8 h', 'unknown'))).toThrow(/effort/u);
    expect(() => backlog((path) => files[path].replace("'one'", '...keys'))).toThrow(/literal/u);
  });
  it('resolves the current release sources', () => {
    const result = backlog();
    expect(result.fitDecisions).toBeGreaterThan(0);
    expect(result.v2.catalog).toBeGreaterThanOrEqual(result.v2.tracked);
    expect(result.v3.planned).toBeGreaterThanOrEqual(result.v3.built);
  });
});
