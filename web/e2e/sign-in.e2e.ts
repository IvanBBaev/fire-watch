/**
 * TASKS I1 — sign-in by email link, in a real browser against the built app.
 *
 * What this proves, in the order a link is used:
 *
 *   1. **The token leaves the URL before anything else happens.** An init script records
 *      `location.href` at every `history.replaceState` and every `fetch` call. The first
 *      `fetch` of the document — and every one after it — sees a URL with no token in it.
 *   2. **It is sent to exactly one place:** the JSON body of `POST /api/v1/auth/continue`,
 *      and only after the reader presses Continue (C2 — scanners prefetch links). No
 *      other request carries it anywhere — URL, header or body — and no `Referer` does.
 *   3. **The auth calls are same-origin and pass the server's CSRF check:** each carries
 *      an `Origin` equal to the page's own (a `no-referrer` policy would have made it
 *      `null`, which the server refuses).
 *   4. **It is never logged:** no console message of any level contains it.
 *   5. **Auth off is absence, not an error:** where the routes answer 404, Settings has no
 *      account section, no banner appears, and the pages say "not available" in one line.
 *
 * The harness origin (`harness/origin.ts`) serves no auth routes, and this file does not
 * change it: a small proxy in front of it answers `/api/v1/auth/*` the way the server's
 * `auth-route.ts` does, and passes everything else through. The proxy is the page's
 * origin, so it sees — and logs — every request the page makes. Its problem documents
 * carry the same `code` members the server's do, because that — not the title — is what
 * the page reads.
 *
 * Load. Every deadline is an idle-host bound times the shared load margin
 * (`harness/load-margin.ts`, `FIRE_WATCH_E2E_LOAD_MARGIN`): on a loaded host the page, the
 * CDP round trips and the two local servers all run late while the client behaves the
 * same. A deadline only says how long to wait before calling the page broken; every
 * assertion is on what the page showed and sent, which load does not change.
 */

import { fileURLToPath } from 'node:url';

import type { Browser } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { LOCALE_STORAGE_KEY } from '../src/core/i18n/locale.js';
import en from '../src/core/i18n/en.js';
import { ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from '../src/ui/logic/onboarding.js';
import {
  AUTH_PREFIX,
  ACCOUNT_PATH,
  REQUEST_EMAIL_PATH,
  CONFIRM_EMAIL_PATH,
  EXPORT_PATH,
  TEST_ZONE,
  startAuthProxy,
} from './harness/auth-proxy.js';
import type { AuthMode, ProxiedRequest, AuthProxy } from './harness/auth-proxy.js';
import { launchBrowser } from './harness/browser.js';
import { loadFixtureSnapshot } from './harness/fixture.js';
import type { WireSnapshot } from './harness/fixture.js';
import { within } from './harness/load-margin.js';
import { startOrigin } from './harness/origin.js';
import type { InstrumentedPage } from './harness/page.js';
import { openInstrumentedPage, until } from './harness/page.js';

const DIST_DIR = fileURLToPath(new URL('../dist/', import.meta.url));

const STORAGE: Readonly<Record<string, string>> = {
  [ONBOARDING_STORAGE_KEY]: ONBOARDING_DONE_VALUE,
  [LOCALE_STORAGE_KEY]: 'en',
};

/** A token of the shape the server issues: 32 random bytes, base64url, 43 characters. */
const TOKEN = 'Zm9yLWUyZS1vbmx5LW5vdC1hLXJlYWwtdG9rZW4tX0';

const READY = '.auth-page[data-ready]';

/**
 * How long one page step may take on an idle host: a cold load of the built app, or the
 * page's reaction to one click or one answer.
 */
const PAGE_BOUND_MS = 15_000;
/** A whole scenario on an idle host: the e2e project's default test budget. */
const SCENARIO_BOUND_MS = 60_000;
/** Every scenario's deadline, scaled like its steps. */
const SCENARIO = { timeout: within(SCENARIO_BOUND_MS) } as const;
const BANNER_SELECTOR = '.fw-banner[role="status"]';
/** What the init script records, in call order. */
interface PageEvent {
  readonly kind: 'replaceState' | 'fetch';
  /** `location.href` at the moment of the call. */
  readonly href: string;
  readonly target: string;
}

const EVENT_LOG_KEY = '__fireWatchE2eAuthLog';

let fixture: WireSnapshot;
let browser: Browser;
const cleanups: (() => Promise<void>)[] = [];

beforeAll(async () => {
  fixture = await loadFixtureSnapshot();
  browser = await launchBrowser({ longestPageWaitMs: within(PAGE_BOUND_MS) });
}, 120_000);

afterAll(async () => {
  await browser.close();
});

afterEach(async () => {
  while (cleanups.length > 0) {
    const cleanup = cleanups.pop();
    if (cleanup !== undefined) await cleanup();
  }
});

interface Session {
  readonly proxy: AuthProxy;
  readonly page: InstrumentedPage;
  /** Every console message, any level. */
  readonly console: readonly string[];
  events(): Promise<readonly PageEvent[]>;
}

async function open(mode: AuthMode): Promise<Session> {
  const origin = await startOrigin({
    distDir: DIST_DIR,
    fixture,
    advertiseStaticCopy: false,
    staleByMs: 0,
  });
  cleanups.push(() => origin.close());
  origin.setScenario('fresh');
  const proxy = await startAuthProxy(origin.baseUrl);
  cleanups.push(() => proxy.close());
  proxy.setMode(mode);

  const page = await openInstrumentedPage(browser, proxy.baseUrl, STORAGE);
  cleanups.push(() => page.close());
  const consoleLines: string[] = [];
  page.page.on('console', (message) => {
    consoleLines.push(message.text());
  });
  await page.page.evaluateOnNewDocument((key: string) => {
    const log: { kind: string; href: string; target: string }[] = [];
    Reflect.set(window, key, log);
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const target = input instanceof Request ? input.url : String(input);
      log.push({ kind: 'fetch', href: location.href, target });
      return nativeFetch(input, init);
    };
    const nativeReplace = history.replaceState.bind(history);
    history.replaceState = (data: unknown, unused: string, url?: string | URL | null) => {
      log.push({ kind: 'replaceState', href: location.href, target: String(url) });
      nativeReplace(data, unused, url);
    };
  }, EVENT_LOG_KEY);

  return {
    proxy,
    page,
    console: consoleLines,
    events: () =>
      page.page.evaluate((key: string) => Reflect.get(window, key) as PageEvent[], EVENT_LOG_KEY),
  };
}

function authRequests(proxy: AuthProxy, name: 'link' | 'continue' | 'logout'): ProxiedRequest[] {
  return proxy.requests.filter((r) => r.url === `${AUTH_PREFIX}${name}`);
}

/** Every place a request could carry the token: its URL, any header, its body. */
function carriesToken(request: ProxiedRequest): boolean {
  return (
    request.url.includes(TOKEN) ||
    request.body.includes(TOKEN) ||
    Object.values(request.headers).some((value) => String(value).includes(TOKEN))
  );
}

async function textOf(page: InstrumentedPage, selector: string): Promise<string> {
  return page.page.$eval(selector, (element) => element.textContent ?? '');
}

// Dispatch both clicks in one turn, before the UI can render the disabled state.
async function repeatLogout(page: InstrumentedPage): Promise<void> {
  const disabled = await page.page.evaluate(async (label) => {
    const button = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.auth-page button, .settings-account button'),
    ).find((candidate) => candidate.textContent?.trim() === label);
    if (!button) throw new Error('Missing logout button');
    button.click();
    button.click();
    await Promise.resolve();
    return button.disabled;
  }, en.signIn.signOut);
  expect(disabled).toBe(true);
}

async function clickButton(page: InstrumentedPage, label: string): Promise<void> {
  const buttons = await page.page.$$('.auth-page button, .settings-account button');
  for (const button of buttons) {
    const text = await button.evaluate((element) => element.textContent ?? '');
    if (text.trim() === label) {
      await button.click();
      return;
    }
  }
  throw new Error(`e2e: no button labelled "${label}"`);
}

describe('I3 email confirmation', SCENARIO, () => {
  it('does not claim consent or retry when the channel acknowledgement is incomplete', async () => {
    const { proxy, page } = await open({ kind: 'enabled', incompleteConfirmation: true });
    const tab = page.page;
    const wait = { timeout: within(PAGE_BOUND_MS) };
    await tab.goto(proxy.baseUrl + '/#confirm-email=' + 'x'.repeat(43), {
      ...wait,
      waitUntil: 'load',
    });
    await tab.waitForSelector('.email-confirmation button', wait);
    await tab.click('.email-confirmation button');
    await tab.waitForFunction(
      () =>
        document
          .querySelector('.email-confirmation [role=status]')
          ?.textContent?.includes('Could not verify the result'),
      wait,
    );
    expect(await tab.$('.email-confirmation button')).toBeNull();
    expect(proxy.requests.filter((r) => r.url === CONFIRM_EMAIL_PATH)).toHaveLength(1);
    expect(authRequests(proxy, 'continue')).toHaveLength(0);
  });

  it('cleans the link before fetch and only confirms on explicit consent, without signing in', async () => {
    const session = await open({ kind: 'enabled' });
    const { proxy, page } = session;
    const tab = page.page;
    const channel = 'x'.repeat(43);
    const wait = { timeout: within(PAGE_BOUND_MS) };
    const confirmations = () => proxy.requests.filter((r) => r.url === CONFIRM_EMAIL_PATH);
    await tab.goto(proxy.baseUrl + '/settings#confirm-email=' + channel, {
      ...wait,
      waitUntil: 'load',
    });
    await tab.waitForSelector('.email-confirmation button', wait);
    expect(tab.url()).toBe(proxy.baseUrl + '/sign-in/continue');
    const events = await session.events();
    expect(events[0]?.kind).toBe('replaceState');
    for (const event of events) {
      expect(event.target).not.toContain(channel);
      if (event.kind === 'fetch') expect(event.href).not.toContain(channel);
    }
    expect(confirmations()).toHaveLength(0);
    await tab.click('.email-confirmation button');
    await tab.waitForFunction(
      () =>
        document
          .querySelector('.email-confirmation [role=status]')
          ?.textContent?.includes('Email alerts confirmed') === true,
      wait,
    );
    await tab.reload({ ...wait, waitUntil: 'load' });
    await tab.waitForSelector(READY, wait);
    expect(await tab.$('.email-confirmation')).toBeNull();
    expect(confirmations()).toHaveLength(1);
    const [post] = confirmations();
    expect(post?.method).toBe('POST');
    expect(post?.headers['origin']).toBe(proxy.baseUrl);
    expect(JSON.parse(post?.body ?? '')).toStrictEqual({ token: channel });
    expect(authRequests(proxy, 'continue')).toHaveLength(0);
    for (const request of proxy.requests) {
      expect(JSON.stringify([request.url, request.headers])).not.toContain(channel);
      if (request !== post) expect(request.body).not.toContain(channel);
    }
  });
});

describe('I1 sign-in — token hygiene', SCENARIO, () => {
  it('strips the token before any request, sends it only to continue, and only on Continue', async () => {
    const session = await open({ kind: 'enabled' });
    const { proxy, page } = session;
    // The mailer's landing URL is server configuration; a token on any path is moved.
    await page.page.goto(`${proxy.baseUrl}/#token=${TOKEN}`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(`${READY} .button-primary`, { timeout: within(PAGE_BOUND_MS) });

    const url = new URL(page.page.url());
    expect(url.pathname).toBe('/sign-in/continue');
    expect(page.page.url()).not.toContain(TOKEN);

    // The strip is the first recorded call, and no fetch ever saw the token in the URL.
    const before = await session.events();
    expect(before[0]?.kind).toBe('replaceState');
    expect(before[0]?.target).not.toContain(TOKEN);
    const fetches = before.filter((event) => event.kind === 'fetch');
    expect(fetches.length).toBeGreaterThan(0);
    for (const event of fetches) expect(event.href, event.target).not.toContain(TOKEN);

    // Loading the page never exchanges the link (C2).
    expect(authRequests(proxy, 'continue')).toStrictEqual([]);

    expect(await textOf(page, '.auth-page .button-primary')).toBe(en.signIn.continue);
    await page.page.$eval('.auth-page .button-primary', (button) => {
      if (!(button instanceof HTMLButtonElement)) throw new Error('Missing Continue');
      button.click();
      button.click();
    });
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text) === true,
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.accountCreated,
    );

    expect(authRequests(proxy, 'continue')).toHaveLength(1);
    const [exchange] = authRequests(proxy, 'continue');
    expect(exchange?.method).toBe('POST');
    expect(JSON.parse(exchange?.body ?? '')).toStrictEqual({ token: TOKEN });
    // Same-origin, and an Origin the server's CSRF check accepts (not `null`).
    expect(exchange?.headers['origin']).toBe(proxy.baseUrl);

    await repeatLogout(page);
    await until(() => authRequests(proxy, 'logout').length === 1, {
      timeoutMs: within(PAGE_BOUND_MS),
      what: 'the logout POST',
    });
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text) === true,
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.signedOut,
    );

    // Exactly one request ever carried the token, and it is the exchange — in its body.
    const carriers = proxy.requests.filter(carriesToken);
    expect(carriers.map((r) => `${r.method} ${r.url}`)).toStrictEqual([
      `POST ${AUTH_PREFIX}continue`,
    ]);
    expect(exchange?.url).not.toContain(TOKEN);
    for (const request of proxy.requests) {
      const referer = request.headers['referer'];
      if (referer !== undefined) expect(String(referer)).not.toContain(TOKEN);
    }
    for (const request of proxy.requests.filter((r) => r.url.startsWith(AUTH_PREFIX))) {
      expect(request.headers['origin'], request.url).toBe(proxy.baseUrl);
      // `strict-origin`: at most the origin, never the path.
      const referer = request.headers['referer'];
      if (referer !== undefined) expect(String(referer)).toBe(`${proxy.baseUrl}/`);
    }

    // Never logged, at any level, and the page raised nothing.
    expect(session.console.filter((line) => line.includes(TOKEN))).toStrictEqual([]);
    expect(page.pageErrors).toStrictEqual([]);
    // Nor did any request that left the harness (the basemap style is blocked by design).
    expect(page.blocked.filter((url) => url.includes(TOKEN))).toStrictEqual([]);
    // A later render cannot find the token again: history holds only the stripped URL.
    expect(await page.page.evaluate(() => location.hash)).toBe('');
  });

  it('keeps the map fragment when it strips the token', async () => {
    const { proxy, page } = await open({ kind: 'enabled' });
    await page.page.goto(`${proxy.baseUrl}/#map=7/42.7/25.4&token=${TOKEN}`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(READY, { timeout: within(PAGE_BOUND_MS) });
    expect(page.page.url()).not.toContain(TOKEN);
    expect(new URL(page.page.url()).hash).toBe('#map=7/42.7/25.4');
  });

  it('shows a refused link and offers a new one', async () => {
    const { proxy, page } = await open({
      kind: 'enabled',
      continueRefusal: { title: 'Link already used', code: 'link_used' },
    });
    await page.page.goto(`${proxy.baseUrl}/sign-in/continue#token=${TOKEN}`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(`${READY} .button-primary`, { timeout: within(PAGE_BOUND_MS) });
    await clickButton(page, en.signIn.continue);
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text) === true,
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.used,
    );
    expect(await page.page.$eval('.auth-page a[href="/sign-in"]', (a) => a.textContent)).toBe(
      en.signIn.requestNew,
    );
  });

  it('never sends a malformed token', async () => {
    const { proxy, page } = await open({ kind: 'enabled' });
    await page.page.goto(`${proxy.baseUrl}/#token=not%20a%20token`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(READY, { timeout: within(PAGE_BOUND_MS) });
    expect(await textOf(page, '.auth-page')).toContain(en.signIn.noLink);
    expect(await page.page.$('.auth-page .button-primary')).toBeNull();
    expect(authRequests(proxy, 'continue')).toStrictEqual([]);
    expect(page.page.url()).not.toContain('token');
  });
});

describe('I1 sign-in — the request form', SCENARIO, () => {
  it('answers neutrally, whether or not the address has an account', async () => {
    const { proxy, page } = await open({ kind: 'enabled', link: 'sent' });
    await page.page.goto(`${proxy.baseUrl}/sign-in`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(`${READY} input[type="email"]`, {
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.type('#auth-email', 'reader@example.org');
    expect(await textOf(page, '.auth-page .button-primary')).toBe(en.signIn.send);
    const locked = await page.page.$eval('#auth-email', async (input) => {
      if (!(input instanceof HTMLInputElement) || !input.form) throw new Error('Missing form');
      input.form.requestSubmit();
      input.form.requestSubmit();
      await Promise.resolve();
      return input.readOnly;
    });
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text) === true,
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.sent,
    );
    const sent = authRequests(proxy, 'link').filter((r) => r.body.includes('reader@example.org'));
    expect(sent).toHaveLength(1);
    expect(locked).toBe(true);
    expect(sent[0]?.headers['origin']).toBe(proxy.baseUrl);

    // A typo or an undelivered link should not require a page reload.
    expect(await textOf(page, '.auth-page')).not.toContain('reader@example.org');
    await clickButton(page, en.signIn.requestNew);
    await page.page.waitForSelector('#auth-email:focus', { timeout: within(PAGE_BOUND_MS) });
    expect(await page.page.$eval('input#auth-email', (input) => input.value)).toBe('');
    expect(authRequests(proxy, 'link')).toHaveLength(1);
    await page.page.keyboard.type('second@example.invalid');
    await clickButton(page, en.signIn.send);
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text),
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.sent,
    );
    const requests = authRequests(proxy, 'link');
    expect(requests).toHaveLength(2);
    expect(JSON.parse(requests[1]?.body ?? '')).toEqual({ email: 'second@example.invalid' });
  });

  it('says so when too many links were requested', async () => {
    const { proxy, page } = await open({ kind: 'enabled', link: 'rate-limited' });
    await page.page.goto(`${proxy.baseUrl}/sign-in`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(`${READY} input[type="email"]`, {
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.type('#auth-email', 'reader@example.org');
    await clickButton(page, en.signIn.send);
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text) === true,
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.rateLimited,
    );
    // The form stays, so the reader can try again later.
    expect(await page.page.$('#auth-email:read-write')).not.toBeNull();
    proxy.setMode({ kind: 'enabled', link: 'sent' });
    await clickButton(page, en.signIn.send);
    await page.page.waitForSelector(READY + ' .auth-status', { timeout: within(PAGE_BOUND_MS) });
    expect(await textOf(page, '.auth-page .auth-status')).toBe(en.signIn.sent);
    expect(authRequests(proxy, 'link')).toHaveLength(2);
  });
});

describe('I1 sign-in — the signed-in indicator', SCENARIO, () => {
  if (
    process.env['FIRE_WATCH_ZONE_PREVIEW'] === '1' &&
    (process.env['FIRE_WATCH_DEPLOY_ENV'] ?? 'local') === 'local'
  ) {
    it('ignores a late email 401 after unmount but signs out for a current request', async () => {
      const { proxy, page } = await open({ kind: 'enabled' });
      const wait = { timeout: within(PAGE_BOUND_MS) };
      await enterSettings(proxy, page);
      const tab = page.page;
      const toggle = '.settings-account details summary';
      await tab.waitForSelector(toggle, wait);
      await tab.evaluate((path: string) => {
        const original = window.fetch.bind(window);
        let first = true;
        window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
          if (input !== path) return original(input, init);
          const denied = new Response(null, { status: 401 });
          if (!first) return Promise.resolve(denied);
          first = false;
          // Model a transport whose response still resolves after the view closes.
          return new Promise<Response>((resolve) => {
            init?.signal?.addEventListener(
              'abort',
              () => {
                resolve(denied);
                document.body.dataset['channelAborted'] = 'yes';
              },
              { once: true },
            );
          });
        };
      }, REQUEST_EMAIL_PATH);
      const submit = async () => {
        await tab.click(toggle);
        await tab.waitForSelector('.settings-account details fieldset', wait);
        await tab.waitForSelector('.email-channel input', wait);
        await tab.type('.email-channel input', 'reader@example.invalid');
        await tab.click('.email-channel button');
      };
      await submit();
      await tab.waitForSelector('.email-channel button:disabled', wait);
      await tab.click(toggle);
      await tab.waitForFunction(() => document.body.dataset['channelAborted'] === 'yes', wait);
      expect(await tab.$('.account-download')).not.toBeNull();
      await submit();
      await tab.waitForSelector('.settings-account a[href="/sign-in"]', wait);
      expect(await tab.$('.email-channel')).toBeNull();
      expect(await tab.$('.account-download')).toBeNull();
      expect(authRequests(proxy, 'logout')).toHaveLength(0);
    });

    it('asks for a fresh zone list without another write when the saved cell differs', async () => {
      const { proxy, page } = await open({ kind: 'enabled', shiftedZone: true });
      const wait = { timeout: within(PAGE_BOUND_MS) };
      await enterSettings(proxy, page);
      const tab = page.page;
      const preview = '.settings-account details';
      await tab.waitForSelector(preview + ' summary', wait);
      await tab.click(preview + ' summary');
      const search = preview + ' input[type=search]';
      await tab.waitForSelector(search, wait);
      await tab.type(search, 'Sofia');
      const match = preview + ' fieldset > div button';
      await tab.waitForSelector(match, wait);
      await tab.click(match);
      const save = preview + ' .button-primary';
      await tab.waitForSelector(preview + ' .zone-map svg', wait);
      await tab.click(save);
      const reload = preview + ' [role=status] button';
      await tab.waitForSelector(reload, wait);
      expect(await textOf(page, preview)).not.toContain('Zone saved.');
      expect(await tab.$(preview + ' a[href^="/event/"]')).toBeNull();
      await tab.click(reload);
      await tab.waitForSelector(search, wait);
      expect(proxy.requests.filter((r) => r.url === '/api/v1/zones')).toHaveLength(1);
      expect(proxy.requests.filter((r) => r.url === '/api/zones/choices')).toHaveLength(2);
    });

    it('keeps settings after a temporary zone error and clears them after a 401', async () => {
      const { proxy, page } = await open({ kind: 'enabled', zoneFailure: 503 });
      const wait = { timeout: within(PAGE_BOUND_MS) };
      await enterSettings(proxy, page);
      const tab = page.page;
      await tab.waitForSelector('.settings-account details summary', wait);
      await tab.click('.settings-account details summary');
      const retry = '.settings-account details [role=status] button';
      await tab.waitForSelector(retry, wait);
      expect(await tab.$('.account-download')).not.toBeNull();
      proxy.setMode({ kind: 'enabled', zoneFailure: 401 });
      await tab.click(retry);
      await tab.waitForSelector('.settings-account a[href="/sign-in"]', wait);
      expect(await tab.$('.settings-account details')).toBeNull();
      expect(await tab.$('.account-download')).toBeNull();
      expect(authRequests(proxy, 'logout')).toHaveLength(0);
    });
  }

  async function enterSettings(proxy: AuthProxy, page: Session['page']) {
    await page.page.goto(`${proxy.baseUrl}/#token=${TOKEN}`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(`${READY} .button-primary`, { timeout: within(PAGE_BOUND_MS) });
    await clickButton(page, en.signIn.continue);
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text) === true,
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.accountCreated,
    );

    await page.page.click('header a[href="/settings"]');
    await page.page.waitForFunction(
      (text: string) =>
        document.querySelector('.settings-account')?.textContent?.includes(text) === true,
      { timeout: within(PAGE_BOUND_MS) },
      en.signIn.signedIn,
    );
  }

  it('does not activate account controls when a fallback answers the token exchange', async () => {
    const { proxy, page } = await open({ kind: 'enabled', fallback: 'continue' });
    const wait = { timeout: within(PAGE_BOUND_MS) };
    await page.page.goto(proxy.baseUrl + '/#token=' + TOKEN, { ...wait, waitUntil: 'load' });
    await page.page.waitForSelector(READY + ' .button-primary', wait);
    await clickButton(page, en.signIn.continue);
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text),
      wait,
      en.signIn.failed,
    );
    expect(await textOf(page, '.auth-page')).not.toContain(en.signIn.signOut);
    const recovery = '.auth-page a[href="/sign-in"]';
    expect(await textOf(page, recovery)).toBe(en.signIn.requestNew);
    await page.page.click(recovery);
    await page.page.waitForSelector(READY + ' #auth-email', wait);
    expect(authRequests(proxy, 'link')).toHaveLength(0);
    await page.page.type('#auth-email', 'reader@example.invalid');
    await clickButton(page, en.signIn.send);
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.auth-page')?.textContent?.includes(text),
      wait,
      en.signIn.sent,
    );
    expect(authRequests(proxy, 'link')).toHaveLength(1);
    expect(authRequests(proxy, 'continue')).toHaveLength(1);
  });

  if (process.env['VITE_FIRE_WATCH_DATA'] === 'live') {
    it('keeps alert decisions retryable on 503 and drops private zones on 401', async () => {
      const { proxy, page } = await open({ kind: 'enabled', decisionFailure: 503 });
      const wait = { timeout: within(PAGE_BOUND_MS) };
      await enterSettings(proxy, page);
      const tab = page.page;
      await tab.evaluate(() => localStorage.setItem('fw:account-hint', '1'));
      await tab.goto(proxy.baseUrl + '/event/fw-2026-q7f3d', { ...wait, waitUntil: 'load' });
      const panel = 'details.event-section[lang="en"]';
      await tab.waitForSelector(panel + ' summary', wait);
      await tab.click(panel + ' summary');
      await tab.waitForSelector(panel + ' select', wait);
      await tab.select(panel + ' select', TEST_ZONE);
      const retry = panel + ' [role=status] button';
      await tab.waitForSelector(retry, wait);
      expect(await textOf(page, panel)).toContain('Private test zone');
      proxy.setMode({ kind: 'enabled', decisionFailure: 401 });
      await tab.click(retry);
      await tab.waitForSelector(panel, { ...wait, hidden: true });
      expect(await textOf(page, 'body')).not.toContain('Private test zone');
      expect(proxy.requests.filter((r) => r.url.endsWith('/explanation'))).toHaveLength(2);
      expect(authRequests(proxy, 'logout')).toHaveLength(0);
    });
  }

  it('cancels a private export before logout settles and requires a new click after failure', async () => {
    const { proxy, page } = await open({ kind: 'enabled', fallback: 'logout' });
    await enterSettings(proxy, page);
    const tab = page.page;
    const wait = { timeout: within(PAGE_BOUND_MS) };
    const during = await tab.evaluate(
      async (path, label) => {
        const original = window.fetch.bind(window);
        const state = document.body.dataset;
        document.addEventListener(
          'click',
          (event) => {
            if (
              event.target instanceof HTMLAnchorElement &&
              event.target.href.startsWith('blob:')
            ) {
              event.preventDefault();
              state['download'] = 'yes';
            }
          },
          true,
        );
        window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
          if (input !== path) return original(input, init);
          if (state['exportStarted']) return Promise.resolve(new Response(null, { status: 401 }));
          state['exportStarted'] = 'yes';
          return new Promise<Response>((resolve) => {
            init?.signal?.addEventListener(
              'abort',
              () => {
                state['exportAborted'] = 'yes';
                // Even a transport that ignores cancellation must not start a download.
                resolve(
                  Response.json(
                    { format: 'account_export_v1' },
                    {
                      headers: {
                        'content-disposition':
                          'attachment; filename="fire-watch-account-export-2026-12-21.json"',
                      },
                    },
                  ),
                );
              },
              { once: true },
            );
          });
        };
        const logout = Array.from(
          document.querySelectorAll<HTMLButtonElement>('.settings-account button'),
        ).find((button) => button.textContent?.trim() === label);
        document.querySelector<HTMLButtonElement>('.account-download button')?.click();
        logout?.click();
        await Promise.resolve();
        return {
          aborted: state['exportAborted'],
          hidden: document.querySelector('.account-download') === null,
        };
      },
      EXPORT_PATH,
      en.signIn.signOut,
    );
    expect(during).toEqual({ aborted: 'yes', hidden: true });
    await tab.waitForSelector('.account-download button:enabled', wait);
    expect(await tab.evaluate(() => document.body.dataset['download'])).toBeUndefined();
    await tab.click('.account-download button');
    await tab.waitForSelector('.settings-account a[href="/sign-in"]', wait);
    expect(await tab.$('.account-download')).toBeNull();
    expect(authRequests(proxy, 'logout')).toHaveLength(1);
  });

  it('allows another logout after a fallback page instead of indicating success', async () => {
    const { proxy, page } = await open({ kind: 'enabled', fallback: 'logout' });
    const wait = { timeout: within(PAGE_BOUND_MS) };
    await enterSettings(proxy, page);
    await repeatLogout(page);
    await page.page.waitForFunction(
      (text: string) => document.querySelector('.settings-account')?.textContent?.includes(text),
      wait,
      en.signIn.failed,
    );
    expect(await page.page.$('.settings-account a[href="/sign-in"]')).toBeNull();
    proxy.setMode({ kind: 'enabled' });
    await clickButton(page, en.signIn.signOut);
    await page.page.waitForSelector('.settings-account a[href="/sign-in"]', wait);
    expect(authRequests(proxy, 'logout')).toHaveLength(2);
  });

  it('shows the account state in Settings, and signs out from there', async () => {
    const { proxy, page } = await open({ kind: 'enabled' });

    await page.page.goto(`${proxy.baseUrl}/settings`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector('.settings-account a[href="/sign-in"]', {
      timeout: within(PAGE_BOUND_MS),
    });
    expect(await textOf(page, '.settings-account')).toContain(en.signIn.accountNote);

    await enterSettings(proxy, page);
    const preview = '.settings-account details';
    if (
      process.env['FIRE_WATCH_ZONE_PREVIEW'] === '1' &&
      (process.env['FIRE_WATCH_DEPLOY_ENV'] ?? 'local') === 'local'
    ) {
      const tab = page.page;
      const wait = { timeout: within(PAGE_BOUND_MS) };
      await tab.waitForSelector(preview, wait);
      expect(proxy.requests.some((r) => r.url === '/api/zones/choices')).toBe(false);
      await tab.click(preview + ' summary');
      await tab.waitForSelector(preview + ' input[type=search]', wait);
      await tab.type(preview + ' input[type=search]', 'Sofia');
      const match = preview + ' fieldset > div button';
      await tab.waitForSelector(match, wait);
      await tab.click(match);
      const chart = preview + ' .zone-map svg';
      await tab.waitForSelector(chart, wait);
      await tab.click(chart + ' g circle');
      await tab.waitForFunction(
        () =>
          document.querySelector('.zone-map [role=status]')?.textContent?.includes('Grid steps'),
        wait,
      );
      await tab.click(preview + ' .zone-map button:last-child');
      await tab.focus(preview + ' input[type=range]');
      await tab.keyboard.press('ArrowRight');
      await tab.waitForSelector(chart + ' .zone-radius[r="11"]', wait);
      await tab.focus(preview + ' .zone-map button');
      await tab.keyboard.press('Enter');
      await tab.click(preview + ' .button-primary');
      await tab.waitForSelector(preview + ' a[href="/event/fw-2026-q7f3d"]', wait);
      const writes = proxy.requests.filter((r) => r.url === '/api/v1/zones');
      expect(writes).toHaveLength(1);
      expect(JSON.parse(writes[0]?.body ?? '{}')).toMatchObject({
        radius_m: 11000,
        lon: 23.315,
        min_score: 0.75,
        coarsen: true,
      });
      tab.once('dialog', (dialog) => void dialog.accept());
      await tab.click(preview + ' li button');
      await tab.waitForSelector(preview + ' li', { ...wait, hidden: true });
      const removals = proxy.requests.filter(
        (r) => r.method === 'DELETE' && r.url === '/api/v1/zones/' + TEST_ZONE,
      );
      expect(removals).toHaveLength(1);
      for (const change of [...writes, ...removals]) {
        expect(change.headers['origin'], change.method).toBe(proxy.baseUrl);
        expect(change.headers['referer'], change.method).toBeUndefined();
      }
      const address = 'local-test@example.invalid';
      await tab.type('.email-channel input', address);
      expect(proxy.requests.some((r) => r.url === REQUEST_EMAIL_PATH)).toBe(false);
      await tab.click('.email-channel button');
      await tab.waitForFunction(
        () =>
          document
            .querySelector('.email-channel [role=status]')
            ?.textContent?.includes('Check your test inbox') === true,
        wait,
      );
      expect(await tab.$eval('.email-channel input', (input) => input.value)).toBe('');
      const requests = proxy.requests.filter((r) => r.url === REQUEST_EMAIL_PATH);
      expect(requests).toHaveLength(1);
      expect(requests[0]?.headers['origin']).toBe(proxy.baseUrl);
      expect(JSON.parse(requests[0]?.body ?? '')).toStrictEqual({ email: address });
      expect(await textOf(page, '.email-channel')).not.toContain(address);
      expect(proxy.requests.some((r) => r.url === CONFIRM_EMAIL_PATH)).toBe(false);
    } else {
      expect(await page.page.$(preview)).toBeNull();
    }
    expect(proxy.requests.filter((r) => r.url === EXPORT_PATH)).toHaveLength(0);
    // Observe the browser handoff without writing a file on the runner.
    await page.page.evaluate(() => {
      document.addEventListener(
        'click',
        (event) => {
          const target = event.target;
          if (target instanceof HTMLAnchorElement && target.href.startsWith('blob:')) {
            event.preventDefault();
            document.body.dataset['download'] = target.download;
          }
        },
        true,
      );
    });
    await page.page.click('.account-download button');
    await page.page.waitForFunction(
      () => document.body.dataset['download'] === 'fire-watch-account-export-2026-12-21.json',
      { timeout: within(PAGE_BOUND_MS) },
    );
    const downloads = proxy.requests.filter((r) => r.url === EXPORT_PATH);
    expect(downloads).toHaveLength(1);
    expect(downloads[0]?.headers['referer']).toBeUndefined();
    await clickButton(page, en.signIn.signOut);
    await page.page.waitForSelector('.settings-account a[href="/sign-in"]', {
      timeout: within(PAGE_BOUND_MS),
    });
    expect(authRequests(proxy, 'logout')).toHaveLength(1);
    expect(await page.page.$('.account-download')).toBeNull();
    // The session check is a GET: no body, and the token is nowhere near it.
    for (const check of proxy.requests.filter((r) => r.url === ACCOUNT_PATH)) {
      expect(check.method).toBe('GET');
      expect(carriesToken(check)).toBe(false);
    }
    expect(page.pageErrors).toStrictEqual([]);
  });
});

describe('I1 sign-in — auth switched off server-side', SCENARIO, () => {
  it('shows no entry point, no banner and never sends a held token', async () => {
    const { proxy, page } = await open({ kind: 'disabled' });

    await page.page.goto(`${proxy.baseUrl}/#token=${TOKEN}`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(READY, { timeout: within(PAGE_BOUND_MS) });
    expect(await textOf(page, '.auth-page')).toContain(en.signIn.unavailable);
    expect(await page.page.$('.auth-page button')).toBeNull();
    expect(page.page.url()).not.toContain(TOKEN);
    expect(authRequests(proxy, 'continue')).toStrictEqual([]);
    expect(proxy.requests.filter(carriesToken)).toStrictEqual([]);
    expect(await page.page.$(BANNER_SELECTOR)).toBeNull();

    await page.page.goto(`${proxy.baseUrl}/sign-in`, {
      waitUntil: 'load',
      timeout: within(PAGE_BOUND_MS),
    });
    await page.page.waitForSelector(READY, { timeout: within(PAGE_BOUND_MS) });
    expect(await textOf(page, '.auth-page')).toContain(en.signIn.unavailable);
    expect(await page.page.$('.auth-page form')).toBeNull();

    // In-app navigation keeps the document, so Settings mounts with the 404 already
    // known: its section can only stay hidden, and no second request is made for it.
    const checks = proxy.requests.filter((r) => r.url === ACCOUNT_PATH).length;
    await page.page.click('header a[href="/settings"]');
    await page.page.waitForSelector('.settings-group', { timeout: within(PAGE_BOUND_MS) });
    expect(await page.page.$('.settings-account')).toBeNull();
    expect(await page.page.$('a[href="/sign-in"]')).toBeNull();
    expect(await page.page.$(BANNER_SELECTOR)).toBeNull();
    expect(proxy.requests.filter((r) => r.url === ACCOUNT_PATH)).toHaveLength(checks);
    expect(page.pageErrors).toStrictEqual([]);
  });
});
