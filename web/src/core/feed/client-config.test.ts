import { describe, expect, it, vi } from 'vitest';

import type { LaunchTool } from '@fire-watch/contracts';

import { DEFAULT_CONFIG, showsTool } from '../config.js';
import { applyClientConfig, fetchClientConfig, parseClientConfig } from './client-config.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('parseClientConfig', () => {
  it('reads the three transport fields', () => {
    expect(
      parseClientConfig({
        transport: 'sse',
        poll_interval_ms: 60_000,
        static_snapshot_url: 'https://static.example/snapshot.json',
      }),
    ).toEqual({
      transport: 'sse',
      pollIntervalMs: 60_000,
      staticSnapshotUrl: 'https://static.example/snapshot.json',
    });
  });

  it('returns no overrides for a non-object', () => {
    for (const value of [null, undefined, 'poll', 42, [], true]) {
      expect(parseClientConfig(value)).toEqual({});
    }
  });

  it('drops each malformed field on its own and keeps the rest', () => {
    expect(
      parseClientConfig({
        transport: 'websocket',
        poll_interval_ms: 45_000,
        static_snapshot_url: 7,
      }),
    ).toEqual({ pollIntervalMs: 45_000 });
  });

  it('rejects poll intervals outside the sane range', () => {
    for (const bad of [0, -1, 4_999, 31 * 60_000, Number.NaN, Number.POSITIVE_INFINITY, '45000']) {
      expect(parseClientConfig({ poll_interval_ms: bad })).toEqual({});
    }
    expect(parseClientConfig({ poll_interval_ms: 5_000 })).toEqual({ pollIntervalMs: 5_000 });
    expect(parseClientConfig({ poll_interval_ms: 30 * 60_000 })).toEqual({
      pollIntervalMs: 30 * 60_000,
    });
    expect(parseClientConfig({ poll_interval_ms: 45_000.4 })).toEqual({ pollIntervalMs: 45_000 });
  });

  it('accepts an explicit null static url (no T2 copy) and ignores an empty string', () => {
    expect(parseClientConfig({ static_snapshot_url: null })).toEqual({ staticSnapshotUrl: null });
    expect(parseClientConfig({ static_snapshot_url: '' })).toEqual({});
  });

  it('reads the tools to show, and shows none without a readable list (R5-UX-6)', () => {
    const shown = (body: unknown, tool: LaunchTool) =>
      showsTool(applyClientConfig(DEFAULT_CONFIG, parseClientConfig(body)), tool);
    expect(shown({ launch_tools: ['measure', 'later'] }, 'measure')).toBe(true);
    expect(shown({ launch_tools: ['measure', 'later'] }, 'export')).toBe(false);
    for (const body of [{}, null, { launch_tools: 'measure' }, { launch_tools: null }]) {
      expect(shown(body, 'measure')).toBe(false);
    }
  });
});

describe('applyClientConfig', () => {
  it('maps transport onto sseEnabled and leaves untouched fields alone', () => {
    const on = applyClientConfig(DEFAULT_CONFIG, { transport: 'sse' });
    expect(on.sseEnabled).toBe(true);
    expect(on.pollIntervalMs).toBe(DEFAULT_CONFIG.pollIntervalMs);
    const off = applyClientConfig({ ...DEFAULT_CONFIG, sseEnabled: true }, { transport: 'poll' });
    expect(off.sseEnabled).toBe(false);
  });

  it('with no overrides returns an equal config', () => {
    expect(applyClientConfig(DEFAULT_CONFIG, {})).toEqual(DEFAULT_CONFIG);
  });

  it('can clear the static url', () => {
    const withStatic = { ...DEFAULT_CONFIG, staticSnapshotUrl: 'https://s/x.json' };
    expect(applyClientConfig(withStatic, { staticSnapshotUrl: null }).staticSnapshotUrl).toBeNull();
    expect(applyClientConfig(withStatic, {}).staticSnapshotUrl).toBe('https://s/x.json');
  });
});

describe('fetchClientConfig', () => {
  it('fetches the configured url with a JSON accept header and merges the answer', async () => {
    const calls: Array<[unknown, RequestInit | undefined]> = [];
    const fetchFn: typeof fetch = (input, init) => {
      calls.push([input, init]);
      return Promise.resolve(jsonResponse({ transport: 'sse', poll_interval_ms: 90_000 }));
    };
    const { config, document } = await fetchClientConfig(fetchFn, DEFAULT_CONFIG);
    expect(document).toEqual({ transport: 'sse', poll_interval_ms: 90_000 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toBe(DEFAULT_CONFIG.clientConfigUrl);
    expect(calls[0]?.[1]?.headers).toEqual({ accept: 'application/json' });
    expect(calls[0]?.[1]?.signal?.aborted).toBe(false);
    expect(config.sseEnabled).toBe(true);
    expect(config.pollIntervalMs).toBe(90_000);
  });

  it('aborts a stalled read after 1.5 s and reports the fallback once', async () => {
    vi.useFakeTimers();
    try {
      const fallback = vi.fn();
      const pending = fetchClientConfig(
        (_input, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          }),
        DEFAULT_CONFIG,
        fallback,
      );
      await vi.advanceTimersByTimeAsync(1_499);
      expect(fallback).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect((await pending).config).toBe(DEFAULT_CONFIG);
      expect(fallback).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns the defaults untouched on a network failure', async () => {
    const fetchFn: typeof fetch = () => Promise.reject(new TypeError('failed to fetch'));
    expect((await fetchClientConfig(fetchFn, DEFAULT_CONFIG)).config).toBe(DEFAULT_CONFIG);
  });

  it('returns the defaults on a non-2xx status without reading the body', async () => {
    const fetchFn: typeof fetch = () => Promise.resolve(jsonResponse({ transport: 'sse' }, 503));
    expect((await fetchClientConfig(fetchFn, DEFAULT_CONFIG)).config).toBe(DEFAULT_CONFIG);
  });

  it('returns the defaults when the body is not JSON', async () => {
    const fetchFn: typeof fetch = () =>
      Promise.resolve(
        new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }),
      );
    expect((await fetchClientConfig(fetchFn, DEFAULT_CONFIG)).config).toBe(DEFAULT_CONFIG);
  });

  it('a synchronous throw from the fetch function is also a failure, not a crash', async () => {
    const fetchFn = (() => {
      throw new Error('boom');
    }) as unknown as typeof fetch;
    expect((await fetchClientConfig(fetchFn, DEFAULT_CONFIG)).config).toBe(DEFAULT_CONFIG);
  });
});
