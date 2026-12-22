import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  playbackActive,
  playbackStatus,
  resetPlaybackForTest,
  startPlayback,
  stopPlayback,
} from './playback.js';
import { loadReplayModule, startPlaybackSync, type PlaybackLoaderDeps } from './playback-loader.js';

beforeAll(async () => {
  await loadReplayModule();
});

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  resetPlaybackForTest();
  vi.useRealTimers();
});

describe('history requests', () => {
  it.each(['headers', 'body'])(
    'releases stalled %s and allows another request for the same range',
    async (stage) => {
      vi.useFakeTimers();
      const fetch = vi.fn<PlaybackLoaderDeps['fetch']>(() => {
        if (stage === 'headers') return new Promise<Response>(() => {});
        const response = Response.json({});
        response.json = () => new Promise<unknown>(() => {});
        return Promise.resolve(response);
      });
      dispose = startPlaybackSync({ fetch, urlTemplate: '/history/{range}' });
      startPlayback('3d');
      await vi.advanceTimersByTimeAsync(14_999);
      expect(playbackStatus.peek().kind).toBe('loading');
      await vi.advanceTimersByTimeAsync(1);
      expect(playbackStatus.peek().kind).toBe('unavailable');
      expect(playbackActive.peek()).toBe(false);
      expect(fetch.mock.calls[0]?.[1].aborted).toBe(true);
      startPlayback('3d');
      await vi.advanceTimersByTimeAsync(1);
      expect(fetch).toHaveBeenCalledTimes(2);
      stopPlayback();
      expect(fetch.mock.calls[1]?.[1].aborted).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('cancels the previous window and restarts a pending one on remount', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn<PlaybackLoaderDeps['fetch']>(() => new Promise<Response>(() => {}));
    const deps = { fetch, urlTemplate: '/history/{range}' };
    dispose = startPlaybackSync(deps);
    startPlayback('24h');
    await vi.advanceTimersByTimeAsync(1);
    startPlayback('7d');
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch.mock.calls[0]?.[1].aborted).toBe(true);
    expect(fetch.mock.calls[1]?.[1].aborted).toBe(false);
    dispose();
    expect(fetch.mock.calls[1]?.[1].aborted).toBe(true);
    dispose = startPlaybackSync(deps);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/history/24h',
      '/history/7d',
      '/history/7d',
    ]);
  });
});
