import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

import { LOCALE_STORAGE_KEY } from '../src/core/i18n/locale.js';
import { ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from '../src/ui/logic/onboarding.js';
import { launchBrowser } from './harness/browser.js';
import { loadFixtureSnapshot } from './harness/fixture.js';
import { startOrigin } from './harness/origin.js';
import { openInstrumentedPage } from './harness/page.js';

it('restores a dated offline list on reload and returns to live polling on reconnect', async () => {
  const origin = await startOrigin({
    distDir: fileURLToPath(new URL('../dist/', import.meta.url)),
    fixture: await loadFixtureSnapshot(),
    advertiseStaticCopy: false,
    staleByMs: 0,
  });
  const browser = await launchBrowser();
  try {
    origin.setScenario('fresh');
    const { page } = await openInstrumentedPage(browser, origin.baseUrl, {
      [ONBOARDING_STORAGE_KEY]: ONBOARDING_DONE_VALUE,
      [LOCALE_STORAGE_KEY]: 'en',
    });
    const row = '.home-list a.event-row';
    await page.goto(origin.baseUrl + '/');
    await page.waitForSelector(row);
    const first = await page.$eval(row, (el) => el.getAttribute('href'));
    await page.waitForFunction(
      async () =>
        navigator.serviceWorker.controller !== null &&
        Boolean(await caches.match('/fixtures/snapshot.json')),
    );
    const stamp = await page.evaluate(async () => {
      const response = await caches.match('/fixtures/snapshot.json');
      return ((await response?.json()) as { generated_at: string }).generated_at;
    });
    await page.setOfflineMode(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.fw-banner time', { visible: true, timeout: 10000 });
    expect(await page.$eval('.fw-banner time', (el) => el.getAttribute('datetime'))).toBe(stamp);
    expect(await page.$eval('.fw-banner', (el) => el.textContent)).toContain('offline');
    expect(await page.$eval(row, (el) => el.getAttribute('href'))).toBe(first);
    await page.setOfflineMode(false);
    await page.waitForSelector('.fw-banner time', { hidden: true, timeout: 15000 });
    await page.waitForSelector(row);
  } finally {
    await browser.close();
    await origin.close();
  }
}, 60000);
