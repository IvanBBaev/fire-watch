/** A copy button with a polite live line that reports the outcome. */

import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { useApp } from '../context.js';
import { copyText } from './clipboard.js';

type CopyStatus = 'idle' | 'copied' | 'failed';

export function CopyButton({
  copyKey,
  label,
  text,
}: {
  readonly copyKey: string;
  readonly label: string;
  readonly text: () => string;
}) {
  const { messages } = useApp();
  const [status, setStatus] = useState<CopyStatus>('idle');
  const request = useRef(0);
  // Keep the focused button mounted across polls, but retire old clipboard results.
  useLayoutEffect(() => {
    setStatus('idle');
    return () => {
      request.current++;
    };
  }, [copyKey]);
  const onClick = (): void => {
    const current = ++request.current;
    setStatus('idle');
    void copyText(text()).then((ok) => {
      if (current === request.current) setStatus(ok ? 'copied' : 'failed');
    });
  };
  return (
    <>
      <button type="button" class="button-secondary" onClick={onClick}>
        {label}
      </button>
      <span class="copy-status" role="status">
        {status === 'copied'
          ? messages.eventDetail.copied
          : status === 'failed'
            ? messages.eventDetail.copyFailed
            : ''}
      </span>
    </>
  );
}
