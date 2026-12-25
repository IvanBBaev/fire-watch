import { describe, expect, it } from 'vitest';

import { createGibsTileClient, GIBS_TILE_MAX_BYTES } from './gibs-tile-client.js';

const REQUEST = {
  layer: 'LAYER',
  matrixSet: 'SET',
  zoom: 9,
  day: '2026-08-07',
  x: 292,
  y: 189,
} as const;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);

function client(respond: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(respond());
  }) as typeof globalThis.fetch;
  return { calls, client: createGibsTileClient({ fetch }) };
}

const jpeg = (body: Uint8Array<ArrayBuffer>, type = 'image/jpeg') =>
  new Response(body, { headers: { 'content-type': type } });

describe('createGibsTileClient', () => {
  it('asks NASA for exactly one tile, sending no headers and following no redirect', async () => {
    const { client: gibs, calls } = client(() => jpeg(JPEG));
    expect(await gibs.fetchTile(REQUEST)).toEqual({ body: JPEG, error: null });
    expect(calls[0]?.url).toBe(
      'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/LAYER/default/2026-08-07/SET/9/189/292.jpg',
    );
    expect(calls[0]?.init?.redirect).toBe('error');
    expect(calls[0]?.init?.headers).toBeUndefined();
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['an error status', () => new Response('no', { status: 404 })],
    ['another type', () => jpeg(JPEG, 'text/html')],
    ['HTML labelled as a JPEG', () => jpeg(new TextEncoder().encode('<html>'))],
    ['an oversized body', () => jpeg(new Uint8Array(GIBS_TILE_MAX_BYTES + 1).fill(0xff))],
    ['a network failure', () => Promise.reject(new Error('reset'))],
  ])('turns %s into a value', async (_name, respond) => {
    const result = await client(respond).client.fetchTile(REQUEST);
    expect(result.body).toBeNull();
    expect(result.error).toMatch(/^GIBS tile request failed/);
  });
});
