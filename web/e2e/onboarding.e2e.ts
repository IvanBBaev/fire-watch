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

it('opens the mobile sheet when Tab moves past its handle and keeps reverse focus visible', async () => {
  const page = await firstVisit(360, 640);
  const tab = page.page;
  await tab.keyboard.press('Escape');
  await tab.waitForSelector('.home-list a.event-row', { timeout: 15000 });
  const handle = '.panel-toggle';
  await tab.focus(handle);
  expect(await tab.$eval(handle, (node) => node.getAttribute('aria-expanded'))).toBe('false');
  await tab.keyboard.press('Tab');
  const checkVisible = async () => {
    await tab.waitForFunction(
      () => {
        const focused = document.activeElement;
        const button = document.querySelector('.panel-toggle');
        if (!focused || !button || !focused.closest('.side-panel-body')) return false;
        const rect = focused.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        return (
          button.getAttribute('aria-expanded') === 'true' &&
          rect.top >= button.getBoundingClientRect().bottom - 1 &&
          rect.bottom <= innerHeight + 1 &&
          focused.contains(hit) &&
          document.querySelector('.shell-main')?.scrollTop === 0
        );
      },
      { timeout: 5000 },
    );
  };
  await checkVisible();
  expect(await tab.$eval('#place-search-input', (node) => document.activeElement === node)).toBe(
    true,
  );
  await tab.focus('.home-list a.event-row');
  await checkVisible();
  await tab.keyboard.down('Shift');
  await tab.keyboard.press('Tab');
  await tab.keyboard.up('Shift');
  await checkVisible();
  await tab.focus(handle);
  await tab.keyboard.press('Space');
  expect(await tab.$eval(handle, (node) => node.getAttribute('aria-expanded'))).toBe('false');
  expect(page.pageErrors).toEqual([]);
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
