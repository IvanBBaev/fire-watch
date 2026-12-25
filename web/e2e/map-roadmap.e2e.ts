/**
 * CI-7 — the map-roadmap features end to end (TASKS F10–F13), on T1 alone.
 *
 * Same rules as `polling-only.e2e.ts`: the *built* app against the harness origin, the
 * stream never asked for, every wait a polled condition with a deadline, and the same
 * empty page-error allowlist. What each scenario proves is what a reader would see:
 *
 *   1. new signals — an arrival while the tab is hidden puts a badge in the title; back
 *      on the tab, the counter sits in the side panel (not the header) on a map route,
 *      "Show newest" opens the event, and "Mark all seen" clears a second arrival;
 *   2. filters — a period preset and an oblast narrow the list to exactly the rows the
 *      app's own rules predict, survive a reload through the fragment, and survive a
 *      trip to an event page and back (the fragment repair of F12);
 *   3. layers — switching the fire-danger layer on asks the EFFIS proxy for its copy,
 *      shows the day it is for, adds the EFFIS credit and records `ov=` in the fragment;
 *      switching it off takes the credit away again;
 *   4. place search — choosing a settlement moves the camera onto it, as the `map=`
 *      member the map writes after every move shows.
 * Nothing here depends on snapshot fields beyond the ones the fixture already carries.
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import type { Browser, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { DEFAULT_CONFIG } from '../src/core/config.js';
import { createOblastIndex, isRegionsAsset } from '../src/core/filter/oblast-index.js';
import type { OblastIndex } from '../src/core/filter/oblast-index.js';
import { LOCALE_STORAGE_KEY } from '../src/core/i18n/locale.js';
import EN from '../src/core/i18n/en.js';
import { ageWindowHours } from '../src/core/time/age-filter.js';
import {
  EFFIS_BA_FILL_LAYER_ID,
  EFFIS_BA_LINE_LAYER_ID,
  EFFIS_BA_SOURCE_ID,
  EFFIS_FWI_LAYER_ID,
  EFFIS_FWI_SOURCE_ID,
} from '../src/map/effis-overlays.js';
import { parseMapHash } from '../src/map/hash.js';
import { OVERLAY_URLS } from '../src/ui/layers.js';
import { eventPath } from '../src/ui/logic/event-resolution.js';
import { ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from '../src/ui/logic/onboarding.js';
import { launchBrowser } from './harness/browser.js';
import { startEffisOverlayStub } from './harness/effis-overlay-stub.js';
import { startStandInBasemap } from './harness/stand-in-basemap.js';
import { loadFixtureSnapshot, observedWithin } from './harness/fixture.js';
import type { WireFeature, WireSnapshot } from './harness/fixture.js';
import { HARNESS_POLL_INTERVAL_MS, startOrigin } from './harness/origin.js';
import type { HarnessOrigin, OriginOptions } from './harness/origin.js';
import {
  belowFireDefect,
  cornerText,
  enableMapInspection,
  noneOf,
  readMap,
  startLoadableBasemap,
  untilMapLayer,
  untilStyleLoaded,
} from './harness/map-inspect.js';
import { afterPaint, openInstrumentedPage, restorePage, setHidden, until } from './harness/page.js';
import { placeDetails, stepToPlace } from './harness/place-search.js';
import { createWorldClock } from './harness/world-clock.js';
import type { InstrumentedPage, InstrumentedPageOptions } from './harness/page.js';
import { MAP_READY_BUDGETS, REFERENCE_VIEWPORT } from './timing/map-ready-budget.js';

const DIST_DIR = fileURLToPath(new URL('../dist/', import.meta.url));
const OBLASTS_ASSET = new URL('../src/assets/geodata/oblasts.json', import.meta.url);
const SETTLEMENTS_ASSET = new URL('../src/assets/geodata/settlements.json', import.meta.url);

const STORAGE: Readonly<Record<string, string>> = {
  [ONBOARDING_STORAGE_KEY]: ONBOARDING_DONE_VALUE,
  [LOCALE_STORAGE_KEY]: 'en',
};

const ROW_SELECTOR = '.home-list a.event-row';
const EVENT_PAGE_SELECTOR = 'article.page.event-page';
const SIDE_PANEL_COUNTER = '.side-panel .new-signals';

/** The client jitters every delay by ±20 %; two intervals at the worst side. */
const NEXT_POLL_MS = Math.ceil(2 * HARNESS_POLL_INTERVAL_MS * 1.2);

/** Small tiles: this basemap exists to let the map load, not to weigh anything. */
const TINY_BASEMAP = { tileBytes: 1024, tileSize: 256, maxzoom: 14 } as const;

/** See `polling-only.e2e.ts`: the blocked third-party basemap, and nothing else. */
const EXPECTED_CONSOLE_ERRORS: readonly RegExp[] = [
  /Failed to load resource: net::ERR_BLOCKED_BY_CLIENT/,
  /Failed to fetch/,
];

let browser: Browser;
let fixture: WireSnapshot;
let oblasts: OblastIndex;
const cleanups: (() => Promise<void>)[] = [];

interface Booted {
  readonly origin: HarnessOrigin;
  readonly page: InstrumentedPage;
}

interface BootOptions {
  readonly launchTools?: OriginOptions['launchTools'];
  readonly clock?: () => number;
  readonly stallClientConfig?: boolean;
  readonly path?: string;
  readonly page?: (origin: HarnessOrigin) => InstrumentedPageOptions;
  /** Fixture events the origin does not serve until a scenario adds them back. */
  readonly withhold?: readonly string[];
  /** Runs on the opened page before the first navigation (e.g. an opt-in hook). */
  readonly beforeGoto?: (page: Page) => void | Promise<void>;
}

async function boot(options: BootOptions = {}): Promise<Booted> {
  const origin = await startOrigin({
    distDir: DIST_DIR,
    fixture,
    advertiseStaticCopy: false,
    launchTools: options.launchTools ?? [],
    clock: options.clock ?? Date.now,
    stallClientConfig: options.stallClientConfig ?? false,
    staleByMs: 0,
  });
  cleanups.push(() => origin.close());
  origin.setScenario('fresh');
  for (const id of options.withhold ?? []) origin.snapshot.remove(id);
  const page = await openInstrumentedPage(
    browser,
    origin.baseUrl,
    STORAGE,
    options.page?.(origin) ?? {},
  );
  cleanups.push(() => page.close());
  await options.beforeGoto?.(page.page);
  await page.page.goto(origin.baseUrl + (options.path ?? '/'), { waitUntil: 'load' });
  await page.page.waitForSelector(ROW_SELECTOR, { timeout: 15_000 });
  return { origin, page };
}

async function expectQuietPage(page: InstrumentedPage): Promise<void> {
  expect(
    page.consoleErrors.filter((text) => !EXPECTED_CONSOLE_ERRORS.some((re) => re.test(text))),
  ).toEqual([]);
  expect(page.pageErrors).toEqual([]);
  expect(await page.eventSourceCount()).toBe(0);
}

const rowHrefs = async (page: Page): Promise<string[]> =>
  (
    await page.$$eval(ROW_SELECTOR, (rows) => rows.map((row) => row.getAttribute('href') ?? ''))
  ).sort();

async function waitForRows(page: Page, expected: readonly string[], what: string): Promise<void> {
  await until(
    async () => {
      const hrefs = await rowHrefs(page);
      return hrefs.length === expected.length && hrefs.every((href, i) => href === expected[i]);
    },
    { timeoutMs: NEXT_POLL_MS, what },
  );
}

const text = (page: Page, selector: string): Promise<string | null> =>
  page.evaluate((target: string) => {
    const node = document.querySelector(target);
    return node === null ? null : (node.textContent ?? '').trim();
  }, selector);

const hash = (page: Page): Promise<string> => page.evaluate(() => window.location.hash);

function fixtureFeature(id: string): WireFeature {
  const feature = fixture.features.find((candidate) => candidate.id === id);
  if (feature === undefined) throw new Error(`e2e: fixture has no feature ${id}`);
  return feature;
}

/**
 * An arrival observed at the instant it is served: the origin re-anchors every stamp so
 * that `generated_at` is its clock, so stamping both observations with the fixture's
 * `generated_at` makes them "now" — later than the floor the page set when it booted.
 * `id` defaults to a fixture event's own (one withheld at boot), whose detections file
 * the build ships — an event page for an unknown id would log its 404.
 */
function freshArrival(from: string, id = from): WireFeature {
  const base = fixtureFeature(from);
  return {
    ...base,
    id,
    properties: {
      ...base.properties,
      id,
      status: 'active',
      merged_into: null,
      first_observed_at: fixture.generated_at,
      last_observed_at: fixture.generated_at,
      place_name_bg: 'Тестово',
      place_name_en: 'Testovo',
    },
  };
}

/**
 * Toggle the fire-danger checkbox, found by its label so that layers other work adds to
 * the panel do not move it. A real click on the input, as a reader's would be.
 */
async function clickFwi(page: Page): Promise<void> {
  await clickLayerOption(page, EN.layers.fwi);
}

/** Toggle the Layers-panel checkbox whose label is exactly `label`, with a real click. */
async function clickLayerOption(page: Page, label: string): Promise<void> {
  const index = await page.$$eval(
    '#fw-layers-panel label.layers-option',
    (options, wanted) =>
      options.findIndex((option) => (option.textContent ?? '').trim() === wanted),
    label,
  );
  if (index < 0) throw new Error(`e2e: no "${label}" checkbox in the layers panel`);
  const inputs = await page.$$('#fw-layers-panel label.layers-option input');
  const input = inputs[index];
  if (input === undefined) throw new Error(`e2e: the "${label}" label has no input`);
  await input.click();
}

/** Rows the list should show for a window and an oblast, by the app's own region index. */
function expectedRows(origin: HarnessOrigin, windowHours: number, oblast: number | null): string[] {
  const now = Date.now();
  const served = origin.servedSnapshot(now);
  const inWindow = new Set(observedWithin(served, now, windowHours * 3_600_000));
  return served.features
    .filter((feature) => inWindow.has(feature.id))
    .filter((feature) => {
      if (oblast === null) return true;
      const [lon, lat] = feature.geometry.coordinates;
      return oblasts.regionAt(lon, lat) === oblast;
    })
    .map((feature) => eventPath(feature.id))
    .sort();
}

beforeAll(async () => {
  fixture = await loadFixtureSnapshot();
  const asset: unknown = JSON.parse(await readFile(OBLASTS_ASSET, 'utf8'));
  if (!isRegionsAsset(asset)) throw new Error('e2e: malformed oblasts asset');
  oblasts = createOblastIndex(asset);
  browser = await launchBrowser();
});

afterAll(async () => {
  await browser.close();
});

afterEach(async () => {
  while (cleanups.length > 0) {
    const cleanup = cleanups.pop();
    if (cleanup !== undefined) await cleanup();
  }
});

describe('CI-7 map roadmap (F10–F13)', () => {
  it('keeps replay time visible when closed and restores live outlines only on exit', async () => {
    const loadable = await startLoadableBasemap();
    cleanups.push(() => loadable.basemap.close());
    const { page } = await boot({
      path: '/#ov=outlines',
      launchTools: ['measure', 'passes', 'lightning'],
      page: () => loadable.pageOptions,
      beforeGoto: enableMapInspection,
    });
    const tab = page.page;
    const toggle = 'button[aria-controls="fw-playback-panel"]';
    const outlines = 'estimated-outlines-line';
    await untilMapLayer(tab, 15_000, outlines, 'the live outline layer');
    const measure = 'button[aria-controls="fw-measure-panel"]';
    const nearest = '#fw-measure-panel input[value="nearest"]';
    await tab.focus(measure);
    await tab.keyboard.press('Enter');
    await tab.waitForSelector(nearest, { visible: true });
    await tab.click(nearest);
    await tab.click('#fw-measure-panel .measure-actions button');
    const liveResult = await text(tab, '#fw-measure-panel .measure-result');
    expect(await tab.$(nearest + ':checked:enabled')).not.toBeNull();
    await tab.focus(nearest);
    await tab.keyboard.press('Escape');
    expect(await tab.$(measure + ':focus[aria-expanded="false"]')).not.toBeNull();
    await tab.click(toggle);
    const range = '#fw-playback-panel input[type="radio"]';
    await tab.waitForSelector(range, { visible: true });
    await tab.click(range);
    const slider = '#fw-playback-panel .playback-slider';
    await tab.waitForSelector(slider, { visible: true });
    await tab.focus(slider);
    await tab.keyboard.press('ArrowLeft');
    const time = await tab.$eval(slider, (el) => el.getAttribute('aria-valuetext'));
    expect(time).toBeTruthy();
    await tab.click(measure);
    await tab.waitForSelector('#fw-measure-panel .measure-actions', { visible: true });
    expect(await tab.$(nearest + ':disabled:not(:checked)')).not.toBeNull();
    expect(await tab.$('#fw-measure-panel input[value="distance"]:enabled:checked')).not.toBeNull();
    expect(await tab.$('#fw-measure-panel input[value="area"]:enabled')).not.toBeNull();
    expect(await text(tab, '#fw-measure-panel .measure-result')).not.toBe(liveResult);
    expect(await tab.$(toggle + '[aria-expanded="false"][aria-pressed="true"]')).not.toBeNull();
    expect(await text(tab, '.playback-strip')).toContain(time);
    await tab.click(toggle);
    await tab.waitForSelector(slider, { visible: true });
    expect(await tab.$(measure + '[aria-expanded="false"]')).not.toBeNull();
    expect(await tab.$eval(slider, (el) => el.getAttribute('aria-valuetext'))).toBe(time);
    await tab.focus(slider);
    await tab.keyboard.press('Escape');
    expect(
      await tab.$(toggle + ':focus[aria-expanded="false"][aria-pressed="true"]'),
    ).not.toBeNull();
    expect(await text(tab, '.playback-strip')).toContain(time);
    expect(await tab.$('.playback-strip time[datetime]')).not.toBeNull();
    await tab.click('button[aria-controls="fw-layers-panel"]');
    await tab.waitForSelector('#fw-layers-panel input:disabled', { visible: true });
    expect(await tab.$$('#fw-layers-panel input:disabled')).toHaveLength(3);
    await until(
      async () => {
        const layers = (await readMap(tab))?.layers;
        return layers?.includes('fire-playback') === true && !layers.includes(outlines);
      },
      { timeoutMs: 10_000, what: 'replay without live outlines' },
    );
    await tab.focus('#fw-layers-panel input:enabled');
    await tab.keyboard.press('Escape');
    expect(
      await tab.$('button[aria-controls="fw-layers-panel"]:focus[aria-expanded="false"]'),
    ).not.toBeNull();
    await tab.click('.playback-strip button');
    await until(
      async () => {
        const layers = (await readMap(tab))?.layers;
        return layers?.includes(outlines) === true && !layers.includes('fire-playback');
      },
      { timeoutMs: 10_000, what: 'restored live outlines' },
    );
    expect(await tab.$('.playback-strip')).toBeNull();
    expect(await tab.$(toggle + '[aria-pressed="false"]')).not.toBeNull();
    await tab.click(measure);
    await tab.waitForSelector(nearest + ':enabled', { visible: true });
    await tab.click(nearest);
    expect(await text(tab, '#fw-measure-panel .measure-result')).toBe(liveResult);
    await expectQuietPage(page);
  });

  it('renders within the 4G budget when the client-config body stalls', async () => {
    const loadable = await startLoadableBasemap();
    cleanups.push(() => loadable.basemap.close());
    const warnings: string[] = [];
    let configReads = 0;
    const { page } = await boot({
      stallClientConfig: true,
      page: () => ({ ...loadable.pageOptions, viewport: REFERENCE_VIEWPORT }),
      beforeGoto: (tab) => {
        tab.on('request', (request) => {
          if (new URL(request.url()).pathname === DEFAULT_CONFIG.clientConfigUrl) configReads += 1;
        });
        tab.on('console', (message) => {
          if (message.type() === 'warn' && message.text().includes('Client config unavailable')) {
            warnings.push(message.text());
          }
        });
      },
    });
    const budget = MAP_READY_BUDGETS.find((entry) => entry.id === '4g');
    if (!budget) throw new Error('Missing 4G map-ready budget');
    await page.page.waitForFunction(() => performance.getEntriesByName('fw:map-ready').length > 0, {
      timeout: budget.budgetMs,
    });
    const ready = await page.page.evaluate(
      () => performance.getEntriesByName('fw:map-ready')[0]?.startTime,
    );
    expect(ready).toBeLessThanOrEqual(budget.budgetMs);
    expect(warnings).toHaveLength(1);
    expect(configReads).toBe(1);
    await expectQuietPage(page);
  });

  it('counts new signals in the side panel, badges the hidden tab, shows and clears', async () => {
    // The first arrival is opened, so it is a real fixture event, withheld until then.
    const opened = 'fw-2026-b2n5c';
    const { origin, page } = await boot({
      withhold: [opened],
      beforeGoto: (tab) =>
        tab.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]),
    });
    const count = () => text(page.page, `${SIDE_PANEL_COUNTER} .new-signals-count`);
    const marker = `${ROW_SELECTOR}[href="${eventPath(opened)}"] .event-row-new`;
    expect(await page.page.$('.event-row-new')).toBeNull();
    const baseTitle = await page.page.title();
    // A first visit is quiet: everything already on the map counts as seen.
    expect(await count()).toBe('');
    // On a map route the counter lives in the side panel, not the header (CI-7 header rule).
    expect(await page.page.$('header .new-signals')).toBeNull();

    // Away from the tab, an arrival reaches the title by polling alone.
    await setHidden(page.page, true);
    origin.snapshot.add(freshArrival(opened));
    await until(async () => (await page.page.title()) === `(1) ${baseTitle}`, {
      timeoutMs: NEXT_POLL_MS,
      what: 'the title badge for one new signal',
    });

    // A later pagehide for the same absence must not acknowledge background arrivals.
    await page.page.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
    );
    expect(await page.page.title()).toBe(`(1) ${baseTitle}`);

    await restorePage(page.page, 'visible');
    expect(await page.page.title()).toBe(baseTitle);
    await setHidden(page.page, false);
    expect(await count()).toBe(EN.newSignals.count(1));

    await page.page.waitForSelector(marker, { visible: true, timeout: 5_000 });
    expect(await text(page.page, marker)).toBe(EN.newSignals.regionLabel);
    expect(await page.page.$eval(marker, (node) => getComputedStyle(node).animationName)).toBe(
      'none',
    );

    // "Show newest" opens the event, and seeing it clears the counter.
    await page.page.click(`${SIDE_PANEL_COUNTER} .new-signals-show`);
    await page.page.waitForSelector(EVENT_PAGE_SELECTOR, { timeout: 5_000 });
    expect(await page.page.evaluate(() => window.location.pathname)).toBe(eventPath(opened));
    await until(async () => (await count()) === '', {
      timeoutMs: 5_000,
      what: 'the counter cleared by Show newest',
    });

    // Growth of the open event is still unread while the reader is away.
    await setHidden(page.page, true);
    const growth = freshArrival(opened);
    origin.snapshot.remove(opened);
    origin.snapshot.add({
      ...growth,
      properties: { ...growth.properties, detection_count: growth.properties.detection_count + 1 },
    });
    origin.snapshot.add(freshArrival('fw-2026-x4k6m', 'fw-2026-e2e1b'));
    await until(async () => (await count()) === EN.newSignals.count(2), {
      timeoutMs: NEXT_POLL_MS,
      what: 'the open event update and a new arrival while hidden',
    });
    await restorePage(page.page, 'hidden');
    // Let the counter's post-render effect run before checking the badge.
    await afterPaint(page.page);
    expect(await page.page.title()).toBe(`(2) ${baseTitle}`);
    await setHidden(page.page, false);
    // Returning acknowledges only the open event. Clear the other without opening it.
    await until(async () => (await count()) === EN.newSignals.count(1), {
      timeoutMs: NEXT_POLL_MS,
      what: 'the counter for the second arrival',
    });
    await page.page.click(`${SIDE_PANEL_COUNTER} .new-signals-clear`);
    await until(async () => (await count()) === '', {
      timeoutMs: 5_000,
      what: 'the counter cleared by Mark all seen',
    });
    expect(await page.page.$(`${SIDE_PANEL_COUNTER} .new-signals-show`)).toBeNull();
    expect(await page.page.$('.event-row-new')).toBeNull();

    await expectQuietPage(page);
  });

  it('refreshes the open event’s sensor details when its sequence changes', async () => {
    const id = 'fw-2026-q7f3d';
    const { origin, page } = await boot();
    await page.page.click(`${ROW_SELECTOR}[href="${eventPath(id)}"]`);
    await page.page.waitForSelector('.sensor-list', { timeout: 10000 });
    // A changed snapshot invalidates even a successful detail response. Simulate
    // a local outage to make retaining the previous sensors observable.
    await page.page.evaluate((eventId) => {
      const original = window.fetch.bind(window);
      window.fetch = (input, init) =>
        input === `/fixtures/detections/${eventId}.json`
          ? Promise.resolve(new Response(null, { status: 503 }))
          : original(input, init);
    }, id);
    origin.snapshot.bump(id, { status: 'signal_weakening' });
    await page.page.waitForFunction(
      (message) =>
        Array.from(document.querySelectorAll('.event-note')).some(
          (node) => node.textContent === message,
        ),
      { timeout: NEXT_POLL_MS },
      EN.eventDetail.detailUnavailable,
    );
    expect(await page.page.$('.sensor-list')).toBeNull();
    await expectQuietPage(page);
  });

  it('narrows the list by period and oblast, through a reload and an event page', async () => {
    const { origin, page } = await boot();
    const sixHours = ageWindowHours('6h');
    const allDay = ageWindowHours('24h');
    if (sixHours === null || allDay === null) throw new Error('e2e: bounded windows expected');

    const [lon, lat] = fixtureFeature('fw-2026-q7f3d').geometry.coordinates;
    const oblast = oblasts.regionAt(lon, lat);
    if (oblast === null) throw new Error('e2e: q7f3d must lie in an oblast');

    // Each step must actually cut, or the assertion proves nothing.
    const daily = expectedRows(origin, allDay, null);
    const sixHourly = expectedRows(origin, sixHours, null);
    const regional = expectedRows(origin, sixHours, oblast);
    expect(sixHourly.length).toBeLessThan(daily.length);
    expect(regional.length).toBeGreaterThan(0);
    expect(regional.length).toBeLessThan(sixHourly.length);

    await waitForRows(page.page, daily, 'the default 24 h rows');
    await page.page.select('#filter-window', '6h');
    await waitForRows(page.page, sixHourly, 'the 6 h rows');
    // The oblast options exist once the region index has loaded.
    await page.page.waitForSelector(`#filter-region option[value="${String(oblast)}"]`, {
      timeout: 5_000,
    });
    await page.page.select('#filter-region', String(oblast));
    await waitForRows(page.page, regional, 'the 6 h rows in one oblast');
    await until(
      async () => {
        const current = await hash(page.page);
        return current.includes('t=6h') && current.includes(`r=${String(oblast)}`);
      },
      { timeoutMs: 5_000, what: 'the filters in the fragment' },
    );

    // A reload reads them back from the fragment.
    await page.page.reload({ waitUntil: 'load' });
    await page.page.waitForSelector(ROW_SELECTOR, { timeout: 15_000 });
    await waitForRows(page.page, expectedRows(origin, sixHours, oblast), 'the rows after reload');
    expect(await page.page.$eval('#filter-window', (el) => (el as HTMLSelectElement).value)).toBe(
      '6h',
    );
    expect(await page.page.$eval('#filter-region', (el) => (el as HTMLSelectElement).value)).toBe(
      String(oblast),
    );

    // Out to an event page and back: the fragment keeps the filters both ways (F12).
    const [first] = await rowHrefs(page.page);
    if (first === undefined) throw new Error('e2e: no filtered row to open');
    await page.page.click(`${ROW_SELECTOR}[href="${first}"]`);
    await page.page.waitForSelector(EVENT_PAGE_SELECTOR, { timeout: 5_000 });
    await until(
      async () => {
        const current = await hash(page.page);
        return current.includes('t=6h') && current.includes(`r=${String(oblast)}`);
      },
      { timeoutMs: 5_000, what: 'the filters kept in the event page fragment' },
    );
    await page.page.goBack();
    await page.page.waitForSelector(ROW_SELECTOR, { timeout: 5_000 });
    await waitForRows(page.page, expectedRows(origin, sixHours, oblast), 'the rows after Back');

    await expectQuietPage(page);
  });

  it('asks the EFFIS proxy for fire danger, credits EFFIS and records the choice', async () => {
    const stub = await startEffisOverlayStub();
    cleanups.push(() => stub.close());
    const { page } = await boot({
      page: (origin) => ({
        extraOrigins: [stub.baseUrl],
        rewrite: stub.rewriteFor(origin.baseUrl),
      }),
    });

    const toggle = 'button.map-control[aria-controls="fw-layers-panel"]';
    await page.page.waitForSelector(toggle, { timeout: 15_000 });
    // The closed disclosure must have an accessible target without loading the options.
    expect(await page.page.$('#fw-layers-panel[hidden]')).not.toBeNull();
    expect(await page.page.$('#fw-layers-panel .layers-option')).toBeNull();
    await page.page.click(toggle);
    await page.page.waitForSelector('#fw-layers-panel:not([hidden])', { timeout: 5_000 });
    expect(await page.page.$('#fw-layers-panel .layers-credit')).toBeNull();

    await clickFwi(page.page);

    await until(() => stub.requests.includes(OVERLAY_URLS.fwi), {
      timeoutMs: 5_000,
      what: 'the FWI request at the proxy',
    });
    await until(
      async () =>
        ((await text(page.page, '#fw-layers-panel .layers-status')) ?? '').startsWith('For '),
      { timeoutMs: 5_000, what: 'the valid-for day in the panel' },
    );
    const credit = await text(page.page, '#fw-layers-panel .layers-credit');
    expect(credit).toContain('European Forest Fire Information System (EFFIS)');
    expect(await hash(page.page)).toContain('ov=fwi');

    await clickFwi(page.page);
    await until(async () => (await page.page.$('#fw-layers-panel .layers-credit')) === null, {
      timeoutMs: 5_000,
      what: 'the EFFIS credit gone with the layer',
    });
    expect(await hash(page.page)).not.toContain('ov=');

    await expectQuietPage(page);
  });

  it('draws both EFFIS overlays on the real map below the fire layers, crediting EFFIS', async () => {
    const stub = await startEffisOverlayStub();
    cleanups.push(() => stub.close());
    const loadable = await startLoadableBasemap();
    cleanups.push(() => loadable.basemap.close());
    const world = createWorldClock();
    const { page } = await boot({
      clock: world.now,
      page: (harness) => ({
        warpClock: true,
        extraOrigins: [stub.baseUrl, ...loadable.pageOptions.extraOrigins],
        rewrite: { ...stub.rewriteFor(harness.baseUrl), ...loadable.pageOptions.rewrite },
      }),
      beforeGoto: enableMapInspection,
    });
    const loaded = await untilStyleLoaded(page.page, 20_000);
    expect(loaded.sources).not.toContain(EFFIS_FWI_SOURCE_ID);
    expect(loaded.sources).not.toContain(EFFIS_BA_SOURCE_ID);
    const effisMark = 'EFFIS';
    expect(await cornerText(page.page)).not.toContain(effisMark);

    const toggle = 'button.map-control[aria-controls="fw-layers-panel"]';
    await page.page.waitForSelector(toggle, { timeout: 15_000 });
    await page.page.click(toggle);
    await page.page.waitForSelector('#fw-layers-panel:not([hidden])', { timeout: 5_000 });

    // Fire danger: an image source, which carries no attribution in MapLibre — so the
    // EFFIS credit is the panel's, and the corner stays without it (`effis-overlays.ts`).
    await clickFwi(page.page);
    await until(
      async () => {
        const read = await readMap(page.page);
        return read !== null && belowFireDefect(read, [EFFIS_FWI_LAYER_ID]) === null;
      },
      { timeoutMs: 10_000, what: 'the FWI layer in the style, below the fire layers' },
    );
    expect(await text(page.page, '#fw-layers-panel .layers-credit')).toContain(
      'European Forest Fire Information System (EFFIS)',
    );
    expect(await cornerText(page.page)).not.toContain(effisMark);
    await clickFwi(page.page);
    await until(
      async () => {
        const read = await readMap(page.page);
        return read !== null && read.styleLoaded && noneOf(read, [EFFIS_FWI_LAYER_ID]);
      },
      { timeoutMs: 10_000, what: 'the FWI layer gone from the style' },
    );

    // Burnt areas: the credit rides on the source, so the corner carries it while drawn.
    const baLayers = [EFFIS_BA_FILL_LAYER_ID, EFFIS_BA_LINE_LAYER_ID];
    await clickLayerOption(page.page, EN.layers.ba);
    await until(() => stub.requests.includes(OVERLAY_URLS.ba), {
      timeoutMs: 5_000,
      what: 'the burnt-area request at the proxy',
    });
    await until(
      async () => {
        const read = await readMap(page.page);
        return read !== null && belowFireDefect(read, baLayers) === null;
      },
      { timeoutMs: 10_000, what: 'the burnt-area layers in the style, below the fire layers' },
    );
    await until(async () => (await cornerText(page.page)).includes(effisMark), {
      timeoutMs: 10_000,
      what: 'the EFFIS credit in the map corner',
    });
    await clickLayerOption(page.page, EN.layers.ba);
    await until(
      async () => {
        const read = await readMap(page.page);
        return read !== null && read.styleLoaded && noneOf(read, baLayers);
      },
      { timeoutMs: 10_000, what: 'the burnt-area layers gone from the style' },
    );
    await until(async () => !(await cornerText(page.page)).includes(effisMark), {
      timeoutMs: 10_000,
      what: 'the EFFIS credit gone from the map corner',
    });

    // Expire both copies off-screen and fail their next requests locally.
    world.advance(16 * 60_000);
    await page.setClockOffset(world.offsetMs());
    await page.page.evaluate(({ fwi, ba }) => {
      const original = window.fetch.bind(window);
      window.fetch = (input, init) =>
        input === fwi || input === ba
          ? Promise.resolve(new Response(null, { status: 503 }))
          : original(input, init);
    }, OVERLAY_URLS);
    await clickFwi(page.page);
    await clickLayerOption(page.page, EN.layers.ba);
    await page.page.waitForFunction(
      (message) =>
        Array.from(document.querySelectorAll('#fw-layers-panel .layers-status')).filter((node) =>
          node.textContent?.includes(message),
        ).length === 2,
      { timeout: 10_000 },
      EN.layers.unavailable,
    );
    await until(
      async () => {
        const read = await readMap(page.page);
        return (
          read !== null &&
          read.styleLoaded &&
          noneOf(read, [EFFIS_FWI_LAYER_ID, ...baLayers]) &&
          !read.sources.includes(EFFIS_FWI_SOURCE_ID) &&
          !read.sources.includes(EFFIS_BA_SOURCE_ID) &&
          !(await cornerText(page.page)).includes(effisMark)
        );
      },
      { timeoutMs: 10_000, what: 'the unavailable EFFIS copies and source credit removed' },
    );

    // Both stand-ins answer in the harness: nothing blocked, an empty allowlist.
    expect(page.blocked).toEqual([]);
    expect(page.consoleErrors).toEqual([]);
    expect(page.pageErrors).toEqual([]);
  });

  it('distinguishes identical place search labels within the same oblast', async () => {
    const { page } = await boot({
      beforeGoto: (tab) => tab.setViewport({ width: 360, height: 640, deviceScaleFactor: 1 }),
    });
    const tab = page.page;
    await tab.type('#place-search-input', 'Iskar');
    const details = await placeDetails(tab, 'Iskar', 3);
    expect(details).toContain('Искър · Pleven · 43.6710, 24.4520');
    expect(details).toContain('Искър · Pleven · 43.4600, 24.2570');
    expect(details).toContain('Искър · Varna');
    await tab.$eval('input#place-search-input', (node) => node.select());
    await tab.type('#place-search-input', 'Щ');
    await tab.waitForSelector('.place-search-option', { hidden: true, timeout: 5000 });
    await tab.$eval('input#place-search-input', (node) => node.select());
    await tab.type('#place-search-input', 'Izgrev');
    const matches = await placeDetails(tab, 'Izgrev', 10);
    expect(matches[8]).toBe('Изгрев · Shumen');
    expect(matches[9]).toBe('Izgrev · Blagoevgrad');
    await stepToPlace(tab, 9, 'ArrowUp');
    await expectQuietPage(page);
  });

  it('keeps the active settlement visible and ignores dismissed suggestions', async () => {
    const { page } = await boot({
      page: () => ({ denyWebGl: true }),
      beforeGoto: (tab) => tab.setViewport({ width: 360, height: 640, deviceScaleFactor: 1 }),
    });
    const tab = page.page;
    const input = '#place-search-input';
    const list = '#place-search-results';
    await tab.focus(input);
    const countVisible = () =>
      tab.$eval('.place-search-status', (node) => getComputedStyle(node).visibility === 'visible');
    await tab.type(input, 'ka');
    await tab.waitForSelector(list + '-7', { timeout: 5000 });
    expect(await tab.$eval(list, (node) => node.scrollHeight > node.clientHeight)).toBe(true);
    await stepToPlace(tab, 7, 'ArrowUp');
    await stepToPlace(tab, 0);
    await stepToPlace(tab, 1);
    expect(await countVisible()).toBe(true);
    await tab.keyboard.press('Tab');
    expect(await countVisible()).toBe(false);
    await tab.focus(input);
    await tab.keyboard.press('Enter');
    expect(await tab.$eval('input#place-search-input', (node) => node.value)).toBe('ka');
    await stepToPlace(tab, 0);
    await tab.keyboard.press('Escape');
    expect(await countVisible()).toBe(false);
    await tab.keyboard.press('Enter');
    expect(await tab.$eval('input#place-search-input', (node) => node.value)).toBe('ka');
    await stepToPlace(tab, 0);
    const name = await tab.$eval(list + '-0 .place-search-name', (node) => node.textContent);
    // Assistive technology may dispatch a click without any mouse events.
    await tab.$eval('li#place-search-results-0', (node) => node.click());
    expect(await tab.$eval('input#place-search-input', (node) => node.value)).toBe(name);
    expect(await tab.$eval(input, (node) => node.getAttribute('aria-expanded'))).toBe('false');
    expect(await countVisible()).toBe(false);
    expect(page.pageErrors).toEqual([]);
    expect(await page.eventSourceCount()).toBe(0);
  });

  it('keeps coordinates working after a malformed place download and retries on focus', async () => {
    const { page } = await boot();
    await page.page.evaluate(() => {
      const original = window.fetch.bind(window);
      window.fetch = (input, init) => {
        if (typeof input === 'string' && input.includes('/settlements-')) {
          window.fetch = original;
          return Promise.resolve(
            Response.json({
              v: 1,
              source: 'test',
              scale: 1000,
              places: [['Plovdiv', 42150, 24750, 29, 1]],
            }),
          );
        }
        return original(input, init);
      };
    });
    const input = '#place-search-input';
    await page.page.click(input);
    await page.page.type(input, 'Plovdiv');
    await page.page.waitForFunction(
      (message) => document.querySelector('.place-search-status')?.textContent === message,
      { timeout: 5000 },
      EN.search.failed,
    );
    expect(await page.page.$('.place-search-option')).toBeNull();
    for (const [query, expected] of [
      ['42.15, 24.75', '42.1500, 24.7500'],
      ['42,19, 24,76', '42.1900, 24.7600'],
    ] as const) {
      await page.page.$eval('input#place-search-input', (node) => node.select());
      await page.page.type(input, query);
      await until(
        async () => ((await text(page.page, '.place-search-option')) ?? '').includes(expected),
        { timeoutMs: 5000, what: 'coordinate search without settlement data' },
      );
    }
    await page.page.$eval('input#place-search-input', (node) => node.select());
    await page.page.type(input, 'Plovdiv');
    expect(await text(page.page, '.place-search-status')).toBe(EN.search.failed);
    await page.page.keyboard.press('Tab');
    await page.page.click(input);
    await until(
      async () => ((await text(page.page, '.place-search-option')) ?? '').startsWith('Plovdiv'),
      { timeoutMs: 5000, what: 'settlement suggestions after retry without retyping' },
    );
    await expectQuietPage(page);
  });

  it('moves the camera onto a settlement chosen in place search', async () => {
    const gazetteer = JSON.parse(await readFile(SETTLEMENTS_ASSET, 'utf8')) as {
      readonly scale: number;
      readonly places: readonly (readonly [string, number, number, number, number])[];
    };
    const plovdiv = gazetteer.places.find((place) => place[0] === 'Пловдив');
    if (plovdiv === undefined) throw new Error('e2e: the gazetteer has no Plovdiv');
    const target = { lat: plovdiv[1] / gazetteer.scale, lon: plovdiv[2] / gazetteer.scale };

    // The camera only moves once the map has a style: without a basemap MapLibre never
    // finishes loading and a fly-to has nothing to animate. The local stand-in supplies
    // one, as it does for the map-ready gate.
    const basemap = await startStandInBasemap(TINY_BASEMAP);
    cleanups.push(() => basemap.close());
    const { page } = await boot({
      page: () => ({
        extraOrigins: [basemap.baseUrl],
        rewrite: Object.fromEntries(
          Object.values(DEFAULT_CONFIG.basemapStyleUrl).map((url) => [url, basemap.styleUrl]),
        ),
      }),
    });
    await page.page.click('#place-search-input');
    // Minutes without degrees must not create a coordinate option. A valid
    // Cyrillic DMS pair should show the exact decimal target before navigation.
    await page.page.type('#place-search-input', '42′N 23′E');
    await page.page.waitForFunction(
      (message) => document.querySelector('.place-search-status')?.textContent === message,
      { timeout: 5000 },
      EN.search.noResults,
    );
    expect(await page.page.$('.place-search-option')).toBeNull();
    await page.page.$eval('input#place-search-input', (input) => input.select());
    await page.page.type('#place-search-input', '42°30′С 23°15′И');
    await until(
      async () =>
        ((await text(page.page, '.place-search-option')) ?? '').includes('42.5000, 23.2500'),
      { timeoutMs: 5000, what: 'the DMS target in decimal degrees' },
    );
    await page.page.$eval('input#place-search-input', (input) => input.select());
    await page.page.type('#place-search-input', 'Plovdiv');
    await until(
      async () =>
        ((await text(page.page, '.place-search-results .place-search-option')) ?? '').startsWith(
          'Plovdiv',
        ),
      { timeoutMs: 5_000, what: 'Plovdiv as the first suggestion' },
    );
    await page.page.keyboard.press('Enter');

    await until(
      async () => {
        const camera = parseMapHash(await hash(page.page));
        return (
          camera !== null &&
          Math.abs(camera.lat - target.lat) < 0.01 &&
          Math.abs(camera.lon - target.lon) < 0.01 &&
          camera.zoom >= 11.5
        );
      },
      { timeoutMs: 10_000, what: 'the camera over Plovdiv' },
    );

    await expectQuietPage(page);
  });
});
