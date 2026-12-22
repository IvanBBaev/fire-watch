import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => {
  vi.useRealTimers();
});

async function loader(kind: 'settlements' | 'regions') {
  if (kind === 'regions') {
    const { loadRegionIndex, regionIndex, regionIndexState } = await import('./filters.js');
    return {
      load: loadRegionIndex,
      index: regionIndex,
      state: regionIndexState,
      asset: JSON.parse(
        readFileSync(new URL('../assets/geodata/oblasts.json', import.meta.url), 'utf8'),
      ) as unknown,
    };
  }
  const { loadGazetteer, gazetteer, gazetteerState } = await import('./place-search-data.js');
  return {
    load: loadGazetteer,
    index: gazetteer,
    state: gazetteerState,
    asset: { v: 1, scale: 1000, source: 'test', places: [['Place', 42000, 23000, 0, 4]] },
  };
}

it.each(['static', 'protected', 'land'] as const)(
  'releases the %s context loader after a stalled download',
  async (kind) => {
    const { loadStaticSources, staticSourcesState } = await import('./static-sources.js');
    const { loadProtectedSites, protectedSitesState } = await import('./protected-sites.js');
    const { loadLandCover, landCoverSentence } = await import('./land-cover.js');
    const load = { static: loadStaticSources, protected: loadProtectedSites, land: loadLandCover }[
      kind
    ];
    const stalled = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined));
    const first = load(stalled);
    expect(load(stalled)).toBe(first);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(stalled.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    await first;
    if (kind === 'static') expect(staticSourcesState.value).toBe('failed');
    if (kind === 'protected') expect(protectedSitesState.value).toBe('failed');
    if (kind === 'land') expect(landCoverSentence.value).toBeNull();
    const retry = vi.fn<typeof fetch>(() => Promise.resolve(new Response(null, { status: 404 })));
    await load(retry);
    expect(retry).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  },
);

it('aborts the asset request if the index module fails to load', async () => {
  const { readGeodata } = await import('./geodata.js');
  const stalled = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined));
  const unavailable = Promise.reject(new Error('missing module'));
  await expect(readGeodata('/data.json', stalled, unavailable)).rejects.toThrow('missing module');
  expect(stalled.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it('bounds a stalled index module even after the asset has arrived', async () => {
  const { readGeodata } = await import('./geodata.js');
  const pending = readGeodata(
    '/data.json',
    () => Promise.resolve(Response.json({})),
    new Promise<never>(() => undefined),
  );
  const result = expect(pending).rejects.toThrow('timed out');
  await vi.advanceTimersByTimeAsync(15_000);
  await result;
  expect(vi.getTimerCount()).toBe(0);
});

describe.each(['settlements', 'regions'] as const)('%s asset', (kind) => {
  it.each(['headers', 'body'])(
    'retries after stalled %s and ignores a late completion',
    async (stage) => {
      const { load, index, state, asset } = await loader(kind);
      let release!: () => void;
      const stalled = new Promise<void>((resolve) => {
        release = resolve;
      });
      const slow = vi.fn<typeof fetch>(async () => {
        if (stage === 'headers') await stalled;
        const response = Response.json(asset);
        if (stage === 'body') {
          vi.spyOn(response, 'json').mockImplementation(async () => {
            await stalled;
            return asset;
          });
        }
        return response;
      });
      const pending = load(slow);
      expect(load(slow)).toBe(pending);
      await vi.advanceTimersByTimeAsync(14_999);
      expect(state.value).toBe('loading');
      await vi.advanceTimersByTimeAsync(1);
      expect(state.value).toBe('failed');
      await pending;
      expect(slow.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
      expect(index.value).toBeNull();

      await load(() => Promise.resolve(Response.json(asset)));
      expect(state.value).toBe('ready');
      const loaded = index.value;
      expect(loaded).not.toBeNull();
      release();
      await vi.advanceTimersByTimeAsync(1);
      expect(index.value).toBe(loaded);
      expect(vi.getTimerCount()).toBe(0);
    },
  );
});
