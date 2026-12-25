/**
 * R5-UX-6: a first visit shows the launch list and nothing else. The hidden tools are built
 * and tested; the server's client-config switches each one on (`launch_tools`), so the second
 * test proves the switch and keeps the first from passing on selectors that match nothing.
 */
import { fileURLToPath } from 'node:url';

import { LAUNCH_TOOLS, type LaunchTool } from '@fire-watch/contracts';
import type { Browser, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';

import en from '../src/core/i18n/en.js';
import { LOCALE_STORAGE_KEY } from '../src/core/i18n/locale.js';
import { launchBrowser } from './harness/browser.js';
import { loadFixtureSnapshot } from './harness/fixture.js';
import { startLoadableBasemap } from './harness/map-inspect.js';
import { startOrigin } from './harness/origin.js';
import { openInstrumentedPage } from './harness/page.js';
import { EVENT_ID, EVENT_PAGE_SELECTOR, ROW_SELECTOR } from './harness/route-surfaces.js';

const WAIT = { timeout: 15_000 };
const HIDDEN_CHUNKS = /\/(?:measure-control|download-menu)-[^/]*\.js$/;

let browser: Browser;
const cleanups: (() => Promise<void>)[] = [];

beforeAll(async () => {
  browser = await launchBrowser();
}, 120_000);
afterAll(async () => {
  await browser.close();
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** A first visit: no onboarding marker, so the dialog is dismissed the way a reader does. */
async function firstVisit(launchTools?: readonly LaunchTool[]) {
  const origin = await startOrigin({
    distDir: fileURLToPath(new URL('../dist/', import.meta.url)),
    fixture: await loadFixtureSnapshot(),
    advertiseStaticCopy: false,
    staleByMs: 0,
    ...(launchTools === undefined ? {} : { launchTools }),
  });
  cleanups.push(() => origin.close());
  origin.setScenario('fresh');
  const local = await startLoadableBasemap();
  cleanups.push(() => local.basemap.close());
  const opened = await openInstrumentedPage(
    browser,
    origin.baseUrl,
    { [LOCALE_STORAGE_KEY]: 'en' },
    local.pageOptions,
  );
  cleanups.push(() => opened.close());
  const tab = opened.page;
  const chunks: string[] = [];
  tab.on('request', (request) => {
    if (HIDDEN_CHUNKS.test(request.url())) chunks.push(request.url());
  });
  await tab.goto(origin.baseUrl + '/', { waitUntil: 'load' });
  await tab.waitForSelector('.onboarding-overlay', WAIT);
  await tab.keyboard.press('Escape');
  await tab.waitForSelector(ROW_SELECTOR, WAIT);
  await tab.waitForSelector('.map-controls-buttons .map-control', WAIT);
  return { tab, chunks, baseUrl: origin.baseUrl };
}

const texts = (tab: Page, selector: string): Promise<string[]> =>
  tab.$$eval(selector, (nodes) => nodes.map((node) => (node.textContent ?? '').trim()));

async function openLayers(tab: Page): Promise<string[]> {
  await tab.click('button[aria-controls="fw-layers-panel"]');
  await tab.waitForSelector('#fw-layers-panel .layers-overlay', { ...WAIT, visible: true });
  return texts(tab, '#fw-layers-panel .layers-option');
}

const LAUNCH_CONTROLS = [
  en.mapControls.home,
  en.mapControls.locate,
  en.layers.toggle,
  en.playback.toggle,
];

it('shows only the launch list on a first visit', async () => {
  const { tab, chunks, baseUrl } = await firstVisit();
  expect(await texts(tab, '.map-controls-buttons .map-control')).toEqual(LAUNCH_CONTROLS);
  const layers = (await openLayers(tab)).join('\n');
  for (const shown of [en.layers.fwi, en.layers.ba, en.layers.wind, en.layers.outlines]) {
    expect(layers).toContain(shown);
  }
  for (const hidden of [en.layers.swaths, en.layers.lightning, en.layers.protectedSites]) {
    expect(layers).not.toContain(hidden);
  }
  expect(await tab.$('#fw-layers-panel .passes-list')).toBeNull();
  expect(await tab.$('.download-menu')).toBeNull();

  await tab.goto(`${baseUrl}/event/${EVENT_ID}`, { waitUntil: 'load' });
  await tab.waitForSelector(EVENT_PAGE_SELECTOR, WAIT);
  expect(await tab.$('.download-menu')).toBeNull();
  // Hidden means not fetched either: a tool nobody can open costs the reader no bytes.
  expect(chunks).toEqual([]);
}, 60_000);

it('shows a hidden tool once the server lists it', async () => {
  const { tab, chunks } = await firstVisit(LAUNCH_TOOLS);
  await tab.waitForSelector('button[aria-controls="fw-measure-panel"]', WAIT);
  await tab.waitForSelector('.download-menu', WAIT);
  expect(await texts(tab, '.map-controls-buttons .map-control')).toEqual([
    ...LAUNCH_CONTROLS,
    en.measure.toggle,
  ]);
  const layers = (await openLayers(tab)).join('\n');
  for (const shown of [en.layers.swaths, en.layers.lightning, en.layers.protectedSites]) {
    expect(layers).toContain(shown);
  }
  await tab.waitForSelector('#fw-layers-panel .passes-list', WAIT);
  // Both names still match the build, so the empty list in the first test means something.
  for (const name of ['measure-control', 'download-menu']) {
    expect(chunks.some((url) => url.includes(`/${name}-`))).toBe(true);
  }
}, 60_000);
