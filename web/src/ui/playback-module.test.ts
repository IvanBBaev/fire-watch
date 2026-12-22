import { afterEach, expect, it, vi } from 'vitest';

import { loadReplayModule, replayModule } from './playback-loader.js';
import * as replay from './playback-replay.js';

afterEach(() => {
  vi.useRealTimers();
});

it('shares a pending import, allows retries and ignores the original late result', async () => {
  vi.useFakeTimers();
  let release!: () => void;
  const stalled = vi.fn(
    () =>
      new Promise<typeof replay>((resolve) => {
        release = () => resolve(replay);
      }),
  );
  const first = loadReplayModule(stalled);
  expect(loadReplayModule(stalled)).toBe(first);
  expect(stalled).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(14_999);
  expect(replayModule.peek()).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);
  expect(await first).toBeNull();
  expect(replayModule.peek()).toBeNull();

  const failed = loadReplayModule(() => Promise.reject(new Error('offline')));
  expect(await failed).toBeNull();
  release();
  await vi.advanceTimersByTimeAsync(1);
  expect(replayModule.peek()).toBeNull();

  const recovered = vi.fn(() => Promise.resolve(replay));
  expect(await loadReplayModule(recovered)).toBe(replay);
  expect(await loadReplayModule(recovered)).toBe(replay);
  expect(recovered).toHaveBeenCalledTimes(1);
  expect(replayModule.peek()).toBe(replay);
  expect(vi.getTimerCount()).toBe(0);
});
