/**
 * Sign-in by email link (TASKS I1; review 05 §5.4.1 C1–C2): the request form at
 * `/sign-in`, and the landing page at `/sign-in/continue` that finishes signing in.
 *
 * I3 uses the same landing path for a separate, explicit channel confirmation.
 *
 * Lazy: both pages are one chunk (CI-12 lazy role `page`), loaded only when a reader opens
 * one of these routes.
 *
 * Both pages ask the server first whether it serves sign-in at all. Where it does not
 * (auth off: the routes answer 404) they say so in one neutral line and offer nothing
 * else — no error banner, no form, and a held token is dropped unsent.
 *
 * The landing page never exchanges the token on load. The reader presses Continue: mail
 * scanners prefetch links, and one that ran this page would otherwise burn the link (C2).
 * The token itself was taken out of the URL by `boot()` before this chunk was requested;
 * the page reads it once from `ui/auth.ts` and hands it to the continue call and nowhere
 * else.
 */

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

import type {
  ContinueOutcome,
  LinkRefusal,
  RequestLinkOutcome,
  TakenToken,
} from '../../core/auth/sign-in.js';
import { confirmEmail, type ConfirmationResult } from '../../core/auth/confirm-email.js';
import { SIGN_IN_PATH } from '../../core/auth/entry.js';
import type { Messages } from '../../core/i18n/messages.js';
import { authClient, consumeSignInToken, noteSession, refreshSession } from '../auth.js';
import { useApp } from '../context.js';

/** Maximum address length the server accepts (`MAX_EMAIL_INPUT`). */
const MAX_EMAIL_LENGTH = 320;

/**
 * While an auth page is mounted, links out of it send at most the origin. The token is
 * already gone from the URL, and fetches set their own policy; this covers a reader who
 * follows a link from here. `strict-origin`, not `no-referrer` — see `core/auth/sign-in.ts`.
 */
function useReferrerPolicy(): void {
  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="referrer"]');
    const meta = existing ?? document.createElement('meta');
    const previous = existing?.content ?? null;
    meta.name = 'referrer';
    meta.content = 'strict-origin';
    if (existing === null) document.head.appendChild(meta);
    return () => {
      if (previous === null) meta.remove();
      else meta.content = previous;
    };
  }, []);
}

/**
 * `probing` until `GET /api/v1/account` answers; then whether sign-in is served here and,
 * if so, whether this browser is already signed in. No answer at all reads as unavailable.
 */
/** V2-C5: a live session syncs its preferences; the chunk loads only now, never before. */
function startSync(): void {
  void import('../preferences-sync.js')
    .then((sync) => {
      sync.startPreferencesSync('');
    })
    .catch(() => undefined);
}

type Probe = 'probing' | 'unavailable' | 'signed-in' | 'signed-out';

function useProbe(): Probe {
  const [probe, setProbe] = useState<Probe>('probing');
  useEffect(() => {
    let live = true;
    void refreshSession().then((state) => {
      if (!live) return;
      if (state === 'signed-in') startSync();
      setProbe(state === 'signed-in' || state === 'signed-out' ? state : 'unavailable');
    });
    return () => {
      live = false;
    };
  }, []);
  return probe;
}

function Unavailable({ messages }: { readonly messages: Messages }) {
  return <p class="auth-status">{messages.signIn.unavailable}</p>;
}

/** The signed-in indicator and sign-out, shared by both pages. */
function SignedIn({
  messages,
  created,
}: {
  readonly messages: Messages;
  readonly created: boolean;
}) {
  const [state, setState] = useState<'in' | 'out' | 'pending' | 'failed'>('in');
  const onSignOut = (): void => {
    const client = authClient();
    if (client === null || state === 'pending') return;
    setState('pending');
    void client.signOut().then((outcome) => {
      if (outcome.kind === 'signed-out') noteSession('signed-out');
      setState(outcome.kind === 'signed-out' ? 'out' : 'failed');
    });
  };
  if (state === 'out') {
    return (
      <p class="auth-status" role="status">
        {messages.signIn.signedOut}
      </p>
    );
  }
  return (
    <>
      <h2>{messages.signIn.signedInTitle}</h2>
      <p class="auth-status" role="status">
        {state === 'failed'
          ? messages.signIn.failed
          : created
            ? messages.signIn.accountCreated
            : messages.signIn.signedIn}
      </p>
      <button
        type="button"
        class="button-secondary"
        disabled={state === 'pending'}
        onClick={onSignOut}
      >
        {messages.signIn.signOut}
      </button>
    </>
  );
}

function requestLine(messages: Messages, outcome: RequestLinkOutcome): string {
  switch (outcome.kind) {
    case 'sent':
      return messages.signIn.sent;
    case 'rate-limited':
      return messages.signIn.rateLimited;
    case 'invalid-email':
      return messages.signIn.invalidEmail;
    case 'unavailable':
      return messages.signIn.unavailable;
    case 'failed':
      return messages.signIn.failed;
  }
}

type RequestState = { readonly kind: 'idle' } | { readonly kind: 'sending' } | RequestLinkOutcome;

export function SignInPage() {
  const { messages } = useApp();
  useReferrerPolicy();
  const probe = useProbe();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<RequestState>({ kind: 'idle' });
  const sending = useRef(false);
  const focusOnReturn = useRef(false);

  const onSubmit = (event: Event): void => {
    event.preventDefault();
    const client = authClient();
    // A second submit can arrive before the disabled button renders.
    if (client === null || sending.current) return;
    sending.current = true;
    setState({ kind: 'sending' });
    void client.requestLink(email.trim()).then((outcome) => {
      sending.current = false;
      if (outcome.kind === 'sent') setEmail('');
      setState(outcome);
    });
  };

  const ready = probe !== 'probing' && state.kind !== 'sending';
  return (
    <article class="page auth-page" {...(ready ? { 'data-ready': '' } : {})}>
      <h1>{messages.signIn.title}</h1>
      {probe === 'unavailable' || state.kind === 'unavailable' ? (
        <Unavailable messages={messages} />
      ) : probe === 'signed-in' ? (
        <SignedIn messages={messages} created={false} />
      ) : probe === 'signed-out' && state.kind === 'sent' ? (
        <>
          <p class="auth-status" role="status">
            {messages.signIn.sent}
          </p>
          <button
            type="button"
            class="button-secondary"
            onClick={() => {
              focusOnReturn.current = true;
              setState({ kind: 'idle' });
            }}
          >
            {messages.signIn.requestNew}
          </button>
        </>
      ) : probe === 'signed-out' ? (
        <form class="auth-form" onSubmit={onSubmit}>
          <p>{messages.signIn.accountNote}</p>
          <label for="auth-email">{messages.signIn.emailLabel}</label>
          <input
            id="auth-email"
            ref={(input) => {
              if (input && focusOnReturn.current) {
                focusOnReturn.current = false;
                input.focus();
              }
            }}
            type="email"
            name="email"
            autocomplete="email"
            inputMode="email"
            required
            maxLength={MAX_EMAIL_LENGTH}
            readOnly={state.kind === 'sending'}
            value={email}
            onInput={(event) => {
              setEmail(event.currentTarget.value);
            }}
          />
          <button type="submit" class="button-primary" disabled={state.kind === 'sending'}>
            {state.kind === 'sending' ? messages.signIn.sending : messages.signIn.send}
          </button>
          <p class="auth-status" role="status">
            {state.kind === 'idle' || state.kind === 'sending' ? '' : requestLine(messages, state)}
          </p>
        </form>
      ) : null}
    </article>
  );
}

function refusalLine(messages: Messages, reason: LinkRefusal): string {
  switch (reason) {
    case 'expired':
      return messages.signIn.expired;
    case 'used':
      return messages.signIn.used;
    case 'invalid':
      return messages.signIn.invalid;
    case 'superseded':
      return messages.signIn.superseded;
    case 'other-browser':
      return messages.signIn.otherBrowser;
  }
}

type ContinueState = { readonly kind: 'ready' } | { readonly kind: 'working' } | ContinueOutcome;

const confirmationCopy: Record<ConfirmationResult | 'working', string> = {
  working: 'Confirming…',
  confirmed: 'Email alerts confirmed. This does not sign you in.',
  expired: 'This link has expired. Request a new confirmation email.',
  used: 'This link was already used.',
  replaced: 'Use the newest confirmation email.',
  removed: 'This alert channel was removed.',
  invalid: 'This confirmation link is invalid.',
  unavailable: 'Email confirmation is unavailable here.',
  failed: 'Could not verify the result. Check your alert settings before trying again.',
};

function EmailConfirmation({ token }: { token: string | null }) {
  const [result, setResult] = useState<ConfirmationResult | 'working' | null>(
    token === null ? 'invalid' : null,
  );
  const started = useRef(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
    },
    [],
  );
  const submit = () => {
    if (!token || started.current) return;
    started.current = true;
    const controller = new AbortController();
    pending.current = controller;
    setResult('working');
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    void confirmEmail(token, controller.signal).then((outcome) => {
      window.clearTimeout(timeout);
      if (pending.current === controller) setResult(outcome);
    });
  };
  return (
    <article lang="en" class="page auth-page email-confirmation" data-ready="">
      <h1>Confirm email alerts</h1>
      {result === null ? (
        <>
          <p>
            Only confirm if you asked Fire Watch to send alerts to this email address. Otherwise
            close this page.
          </p>
          <button type="button" class="button-primary" onClick={submit}>
            Confirm
          </button>
        </>
      ) : (
        <p role="status">{confirmationCopy[result]}</p>
      )}
    </article>
  );
}

export function SignInContinuePage() {
  const { messages } = useApp();
  useReferrerPolicy();
  const probe = useProbe();
  // Read once, on first render: a later mount (a back navigation) finds nothing, so the
  // token lives in this component's state and nowhere a later render could reach.
  const [taken] = useState<TakenToken>(consumeSignInToken);
  const [state, setState] = useState<ContinueState>({ kind: 'ready' });
  const exchanged = useRef(false);

  const onContinue = (): void => {
    const client = authClient();
    if (client === null || taken.kind !== 'token' || exchanged.current) return;
    exchanged.current = true;
    setState({ kind: 'working' });
    void client.continueSignIn(taken.token).then((outcome) => {
      if (outcome.kind === 'signed-in') {
        noteSession('signed-in');
        startSync();
      }
      setState(outcome);
    });
  };

  if (taken.kind === 'email-confirmation' && probe !== 'probing' && probe !== 'unavailable') {
    return <EmailConfirmation token={taken.token} />;
  }

  const requestNew = (
    <a class="back-link" href={SIGN_IN_PATH}>
      {messages.signIn.requestNew}
    </a>
  );

  let body: ComponentChildren = null;
  if (probe === 'unavailable' || state.kind === 'unavailable') {
    body = <Unavailable messages={messages} />;
  } else if (probe !== 'probing') {
    switch (state.kind) {
      case 'ready':
        // A held link wins over an existing session: it may be for another account.
        body =
          taken.kind === 'token' ? (
            <>
              <p>{messages.signIn.continueIntro}</p>
              <button type="button" class="button-primary" onClick={onContinue}>
                {messages.signIn.continue}
              </button>
            </>
          ) : probe === 'signed-in' ? (
            <SignedIn messages={messages} created={false} />
          ) : (
            <>
              <p class="auth-status">{messages.signIn.noLink}</p>
              {requestNew}
            </>
          );
        break;
      case 'working':
        body = (
          <p class="auth-status" role="status">
            {messages.signIn.working}
          </p>
        );
        break;
      case 'refused':
      case 'failed':
        body = (
          <>
            <p class="auth-status" role="status">
              {state.kind === 'refused'
                ? refusalLine(messages, state.reason)
                : messages.signIn.failed}
            </p>
            {requestNew}
          </>
        );
        break;
      case 'signed-in':
        body = <SignedIn messages={messages} created={state.accountCreated} />;
        break;
    }
  }

  const ready = probe !== 'probing' && state.kind !== 'working';
  return (
    <article class="page auth-page" {...(ready ? { 'data-ready': '' } : {})}>
      <h1>{messages.signIn.continueTitle}</h1>
      {body}
    </article>
  );
}
