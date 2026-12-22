/** V2-A1: retry a failed pinned window with the same checked radio. */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, it, onTestFinished } from 'vitest';

import { formatShortDateTimeSofia } from '../src/core/i18n/format.js';
import EN from '../src/core/i18n/en.js';
import { LOCALE_STORAGE_KEY } from '../src/core/i18n/locale.js';
import { ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from '../src/ui/logic/onboarding.js';
import { launchBrowser } from './harness/browser.js';
import { loadFixtureSnapshot } from './harness/fixture.js';
import { startOrigin } from './harness/origin.js';
import { openInstrumentedPage } from './harness/page.js';

async function boot(blockModule = false) {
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
  const rewrite: Record<string, string> = {};
  if (blockModule) {
    const manifest = JSON.parse(
      await readFile(new URL('../dist/.vite/manifest.json', import.meta.url), 'utf8'),
    ) as Record<string, { file: string }>;
    const chunk = manifest['src/ui/playback-replay.tsx'];
    if (!chunk) throw new Error('Missing replay chunk');
    rewrite[origin.baseUrl + '/' + chunk.file] = origin.baseUrl + '/missing-replay.js';
  }
  const page = await openInstrumentedPage(
    browser,
    origin.baseUrl,
    {
      [ONBOARDING_STORAGE_KEY]: ONBOARDING_DONE_VALUE,
      [LOCALE_STORAGE_KEY]: 'en',
    },
    { rewrite },
  );
  onTestFinished(() => page.close());
  return { page, tab: page.page, baseUrl: origin.baseUrl };
}

it('keeps the exit to live mode available when the replay module fails', async () => {
  const { page, tab, baseUrl } = await boot(true);
  await tab.goto(baseUrl + '/#pb=3d', { waitUntil: 'load' });
  await tab.waitForSelector('#fw-playback-panel .playback-live', {
    visible: true,
    timeout: 10_000,
  });
  expect(await tab.$eval('#fw-playback-panel .layers-status', (node) => node.textContent)).toBe(
    EN.playback.unavailable,
  );
  await tab.click('#fw-playback-panel .playback-live');
  await tab.waitForFunction(() => !window.location.hash.includes('pb='));
  expect(await tab.$('.playback-strip')).toBeNull();
  expect(page.pageErrors).toEqual([]);
});

for (const activation of ['Space', 'click']) {
  it(`retries a failed pinned replay with ${activation} on its selected window`, async () => {
    const { page, tab, baseUrl } = await boot();
    await tab.evaluateOnNewDocument((invalidFrame: boolean) => {
      const original = window.fetch.bind(window);
      let fail = true;
      window.fetch = (input, init) => {
        if (fail && input === '/fixtures/history/3d.json') {
          fail = false;
          if (!invalidFrame) return Promise.resolve(new Response(null, { status: 503 }));
          return original(input, init).then(async (response) => {
            const frame = (await response.json()) as Record<string, unknown>;
            return Response.json({ ...frame, generated_at: '2026-02-29T09:50:00Z' });
          });
        }
        return original(input, init);
      };
    }, activation === 'click');
    const pin = '3d@202608080000';
    await tab.goto(baseUrl + '/#pb=' + pin, { waitUntil: 'load' });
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
    // The local three-day window starts on Aug 6 at 09:50 UTC. The pinned
    // midnight is 2290 minutes in, between two native 30-minute steps.
    const slider = '.playback-slider';
    const value = () => tab.$eval(slider, (node) => (node as HTMLInputElement).valueAsNumber);
    expect(await value()).toBe(2290);
    await tab.focus(slider);
    const backwards = activation === 'Space';
    await tab.keyboard.press(backwards ? 'ArrowLeft' : 'ArrowRight');
    expect(await value()).toBe(backwards ? 2280 : 2310);
    expect(tab.url()).toContain(backwards ? 'pb=3d@202608072350' : 'pb=3d@202608080020');
    await tab.keyboard.press(backwards ? 'ArrowLeft' : 'ArrowRight');
    expect(await value()).toBe(backwards ? 2250 : 2340);
    expect(page.pageErrors).toEqual([]);
  });
}
