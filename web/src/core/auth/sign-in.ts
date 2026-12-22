/**
 * First-party sign-in, web side (TASKS I1; review 05 §5.4.1 C1–C2): the magic link's
 * token, the three auth routes the server exposes, and its "am I signed in?" check.
 *
 * **The token lives in the fragment and leaves it at once.** The mailer builds
 * `<landing URL>#token=<token>`, so the token never reaches a server log, a proxy or a
 * `Referer` on the way in. {@link takeSignInToken} is the only reader: it is synchronous,
 * it runs first thing in `boot()` — before the first `await`, the first request and the
 * first render — and it rewrites the URL with `history.replaceState` so the token is not
 * in the address bar, the history entry, a bookmark or a screenshot a moment later.
 *
 * **The token is sent to exactly one place:** the body of `POST /api/v1/auth/continue`,
 * and only when the reader presses Continue. C2 forbids exchanging it on page load: mail
 * scanners prefetch links, and one that ran our script would sign itself in and burn the
 * reader's link. Nothing here logs, and no error message carries the token or an address.
 *
 * **The session is a cookie, not a bearer token.** The server answers `continue` with an
 * HttpOnly `__Host-` cookie, so every call here is same-origin with
 * `credentials: 'same-origin'` and the script never sees a credential.
 *
 * **Referrer policy is `strict-origin`, on purpose not `no-referrer`.** Under
 * `no-referrer` the Fetch standard serialises a same-origin request's `Origin` as `null`,
 * and the auth routes refuse a `null` Origin (C1's CSRF check) — the call would fail
 * closed for every reader. `strict-origin` still sends no path, so no URL of ours travels
 * in a `Referer`.
 *
 * **Refusals are told apart by the problem document's `code`**, never its `title`: the
 * title is English prose that may be reworded, the code is the contract
 * (`@fire-watch/contracts` `PROBLEM_CODES`; `server/src/adapters/http/auth-route.ts`
 * `AUTH_REFUSALS`). {@link SIGN_IN_READING_BY_CODE} is total over that union, so a code
 * added on the server side does not compile here until this client has decided what it
 * means. A body with no code, or one this build does not know (a newer server), reads by
 * status alone: a 400 from `continue` as "invalid", the conservative answer that still
 * offers a new link, and anything else as a plain failure. There is no title fallback:
 * these routes are served only by this repository's server, which has emitted codes
 * since before sign-in was first enabled anywhere.
 *
 * Framework-free and I/O-free but for the injected `fetch` (ADR-005 D1).
 */

import { isProblemCode, PROBLEM_CODE_MEMBER, type ProblemCode } from '@fire-watch/contracts';

export {
  SIGN_IN_CONTINUE_PATH,
  SIGN_IN_PATH,
  takeSignInToken,
  type TakenToken,
  type HistoryLike,
  type LocationLike,
} from './entry.js';

/** The server's auth routes (`server/src/adapters/http/auth-route.ts`). */
export const AUTH_LINK_URL = '/api/v1/auth/link';
export const AUTH_CONTINUE_URL = '/api/v1/auth/continue';
export const AUTH_LOGOUT_URL = '/api/v1/auth/logout';
/** "Am I signed in?" (`server/src/adapters/http/account-route.ts`): 200 or 401, no identity. */
export const AUTH_ACCOUNT_URL = '/api/v1/account';

/* -------------------------------------------------------------------------- */
/* The auth client                                                             */
/* -------------------------------------------------------------------------- */

import type { SessionState } from './entry.js';
export type { SessionState, AuthAvailability } from './entry.js';

export type RequestLinkOutcome =
  /** Sent, or not — the server answers the same either way, and so does the page. */
  | { readonly kind: 'sent' }
  | { readonly kind: 'rate-limited'; readonly retryAfterSeconds: number | null }
  | { readonly kind: 'invalid-email' }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'failed' };

/** Why a link was refused, in the page's terms. */
export type LinkRefusal = 'expired' | 'used' | 'invalid' | 'superseded' | 'other-browser';

export type ContinueOutcome =
  | { readonly kind: 'signed-in'; readonly accountCreated: boolean }
  | { readonly kind: 'refused'; readonly reason: LinkRefusal }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'failed' };

export type SignOutOutcome =
  { readonly kind: 'signed-out' } | { readonly kind: 'unavailable' } | { readonly kind: 'failed' };

export interface AuthClient {
  /**
   * Whether this browser is signed in, asked afresh each call — except that "sign-in is
   * not served here" (a 404) is final for the page's life and is not asked again. Lazy:
   * nothing calls it at boot, only a surface that would show an account control.
   */
  session(): Promise<SessionState>;
  requestLink(email: string): Promise<RequestLinkOutcome>;
  /** The only call the token is ever given to. */
  continueSignIn(token: string): Promise<ContinueOutcome>;
  signOut(): Promise<SignOutOutcome>;
}

export interface AuthClientDeps {
  readonly fetchFn: typeof fetch;
}

/**
 * What a problem `code` tells the sign-in pages: a link refusal they explain, an address
 * the reader should correct, or nothing beyond what the status already says (`status`).
 */
export type SignInReading = LinkRefusal | 'invalid-email' | 'status';

/**
 * Every code the server can emit, read for the sign-in pages. Total on purpose — see the
 * module note. Codes from routes these pages never call (zones, channels, the export) are
 * `status`: should one ever arrive here, the status decides, exactly as for no code at all.
 * Exported for the exhaustiveness test.
 */
export const SIGN_IN_READING_BY_CODE: Readonly<Record<ProblemCode, SignInReading>> = {
  // Sign-in link refusals from `continue`.
  link_invalid: 'invalid',
  link_expired: 'expired',
  link_used: 'used',
  link_superseded: 'superseded',
  link_other_browser: 'other-browser',
  // From `link`.
  invalid_email: 'invalid-email',
  // Read by status: a 429 is rate limiting, a 401 is signed out, a 403/5xx is a failure.
  request_refused: 'status',
  internal_error: 'status',
  origin_refused: 'status',
  invalid_body: 'status',
  not_signed_in: 'status',
  rate_limited: 'status',
  account_not_found: 'status',
  channel_unavailable: 'status',
  channel_removed: 'status',
  channel_not_found: 'status',
  webhook_not_found: 'status',
  webhook_unauthenticated: 'status',
  webhook_endpoint_not_found: 'status',
  webhook_url_invalid: 'status',
  webhook_limit_reached: 'status',
  zone_not_found: 'status',
  zone_name_invalid: 'status',
  zone_radius_invalid: 'status',
  zone_sensitivity_invalid: 'status',
  zone_centre_invalid: 'status',
  zone_outside_area: 'status',
  staff_forbidden: 'status',
  statement_invalid: 'status',
  statement_source_unverified: 'status',
  statement_capture_missing: 'status',
  statement_not_found: 'status',
  statement_wrong_status: 'status',
  statement_conflict: 'status',
  statement_self_review: 'status',
  staff_challenge_unusable: 'status',
  staff_second_factor_refused: 'status',
  staff_code_invalid: 'status',
  staff_credential_taken: 'status',
  staff_label_invalid: 'status',
  staff_self_change: 'status',
  staff_member_not_found: 'status',
  staff_factor_not_found: 'status',
  staff_last_second_factor: 'status',
  staff_member_live: 'status',
  staff_member_not_offboarded: 'status',
  history_range_invalid: 'status',
  preferences_invalid: 'status',
  preferences_revision_required: 'status',
  preferences_conflict: 'status',
};

const LINK_REFUSALS: ReadonlySet<SignInReading> = new Set<LinkRefusal>([
  'expired',
  'used',
  'invalid',
  'superseded',
  'other-browser',
]);

function isLinkRefusal(reading: SignInReading): reading is LinkRefusal {
  return LINK_REFUSALS.has(reading);
}

/**
 * The shared request shape: same-origin, the session cookie included, nothing cached,
 * and a referrer policy that sends no path (see the module note on why not `no-referrer`).
 */
function post(body: unknown): RequestInit {
  return {
    method: 'POST',
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'strict-origin',
    headers: {
      'content-type': 'application/json',
      accept: 'application/problem+json, application/json',
    },
    body: JSON.stringify(body),
  };
}

/** The session check: a plain same-origin GET (no Origin check applies to it server-side). */
function get(): RequestInit {
  return {
    method: 'GET',
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'strict-origin',
    headers: { accept: 'application/json, application/problem+json' },
  };
}

/**
 * The route is not there: auth is switched off server-side (404), or an origin that
 * serves only static files answered (405). Either way, sign-in does not exist here.
 */
function isAbsent(status: number): boolean {
  return status === 404 || status === 405;
}

/** The problem document's `code`, read as the sign-in pages read it; `status` when absent. */
async function readingOf(response: Response): Promise<SignInReading> {
  const type = response.headers.get('content-type') ?? '';
  if (!type.includes('json')) return 'status';
  try {
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null) return 'status';
    const code = (body as Record<string, unknown>)[PROBLEM_CODE_MEMBER];
    return isProblemCode(code) ? SIGN_IN_READING_BY_CODE[code] : 'status';
  } catch {
    return 'status';
  }
}

function mediaType(response: Response): string {
  return response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
}

/** The static host and an intermediary can both return a successful HTTP status
 * for a page unrelated to the requested operation. Validate the server's acknowledgement. */
async function jsonMember(response: Response, name: string): Promise<unknown> {
  if (mediaType(response) !== 'application/json') return undefined;
  try {
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)[name]
      : undefined;
  } catch {
    return undefined;
  }
}

function retryAfter(response: Response): number | null {
  const raw = response.headers.get('retry-after');
  if (raw === null || !/^\d+$/.test(raw.trim())) return null;
  return Number(raw.trim());
}

/**
 * Map a `continue` answer to what the page shows. Exported for tests: the mapping is the
 * part that can drift from the server's `AUTH_REFUSALS` table.
 */
export async function continueOutcomeOf(response: Response): Promise<ContinueOutcome> {
  if (response.status === 200) {
    const created = await jsonMember(response, 'account_created');
    return typeof created === 'boolean'
      ? { kind: 'signed-in', accountCreated: created }
      : { kind: 'failed' };
  }
  if (isAbsent(response.status)) return { kind: 'unavailable' };
  if (response.status === 400) {
    const reading = await readingOf(response);
    return { kind: 'refused', reason: isLinkRefusal(reading) ? reading : 'invalid' };
  }
  return { kind: 'failed' };
}

export async function requestLinkOutcomeOf(response: Response): Promise<RequestLinkOutcome> {
  if (response.status === 202 && (await jsonMember(response, 'status')) === 'sent')
    return { kind: 'sent' };
  if (isAbsent(response.status)) return { kind: 'unavailable' };
  if (response.status === 429)
    return { kind: 'rate-limited', retryAfterSeconds: retryAfter(response) };
  if (response.status === 400 && (await readingOf(response)) === 'invalid-email') {
    return { kind: 'invalid-email' };
  }
  return { kind: 'failed' };
}

/** Map a `GET /api/v1/account` answer. Exported for tests, like the two mappers above. */
export async function sessionStateOf(response: Response): Promise<SessionState> {
  if (response.status === 200) {
    // A static host's SPA fallback answers any GET with `index.html` and a 200: that is a
    // site without sign-in, not a signed-in reader.
    if (mediaType(response) === 'text/html') return 'unavailable';
    return (await jsonMember(response, 'signed_in')) === true ? 'signed-in' : 'unknown';
  }
  if (response.status === 401) return 'signed-out';
  if (isAbsent(response.status)) return 'unavailable';
  return 'unknown';
}

export { availabilityOf } from './entry.js';

export function createAuthClient({ fetchFn }: AuthClientDeps): AuthClient {
  /** Set once a 404/405 said sign-in is not served here; never cleared in a page's life. */
  let absent = false;
  let pendingLogout: Promise<SignOutOutcome> | undefined;

  async function sendLogout(): Promise<SignOutOutcome> {
    try {
      const response = await fetchFn(AUTH_LOGOUT_URL, post({}));
      if (response.status === 204) return { kind: 'signed-out' };
      return isAbsent(response.status) ? { kind: 'unavailable' } : { kind: 'failed' };
    } catch {
      return { kind: 'failed' };
    }
  }

  return {
    async session() {
      if (absent) return 'unavailable';
      try {
        const state = await sessionStateOf(await fetchFn(AUTH_ACCOUNT_URL, get()));
        if (state === 'unavailable') absent = true;
        return state;
      } catch {
        return 'unknown';
      }
    },

    async requestLink(email) {
      try {
        return await requestLinkOutcomeOf(await fetchFn(AUTH_LINK_URL, post({ email })));
      } catch {
        return { kind: 'failed' };
      }
    },

    async continueSignIn(token) {
      try {
        const outcome = await continueOutcomeOf(await fetchFn(AUTH_CONTINUE_URL, post({ token })));
        if (outcome.kind === 'signed-in') pendingLogout = undefined;
        return outcome;
      } catch {
        return { kind: 'failed' };
      }
    },

    signOut() {
      if (pendingLogout) return pendingLogout;
      const request: Promise<SignOutOutcome> = sendLogout().then((outcome) => {
        // A successful token exchange starts a new session, even on the same client.
        if (request !== pendingLogout) return { kind: 'failed' };
        pendingLogout = undefined;
        return outcome;
      });
      pendingLogout = request;
      return request;
    },
  };
}
