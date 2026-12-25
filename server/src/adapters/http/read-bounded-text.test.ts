import { describe, expect, it } from 'vitest';

import { readBoundedBytes, readBoundedText } from './read-bounded-text.js';

function streamed(chunks: readonly Uint8Array[]) {
  const state = { pulled: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        const chunk = chunks[state.pulled];
        if (chunk === undefined) return controller.close();
        state.pulled += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        state.cancelled = true;
      },
    },
    { highWaterMark: 0 },
  );
  return { response: new Response(body), state };
}

describe('readBoundedBytes', () => {
  it('returns a body of exactly the limit, joined across chunks', async () => {
    const { response, state } = streamed([Uint8Array.of(0, 255), Uint8Array.of(128)]);
    expect(await readBoundedBytes(response, 3)).toEqual(Uint8Array.of(0, 255, 128));
    expect(state.cancelled).toBe(false);
  });

  it('cancels at the first chunk past the limit and returns nothing', async () => {
    const { response, state } = streamed([1, 2, 3, 4].map((n) => Uint8Array.of(n, n)));
    expect(await readBoundedBytes(response, 3)).toBeNull();
    expect(state).toEqual({ pulled: 2, cancelled: true });
  });

  it('reads a missing body as empty', async () => {
    expect(await readBoundedBytes(new Response(null), 3)).toEqual(new Uint8Array(0));
  });
});

describe('readBoundedText', () => {
  it('refuses an oversized body but keeps a whole-character excerpt for diagnostics', async () => {
    const text = new TextEncoder().encode('aж');
    expect(await readBoundedText(streamed([text]).response, 2)).toBeNull();
    expect(await readBoundedText(streamed([text]).response, 2, 'excerpt')).toBe('a');
    expect(await readBoundedText(streamed([text]).response, 3)).toBe('aж');
  });
});
