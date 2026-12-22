/**
 * Settings: language and theme. Language switches load the other message catalog
 * (code-split, review 08 §5.2.7); theme writes 'fw:theme' and toggles `data-theme` on
 * <html>, with 'auto' following prefers-color-scheme live. Also hosts the alert-settings
 * disclaimer layer (TASKS I5) ahead of the alert settings themselves.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

import { fetchAccountExport } from '../../core/auth/account-export.js';
import { downloadBlob } from '../share/share-image.js';
import { zonePreviewEnabled } from '../../core/watch-zones.js';
import { lazy } from 'preact-iso';
import { SIGN_IN_PATH } from '../../core/auth/entry.js';
import type { Locale } from '../../core/types.js';
import type { ThemePreference } from '../logic/theme.js';
import { setThemePreference, themePreference } from '../theme.js';
import { authClient, authSession, noteSession, refreshSession } from '../auth.js';
import { useApp } from '../context.js';
import { newSignalSound, setNewSignalSound } from '../new-signals.js';

declare const __LOCAL_ZONE_PREVIEW__: boolean;
const WatchZones =
  typeof __LOCAL_ZONE_PREVIEW__ !== 'undefined' && __LOCAL_ZONE_PREVIEW__
    ? lazy(() => import('./watch-zones.js').then((m) => m.WatchZones))
    : null;

const exportStatus = {
  idle: '',
  waiting: 'Preparing your download…',
  requested: 'Download requested. Check your browser’s downloads.',
  unavailable: 'Account downloads are unavailable here.',
  'rate-limited': 'Too many download requests. Try again later.',
  failed: 'Could not download your data. Try again later.',
};

function AccountDownload() {
  const [status, setStatus] = useState<keyof typeof exportStatus>('idle');
  const current = useRef<AbortController | null>(null);
  useLayoutEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );
  const download = async () => {
    if (current.current || authSession.value !== 'signed-in') return;
    const controller = new AbortController();
    current.current = controller;
    setStatus('waiting');
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const result = await fetchAccountExport(controller.signal);
      if (current.current !== controller || authSession.value !== 'signed-in') return;
      if (controller.signal.aborted) setStatus('failed');
      else if (result === 'signed-out') noteSession('signed-out');
      else if (typeof result === 'string') setStatus(result);
      else {
        downloadBlob(result.blob, result.fileName);
        setStatus('requested');
      }
    } catch {
      if (current.current === controller) setStatus('failed');
    } finally {
      window.clearTimeout(timeout);
      if (current.current === controller) current.current = null;
    }
  };
  return (
    <div lang="en" class="account-download">
      <p id="export-privacy">
        The JSON file can include private details such as your saved locations. Keep it on a trusted
        device.
      </p>
      <button
        type="button"
        class="button-secondary"
        aria-describedby="export-privacy"
        disabled={status === 'waiting'}
        onClick={() => void download()}
      >
        Download my account data
      </button>
      <p class="auth-status" role="status">
        {exportStatus[status]}
      </p>
    </div>
  );
}

/**
 * The account section (TASKS I1): the signed-in indicator and sign-out, or the way to
 * sign in. Hidden until `GET /api/v1/account` answers 200 or 401: with auth off (404), or
 * with no answer at all, Settings looks exactly as it did before sign-in existed.
 */
function AccountSection() {
  const { messages } = useApp();
  const [logout, setLogout] = useState<'idle' | 'pending' | 'failed'>('idle');
  useEffect(() => {
    void refreshSession();
  }, []);
  const session = authSession.value;
  if (session !== 'signed-in' && session !== 'signed-out') return null;

  const onSignOut = (): void => {
    const client = authClient();
    if (client === null || logout === 'pending') return;
    setLogout('pending');
    void client.signOut().then((outcome) => {
      setLogout(outcome.kind === 'signed-out' ? 'idle' : 'failed');
      if (outcome.kind === 'signed-out') noteSession('signed-out');
    });
  };

  return (
    <section class="settings-group settings-account" aria-labelledby="settings-account">
      <h2 id="settings-account">{messages.signIn.accountTitle}</h2>
      {session === 'signed-in' ? (
        <>
          <p class="auth-status" role="status">
            {logout === 'failed' ? messages.signIn.failed : messages.signIn.signedIn}
          </p>
          <button
            type="button"
            class="button-secondary"
            disabled={logout === 'pending'}
            onClick={onSignOut}
          >
            {messages.signIn.signOut}
          </button>
          {WatchZones &&
            typeof window !== 'undefined' &&
            zonePreviewEnabled(__LOCAL_ZONE_PREVIEW__, window.location.origin) && <WatchZones />}
          {/* Unmount and cancel a private download as soon as logout starts. */}
          {logout !== 'pending' && <AccountDownload />}
        </>
      ) : (
        <>
          <p>{messages.signIn.accountNote}</p>
          <a class="back-link" href={SIGN_IN_PATH}>
            {messages.signIn.title}
          </a>
        </>
      )}
    </section>
  );
}

/**
 * Language options are labeled with their autonyms — a language's own name is a proper
 * noun, never translated, which is why these two words are data rather than catalog
 * copy. (A Messages field for them is requested as a contract change.)
 */
const LOCALE_OPTIONS: readonly { readonly locale: Locale; readonly autonym: string }[] = [
  { locale: 'bg', autonym: 'Български' },
  { locale: 'en', autonym: 'English' },
];

export function SettingsPage() {
  const { messages, locale, setLocale } = useApp();
  const currentTheme = themePreference.value;

  const themeOptions: readonly { readonly value: ThemePreference; readonly label: string }[] = [
    { value: 'light', label: messages.settings.themeLight },
    { value: 'dark', label: messages.settings.themeDark },
    { value: 'auto', label: messages.settings.themeAuto },
  ];

  return (
    <div class="page settings-page">
      <h1>{messages.nav.settings}</h1>
      <fieldset class="settings-group">
        <legend>{messages.settings.language}</legend>
        {LOCALE_OPTIONS.map((option) => (
          <label class="settings-option" key={option.locale}>
            <input
              type="radio"
              name="language"
              checked={locale === option.locale}
              onChange={() => {
                setLocale(option.locale);
              }}
            />
            <span>{option.autonym}</span>
          </label>
        ))}
      </fieldset>
      <fieldset class="settings-group">
        <legend>{messages.settings.theme}</legend>
        {themeOptions.map((option) => (
          <label class="settings-option" key={option.value}>
            <input
              type="radio"
              name="theme"
              checked={currentTheme === option.value}
              onChange={() => {
                setThemePreference(option.value);
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>
      {/* The new-signal sound (TASKS F): off by default. Switching it on is the user
          gesture that lets the browser play it later. */}
      <fieldset class="settings-group settings-new-signals">
        <legend>{messages.newSignals.soundTitle}</legend>
        <label class="settings-option">
          <input
            type="checkbox"
            checked={newSignalSound.value}
            onChange={(event) => {
              setNewSignalSound(event.currentTarget.checked);
            }}
          />
          <span>{messages.newSignals.soundLabel}</span>
        </label>
        <p>{messages.newSignals.soundNote}</p>
      </fieldset>
      {/* The alert-settings disclaimer layer (07 §5.5.4, 09 §3.4 — TASKS I5). There are no
          alert settings yet, so it stands alone and says so; when the I-track adds them,
          it belongs directly above their controls. */}
      <section class="settings-group settings-alerts" aria-labelledby="settings-alerts">
        <h2 id="settings-alerts">{messages.disclaimer.alertsTitle}</h2>
        <p>{messages.disclaimer.alertsNote}</p>
        <a class="disclaimer-link" href="/privacy#disclaimer">
          {messages.disclaimer.linkLabel}
        </a>
      </section>
      <AccountSection />
    </div>
  );
}
