import { describe, expect, it } from 'vitest';
import { FIT_PARAMS } from './fit-params.js';
import { fitPower } from './fit-power.js';

const params = FIT_PARAMS.values;
const fire = (areaHa: number, year = 2020) => ({ areaHa, startMs: Date.UTC(year, 0, 1) });
const sample = (n: number) => Array.from({ length: n }, (_, i) => fire(20, 2020 + (i % 4)));

describe('pre-fit recall power', () => {
  it('decides on the unrounded pooled Wilson interval, independently of other seasons', () => {
    const low = fitPower([...sample(140), fire(20, 2024), fire(20, 2025)], params);
    expect(low.bottomStratumId).toBe('30_100_ha');
    const high = fitPower(sample(141), params);
    expect(high.bottomStratumId).toBe('10_50_ha');
    const row = high.rows.find((r) => r.stratum === '10_50_ha' && r.season === 'pooled');
    expect(row?.n).toBe(141);
    expect(row?.wilson?.halfWidth).toBeCloseTo(0.049995087, 8);
    expect(row?.wilson?.upper).toBeCloseTo(0.93938636, 8);
  });
  it('requires the upper bound to exclude the target even when width passes', () => {
    const result = fitPower(sample(141), {
      ...params,
      thresholds: { ...params.thresholds, pairwiseRecallMin: 0.93 },
    });
    expect(result.bottomStratumId).toBe('30_100_ha');
  });
  it('reports empty seasons and the overlapping half-open strata', () => {
    const report = fitPower(
      [9, 10, 29, 30, 50, 99, 100, 500].map((area) => fire(area)),
      params,
    );
    expect(
      report.rows.filter((row) => row.season === 2020).map((row) => [row.stratum, row.n]),
    ).toEqual([
      ['under_10_ha', 1],
      ['10_50_ha', 3],
      ['50_500_ha', 3],
      ['ge_500_ha', 1],
      ['30_100_ha', 3],
    ]);
    expect(report.rows.filter((row) => row.season === 2021)).toHaveLength(5);
    expect(
      report.rows
        .filter((row) => row.season === 2021)
        .every((row) => row.n === 0 && row.wilson === null),
    ).toBe(true);
    expect(fitPower([], params).bottomStratumId).toBe('30_100_ha');
  });
});
