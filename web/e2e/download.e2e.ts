/** V2-D1: a slow detection export must not block a retry or save two files. */
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

import EN from '../src/core/i18n/en.js';
import { LOCALE_STORAGE_KEY } from '../src/core/i18n/locale.js';
import { ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from '../src/ui/logic/onboarding.js';
import { launchBrowser } from './harness/browser.js';
import { loadFixtureSnapshot } from './harness/fixture.js';
import { startOrigin } from './harness/origin.js';
import { openInstrumentedPage } from './harness/page.js';

it('re-enables download formats after a stalled response and saves only the retry', async ({
  onTestFinished,
}) => {
  const browser = await launchBrowser();
  onTestFinished(() => browser.close());
  const origin = await startOrigin({
    distDir: fileURLToPath(new URL('../dist/', import.meta.url)),
    fixture: await loadFixtureSnapshot(),
    advertiseStaticCopy: false,
    launchTools: ['export'],
    staleByMs: 0,
  });
  onTestFinished(() => origin.close());
  origin.setScenario('fresh');
  const page = await openInstrumentedPage(browser, origin.baseUrl, {
    [ONBOARDING_STORAGE_KEY]: ONBOARDING_DONE_VALUE,
    [LOCALE_STORAGE_KEY]: 'en',
  });
  onTestFinished(() => page.close());
  const tab = page.page;
  await tab.goto(origin.baseUrl + '/event/fw-2026-q7f3d', { waitUntil: 'load' });
  await tab.waitForSelector('.sensor-list', { timeout: 15_000 });
  await tab.click('.download-menu summary');
  await tab.evaluate(() => {
    // Capture filenames in memory instead of writing to the browser's download folder.
    document.addEventListener(
      'click',
      (event) => {
        const link = event.target;
        if (!(link instanceof HTMLAnchorElement) || !link.download) return;
        event.preventDefault();
        document.body.dataset['downloads'] =
          (document.body.dataset['downloads'] ?? '') + link.download;
      },
      true,
    );
    const original = window.fetch.bind(window);
    let hold = true;
    window.fetch = async (input, init) => {
      if (!hold || input !== '/fixtures/detections/fw-2026-q7f3d.json')
        return original(input, init);
      hold = false;
      init?.signal?.addEventListener('abort', () => {
        document.body.dataset['aborted'] = 'yes';
      });
      const response = await original(input);
      const body: unknown = await response.json();
      // A late body despite abort must not start a second download.
      response.json = () =>
        new Promise<unknown>((resolve) => {
          window.addEventListener('release-export', () => resolve(body), { once: true });
        });
      return response;
    };
  });
  await tab.click('.download-menu [data-format="csv"]');
  await tab.waitForSelector('.download-menu button:disabled');
  await tab.waitForFunction(
    (message) => document.querySelector('.download-status')?.textContent === message,
    { timeout: 22_000 },
    EN.dataExport.failed,
  );
  expect(await tab.$('body[data-aborted="yes"]')).not.toBeNull();
  expect(await tab.$$('.download-menu button:enabled')).toHaveLength(3);
  await tab.click('.download-menu [data-format="geojson"]');
  await tab.waitForSelector('body[data-downloads]');
  await tab.evaluate(() => window.dispatchEvent(new Event('release-export')));
  await tab.waitForFunction(() => document.querySelector('.download-status')?.textContent === '');
  expect(await tab.$eval('body', (node) => node.dataset['downloads'])).toMatch(
    /^fire-watch-fw-2026-q7f3d-detections-[\dTZ.]+\.geojson$/u,
  );
  expect(page.pageErrors).toEqual([]);
});
