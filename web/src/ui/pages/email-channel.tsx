import { useEffect, useRef, useState } from 'preact/hooks';
import { requestChannel, type ChannelRequestResult } from '../../core/auth/request-channel.js';
import { noteSession } from '../auth.js';

type ChannelStatus = Exclude<ChannelRequestResult, 'signed-out'> | 'working';
const messages: Record<ChannelStatus, string> = {
  working: 'Requesting confirmation…',
  pending: 'Check your test inbox. This address remains inactive until you confirm the link.',
  confirmed: 'This address is already confirmed.',
  disabled: 'Email delivery is disabled on this server.',
  invalid: 'Enter a valid test email address.',
  limited: 'Too many requests. Wait before requesting another link.',
  failed: 'Could not verify the request. Check your test inbox before trying again.',
};

export function EmailChannel() {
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
        Test email for alerts
        <input
          type="email"
          required
          maxLength={320}
          disabled={result === 'working'}
          onInput={() => setResult(null)}
        />
      </label>
      <p>
        Use an address you control. A new request replaces any earlier pending link for this
        address.
      </p>
      <button class="button-secondary" type="submit" disabled={result === 'working'}>
        Request confirmation
      </button>
      <p role="status">{result && messages[result]}</p>
    </form>
  );
}
