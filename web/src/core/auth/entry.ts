// URL cleanup must remain synchronous, even when the network client loads on demand.

/** Where the reader lands to finish signing in; a token found anywhere is moved here. */
export const SIGN_IN_CONTINUE_PATH = '/sign-in/continue';
/** Where a new link is requested. */
export const SIGN_IN_PATH = '/sign-in';

/** The fragment member the mailer writes (`ses-auth-mailer.ts`: `#token=`). */
const TOKEN_MEMBER = 'token=';

/**
 * What a token can look like: base64url, and no longer than the server accepts
 * (`MAX_TOKEN_INPUT`). Anything else is never sent — it cannot be a link we issued.
 */
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{1,128}$/;

/** The parts of `window.location` the reader needs. */
export interface LocationLike {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

/** The part of `window.history` the reader needs. */
export interface HistoryLike {
  replaceState(data: unknown, unused: string, url?: string | null): void;
}

/**
 * What the fragment held: nothing, a well-formed token, or a `token=` member that cannot
 * be one of ours (still stripped, never sent).
 */
export type TakenToken =
  | { readonly kind: 'none' }
  | { readonly kind: 'token'; readonly token: string }
  | { readonly kind: 'email-confirmation'; readonly token: string | null }
  | { readonly kind: 'malformed' };

/**
 * Read a sign-in or email confirmation token out of the URL fragment and remove it from the URL, in one
 * synchronous step. When there is no sign-in or channel member, the URL is left exactly as it is.
 *
 * Channel links discard the entire query and fragment. For sign-in, the rewritten URL keeps the query and every other fragment member, and moves the
 * reader to {@link SIGN_IN_CONTINUE_PATH} whatever path the link pointed at, so the
 * landing path configured on the server cannot strand a token on a page that ignores it.
 */
export function takeSignInToken(location: LocationLike, history: HistoryLike): TakenToken {
  const fragment = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;
  if (fragment === '') return { kind: 'none' };
  // A channel link is a distinct, single-purpose fragment. Reject mixed links
  // before the sign-in parser sees them and discard every fragment member.
  if (/(?:^|&)confirm-email=/u.test(fragment)) {
    history.replaceState(null, '', SIGN_IN_CONTINUE_PATH);
    return {
      kind: 'email-confirmation',
      token: /^confirm-email=([A-Za-z0-9_-]{43})$/u.exec(fragment)?.[1] ?? null,
    };
  }
  const members = fragment.split('&');
  const tokenMembers = members.filter((member) => member.startsWith(TOKEN_MEMBER));
  if (tokenMembers.length === 0) return { kind: 'none' };

  const rest = members.filter((member) => !member.startsWith(TOKEN_MEMBER) && member !== '');
  const url =
    SIGN_IN_CONTINUE_PATH + location.search + (rest.length > 0 ? `#${rest.join('&')}` : '');
  history.replaceState(null, '', url);

  // Exactly one member, exactly the shape we issue. Two tokens is not a link we sent.
  const [only] = tokenMembers;
  if (tokenMembers.length !== 1 || only === undefined) return { kind: 'malformed' };
  const raw = only.slice(TOKEN_MEMBER.length);
  return TOKEN_SHAPE.test(raw) ? { kind: 'token', token: raw } : { kind: 'malformed' };
}

/** Whether this deployment serves sign-in at all (`FIRE_WATCH_AUTH_ENABLED`). */
export type AuthAvailability = 'available' | 'unavailable';

/**
 * What `GET /api/v1/account` said about this browser: signed in, signed out, sign-in not
 * served here (404), or no answer to go on (a 5xx, no network) — `unknown`, which every
 * surface treats like `unavailable` for showing controls, but which is never cached.
 */
export type SessionState = 'signed-in' | 'signed-out' | 'unavailable' | 'unknown';

/** What a session state means for showing sign-in controls at all. */
export function availabilityOf(state: SessionState): AuthAvailability {
  return state === 'signed-in' || state === 'signed-out' ? 'available' : 'unavailable';
}
