import { describe, expect, it } from 'vitest';

import { PROVIDER_MAX_BODY_BYTES, providerRequest } from './provider-http.js';

const SECRET = 'bot-secret-token';

function request(response: Response) {
  return providerRequest({
    fetch: () => Promise.resolve(response),
    url: 'https://provider.example/send',
    method: 'POST',
    headers: {},
    body: '{}',
    timeoutMs: 1_000,
    redact: [SECRET],
  });
}

/** Sends `first`, then `size` more bytes, and would keep going if it were not cancelled. */
function oversizedStream(first: string, size: number) {
  const seen = { cancelled: false, pulls: 0 };
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        seen.pulls += 1;
        if (seen.pulls === 1) controller.enqueue(new TextEncoder().encode(first));
        else if (seen.pulls === 2) controller.enqueue(new Uint8Array(size).fill(0x20));
        else controller.close();
      },
      cancel() {
        seen.cancelled = true;
      },
    },
    { highWaterMark: 0 },
  );
  return { seen, stream };
}

describe('providerRequest body limit', () => {
  it.each([200, 429])(
    'keeps the real status and headers of an oversized %i reply and stops reading it',
    async (status) => {
      const { seen, stream } = oversizedStream('{"ok":true}', PROVIDER_MAX_BODY_BYTES);
      const result = await request(
        new Response(stream, { status, headers: { 'retry-after': '7' } }),
      );
      if (result.status === null) throw new Error(result.error);
      expect(result.status).toBe(status);
      expect(result.headers.get('retry-after')).toBe('7');
      expect(result.rawBody).toBe('<oversized body>');
      expect(result.body).toBe('<oversized body>');
      expect(seen).toEqual({ cancelled: true, pulls: 2 });
    },
  );

  it('leaks no part of a secret that straddles the limit', async () => {
    const half = SECRET.slice(0, 8);
    const body = 'x'.repeat(PROVIDER_MAX_BODY_BYTES - half.length) + SECRET;
    const result = await request(new Response(body, { status: 400 }));
    expect(JSON.stringify(result)).not.toContain(half);
  });

  it('returns a body of exactly the limit whole and redacted', async () => {
    const body = SECRET.padStart(PROVIDER_MAX_BODY_BYTES, 'x');
    const result = await request(new Response(body, { status: 400 }));
    expect(result).toMatchObject({ status: 400, rawBody: body.replace(SECRET, '<redacted>') });
  });
});
