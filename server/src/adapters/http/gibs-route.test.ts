import { describe, expect, it } from 'vitest';
import Fastify from 'fastify';

import { createGibsTileService } from '../../core/imagery/gibs-tile.js';
import { VirtualClock } from '../../core/ports/clock.js';
import { registerGibsRoute } from './gibs-route.js';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const URL = '/overlays/gibs/true-color/2026-08-07/189/292.jpg';

function setup(options: { fail?: boolean; limit?: number; misses?: number } = {}) {
  let calls = 0;
  const clock = new VirtualClock('2026-08-20T12:00:00Z');
  const app = Fastify();
  const causes: unknown[] = [];
  registerGibsRoute(app, {
    clock,
    clientIpHeader: 'cf-connecting-ip',
    onProblem: ({ error }) => causes.push((error as Error).cause),
    ...(options.misses === undefined
      ? {}
      : { missLimit: { limit: options.misses, windowMs: 3_600_000 } }),
    service: createGibsTileService({
      clock,
      client: {
        fetchTile() {
          calls += 1;
          return Promise.resolve(
            options.fail === true ? { body: null, error: 'down' } : { body: JPEG, error: null },
          );
        },
      },
    }),
    ...(options.limit === undefined
      ? {}
      : { rateLimit: { limit: options.limit, windowMs: 60_000 } }),
  });
  return {
    get: (url: string, ip = '203.0.113.7') =>
      app.inject({ method: 'GET', url, headers: { 'cf-connecting-ip': ip } }),
    calls: () => calls,
    causes,
  };
}

describe('GET /overlays/gibs/true-color/:day/:y/:x', () => {
  it('relays the tile as a cacheable JPEG', async () => {
    const { get } = setup();
    const response = await get(URL);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/jpeg');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['cache-control']).toBe('public, max-age=604800');
    expect(new Uint8Array(response.rawPayload)).toEqual(JPEG);
  });

  it.each([
    '/overlays/gibs/true-color/2026-08-21/189/292.jpg',
    '/overlays/gibs/true-color/2026-08-07/100/100.jpg',
    '/overlays/gibs/true-color/2026-08-07/189/292.png',
    '/overlays/gibs/true-color/2026-08-07/%2e%2e%2f/292.jpg',
    '/overlays/gibs/other-layer/2026-08-07/189/292.jpg',
  ])('answers 404 to %s without asking NASA', async (url) => {
    const { get, calls } = setup();
    expect((await get(url)).statusCode).toBe(404);
    expect(calls()).toBe(0);
  });

  it('refuses a query string, which would split the cache', async () => {
    const { get, calls } = setup();
    expect((await get(`${URL}?v=1`)).statusCode).toBe(400);
    expect(calls()).toBe(0);
  });

  it('answers 503 with a retry when NASA fails, and 429 past the client limit', async () => {
    const failing = await setup({ fail: true }).get(URL);
    expect(failing.statusCode).toBe(503);
    expect(failing.headers['retry-after']).toBe('60');
    const { get } = setup({ limit: 1 });
    await get(URL);
    expect((await get(URL)).statusCode).toBe(429);
  });

  it('holds one client to its share of new tiles while others still get theirs', async () => {
    const { get, calls } = setup({ misses: 1 });
    const other = URL.replace('292.jpg', '293.jpg');
    expect((await get(URL, '2001:db8::1')).statusCode).toBe(200);
    // The same /64 is the same client.
    const refused = await get(other, '2001:db8::2');
    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe('3600');
    // A tile already in memory costs no share.
    expect((await get(URL, '2001:db8::1')).statusCode).toBe(200);
    expect(calls()).toBe(1);
    expect((await get(other, '198.51.100.1')).statusCode).toBe(200);
  });

  it('tells the log why a tile was refused, and the reader nothing more', async () => {
    const { get, causes } = setup({ fail: true });
    const response = await get(URL);
    expect(String(causes[0])).toContain('upstream_failed (down)');
    expect(response.body).not.toContain('down)');
  });
});
