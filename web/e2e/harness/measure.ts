import type { Page } from 'puppeteer-core';
import { expect } from 'vitest';

/** Repeated presses at the same centre must not produce an area. Pan between real vertices. */
export async function drawMeasureTriangle(tab: Page, panel: string): Promise<void> {
  const add = () => tab.click(`${panel} .measure-actions button`);
  const result = `${panel} .measure-result`;
  const hint = await tab.$eval(result, (node) => node.textContent);
  await add();
  await add();
  await add();
  expect(await tab.$eval(result, (node) => node.textContent)).toBe(hint);
  for (const key of ['ArrowRight', 'ArrowUp'] as const) {
    const before = await tab.evaluate(() => location.hash);
    await tab.focus('.maplibregl-canvas');
    await tab.keyboard.press(key);
    await tab.waitForFunction((previous) => location.hash !== previous, { timeout: 5000 }, before);
    await add();
  }
  await tab.waitForFunction(
    (selector, previous) => document.querySelector(selector)?.textContent !== previous,
    { timeout: 5000 },
    result,
    hint,
  );
}
