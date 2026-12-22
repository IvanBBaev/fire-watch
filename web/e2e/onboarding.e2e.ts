/** CI-18: the keyboard and dismissal paths of the first-launch dialog (F7). */
import { fileURLToPath } from 'node:url';
import type { Browser } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';

import { ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from '../src/ui/logic/onboarding.js';
import { launchBrowser } from './harness/browser.js';
import { loadFixtureSnapshot } from './harness/fixture.js';
import { startLoadableBasemap } from './harness/map-inspect.js';
import { startOrigin } from './harness/origin.js';
import { openInstrumentedPage } from './harness/page.js';

let browser: Browser;
const cleanups: (() => Promise<void>)[] = [];
beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

async function firstVisit(width: number, height: number) {
  const origin = await startOrigin({
    distDir: fileURLToPath(new URL('../dist/', import.meta.url)),
    fixture: await loadFixtureSnapshot(),
    advertiseStaticCopy: false,
    staleByMs: 0,
  });
  cleanups.push(() => origin.close());
  origin.setScenario('fresh');
  const local = await startLoadableBasemap();
  cleanups.push(() => local.basemap.close());
  const page = await openInstrumentedPage(
    browser,
    origin.baseUrl,
    {},
    {
      ...local.pageOptions,
      viewport: { width, height, deviceScaleFactor: 1 },
    },
  );
  cleanups.push(() => page.close());
  await page.page.goto(origin.baseUrl + '/', { waitUntil: 'load' });
  await page.page.waitForSelector('.onboarding-overlay', { timeout: 15000 });
  return page;
}

it('opens above the collapsed sheet and dismisses once with Escape', async () => {
  const page = await firstVisit(320, 512);
  const tab = page.page;
  expect(await tab.$eval('.onboarding-overlay', (node) => node.matches(':modal'))).toBe(true);
  expect(await tab.$$eval('.onboarding-card', (cards) => cards.length)).toBe(3);
  expect(
    await tab.$eval('.onboarding-card h2', (node) => {
      const rect = node.getBoundingClientRect();
      return node === document.activeElement && rect.top >= 0 && rect.bottom <= innerHeight;
    }),
  ).toBe(true);

  // The keyboard must not reach controls on the live map behind the dialog.
  await tab.focus('#place-search-input');
  expect(
    await tab.evaluate(() => document.activeElement?.closest('.onboarding-overlay') !== null),
  ).toBe(true);
  await tab.keyboard.press('Tab');
  expect(
    await tab.$eval(
      '.onboarding-cards .disclaimer-link',
      (node) => node === document.activeElement,
    ),
  ).toBe(true);
  await tab.keyboard.press('Tab');
  expect(
    await tab.$eval('.onboarding-cards button', (node) => node === document.activeElement),
  ).toBe(true);
  await tab.keyboard.press('Escape');
  await tab.waitForSelector('.onboarding-overlay', { hidden: true, timeout: 5000 });
  expect(await tab.evaluate((key) => localStorage.getItem(key), ONBOARDING_STORAGE_KEY)).toBe(
    ONBOARDING_DONE_VALUE,
  );
  await tab.reload({ waitUntil: 'load' });
  await tab.waitForSelector('.home-list a.event-row', { timeout: 15000 });
  expect(await tab.$('.onboarding-overlay')).toBeNull();
  expect(page.pageErrors).toEqual([]);
  expect(page.blocked).toEqual([]);
});

it.each(['button', 'backdrop'])('allows dismissal via the %s', async (action) => {
  const page = await firstVisit(1024, 800);
  const tab = page.page;
  await tab.click('.onboarding-card h2');
  expect(await tab.$('.onboarding-overlay')).not.toBeNull();
  if (action === 'button') await tab.click('.onboarding-cards button');
  else await tab.mouse.click(5, 5);
  await tab.waitForSelector('.onboarding-overlay', { hidden: true, timeout: 5000 });
  expect(await tab.evaluate((key) => localStorage.getItem(key), ONBOARDING_STORAGE_KEY)).toBe(
    ONBOARDING_DONE_VALUE,
  );
  expect(page.pageErrors).toEqual([]);
});
