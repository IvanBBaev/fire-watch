import { useEffect, useRef, useState } from 'preact/hooks';
import { requestChannel, type ChannelRequestResult } from '../../core/auth/request-channel.js';
import { ZONE_PREVIEW_COPY } from '../../core/i18n/zone-preview-copy.js';
import { noteSession } from '../auth.js';
import { useApp } from '../context.js';

type ChannelStatus = Exclude<ChannelRequestResult, 'signed-out'> | 'working';
export function EmailChannel() {
  const copy = ZONE_PREVIEW_COPY[useApp().locale].email;
  const [result, setResult] = useState<ChannelStatus | null>(null);
  const current = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );
  const submit = async (input: HTMLInputElement) => {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setResult('working');
    const timer = window.setTimeout(() => controller.abort(), 15000);
    const outcome = await requestChannel(input.value, controller.signal);
    window.clearTimeout(timer);
    if (current.current !== controller) return;
    current.current = null;
    if (outcome !== 'invalid') input.value = '';
    if (controller.signal.aborted) setResult('failed');
    else if (outcome === 'signed-out') noteSession('signed-out');
    else setResult(outcome);
  };
  return (
    <form
      class="auth-form settings-group email-channel"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        const input = event.currentTarget.querySelector('input');
        if (input) void submit(input);
      }}
    >
      <label>
        {copy.label}
        <input
          type="email"
          required
          maxLength={320}
          disabled={result === 'working'}
          onInput={() => setResult(null)}
        />
      </label>
      <p>{copy.note}</p>
      <button class="button-secondary" type="submit" disabled={result === 'working'}>
        {copy.request}
      </button>
      <p role="status">{result && copy.results[result]}</p>
    </form>
  );
}
