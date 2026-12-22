/** V2-A1: retry a failed pinned window with the same checked radio. */
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

import { formatShortDateTimeSofia } from '../src/core/i18n/format.js';
import EN from '../src/core/i18n/en.js';
import { LOCALE_STORAGE_KEY } from '../src/core/i18n/locale.js';
import { ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from '../src/ui/logic/onboarding.js';
import { launchBrowser } from './harness/browser.js';
import { loadFixtureSnapshot } from './harness/fixture.js';
import { startOrigin } from './harness/origin.js';
import { openInstrumentedPage } from './harness/page.js';

for (const activation of ['Space', 'click']) {
  it(`retries a failed pinned replay with ${activation} on its selected window`, async ({
    onTestFinished,
  }) => {
    const browser = await launchBrowser();
    onTestFinished(() => browser.close());
    const origin = await startOrigin({
      distDir: fileURLToPath(new URL('../dist/', import.meta.url)),
      fixture: await loadFixtureSnapshot(),
      advertiseStaticCopy: false,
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
    await tab.evaluateOnNewDocument(() => {
      const original = window.fetch.bind(window);
      let fail = true;
      window.fetch = (input, init) => {
        if (fail && input === '/fixtures/history/3d.json') {
          fail = false;
          return Promise.resolve(new Response(null, { status: 503 }));
        }
        return original(input, init);
      };
    });
    const pin = '3d@202608080000';
    await tab.goto(origin.baseUrl + '/#pb=' + pin, { waitUntil: 'load' });
    const toggle = 'button[aria-controls="fw-playback-panel"]';
    await tab.waitForSelector(toggle, { visible: true });
    if (await tab.$(toggle + '[aria-expanded="false"]')) await tab.click(toggle);
    await tab.waitForFunction(
      (message) =>
        document.querySelector('#fw-playback-panel .layers-status')?.textContent === message,
      { timeout: 10_000 },
      EN.playback.unavailable,
    );
    expect(await tab.$('.playback-strip')).toBeNull();
    const selected = '#fw-playback-panel input[value="3d"]:checked';
    await tab.focus(selected);
    if (activation === 'click') await tab.click(selected);
    else await tab.keyboard.press('Space');
    await tab.waitForSelector('.playback-slider', { timeout: 10_000 });
    expect(tab.url()).toContain('pb=' + pin);
    expect(await tab.$eval('.playback-slider', (node) => node.getAttribute('aria-valuetext'))).toBe(
      formatShortDateTimeSofia('2026-08-08T00:00:00Z', 'en'),
    );
    expect(page.pageErrors).toEqual([]);
  });
}
