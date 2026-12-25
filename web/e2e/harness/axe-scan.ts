/** Runs axe-core inside a harness page for the L-16 suite (`a11y.e2e.ts`). */
import axe from 'axe-core';
import type { Page } from 'puppeteer-core';

/** Everything MapLibre owns — review 19 Appendix A, "WebGL map canvas: exempt". */
export const MAP_CANVAS_SCOPE = '.map-pane';

/** One axe finding, flattened the way a developer greps for it. */
export interface AxeFinding {
  readonly surface: string;
  readonly rule: string;
  readonly impact: string;
  readonly targets: readonly string[];
}

interface AxeRunResult {
  readonly passes: readonly unknown[];
  readonly violations: readonly {
    readonly id: string;
    readonly impact?: string | null;
    readonly nodes: readonly { readonly target: readonly unknown[] }[];
  }[];
}

/**
 * Runs axe on the current document and returns its violations.
 *
 * A scan that checked nothing would report nothing, and an empty report is what this gate
 * passes on — so a surface where axe passed no rule at all (the script did not load, the
 * exclusion swallowed the document) throws instead of passing.
 */
export async function axeScan(page: Page, surface: string): Promise<readonly AxeFinding[]> {
  const loaded = await page.evaluate(() => 'axe' in window);
  if (!loaded) await page.addScriptTag({ content: axe.source });
  const result = await page.evaluate(
    (exempt: string) =>
      (window as unknown as { axe: { run: (...args: unknown[]) => Promise<unknown> } }).axe.run(
        { exclude: [[exempt]] },
        { resultTypes: ['violations'] },
      ),
    MAP_CANVAS_SCOPE,
  );
  const { passes, violations } = result as AxeRunResult;
  if (passes.length === 0)
    throw new Error(`axe passed no rule on ${surface}: the scan was vacuous`);
  return violations.map((violation) => ({
    surface,
    rule: violation.id,
    impact: violation.impact ?? 'unknown',
    targets: violation.nodes.map((node) => node.target.map(String).join(' ')),
  }));
}
