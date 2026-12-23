interface ProductWindow {
  readonly start: string;
  readonly end: string;
  readonly available_at: string;
}

/** Derive coverage from the same product set used for the stored or served flashes. */
export function productCoverage(products: readonly ProductWindow[]) {
  return {
    covered_from: minIso(products.map((p) => p.start)),
    covered_through: maxIso(products.map((p) => p.end)),
    available_at: maxIso(products.map((p) => p.available_at)),
  };
}

function maxIso(values: readonly string[]): string | null {
  let best: string | null = null;
  for (const v of values) if (best === null || Date.parse(v) > Date.parse(best)) best = v;
  return best;
}

function minIso(values: readonly string[]): string | null {
  let best: string | null = null;
  for (const v of values) if (best === null || Date.parse(v) < Date.parse(best)) best = v;
  return best;
}
