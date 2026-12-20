/** R5-DATA-5 pre-registration. This module cannot see detections or their labels. */
import type { FitParams, SizeStratum } from './fit-params.js';
import type { LabelPerimeter } from './label-join.js';

export function inStratum(areaHa: number, stratum: SizeStratum): boolean {
  return areaHa >= stratum.minHa && (stratum.maxHa === null || areaHa < stratum.maxHa);
}

export function wilsonAtExpectedRecall(n: number, rule: FitParams['power']) {
  if (n === 0) return null;
  const { expectedRecall: p, z95: z } = rule;
  const adjustment = (z * z) / n;
  const center = (p + adjustment / 2) / (1 + adjustment);
  const halfWidth = (z * Math.sqrt((p * (1 - p) + adjustment / 4) / n)) / (1 + adjustment);
  return { halfWidth, upper: center + halfWidth };
}

/** Count accepted DS-3 perimeters by FIREDATE, including fires with no detections. */
export function fitPower(
  perimeters: readonly Pick<LabelPerimeter, 'startMs' | 'areaHa'>[],
  params: FitParams,
) {
  const bySeason = new Map(params.splits.fit.map((year) => [year, [] as number[]]));
  for (const perimeter of perimeters) {
    const areas = bySeason.get(new Date(perimeter.startMs).getUTCFullYear());
    if (areas) areas.push(perimeter.areaHa);
  }
  const rows = [...params.sizeStrata, params.power.fallback].flatMap((stratum) => {
    const seasons = Array.from(bySeason, ([season, areas]) => ({
      season,
      n: areas.filter((area) => inStratum(area, stratum)).length,
    }));
    const pooled = seasons.reduce((sum, row) => sum + row.n, 0);
    return [...seasons, { season: 'pooled' as const, n: pooled }].map(({ season, n }) => ({
      stratum: stratum.id,
      season,
      n,
      wilson: wilsonAtExpectedRecall(n, params.power),
    }));
  });
  const primary = rows.find(
    (row) => row.season === 'pooled' && row.stratum === params.bottomStratumId,
  )?.wilson;
  const powered =
    primary != null &&
    primary.halfWidth <= params.power.maxHalfWidth &&
    primary.upper < params.thresholds.pairwiseRecallMin;
  return { rows, bottomStratumId: powered ? params.bottomStratumId : params.power.fallback.id };
}

export type FitPower = ReturnType<typeof fitPower>;
