/**
 * The `GibsTileClient` port over HTTP (R5-SEC-8): NASA GIBS WMTS REST.
 *
 * The same wire discipline as the GWIS point client: injected fetch, a short timeout because
 * a reader is waiting, no redirects, a body cap, failures as values. The body must be a JPEG
 * by type and by its first bytes, since the API serves it under its own origin. Nothing about
 * the reader is sent: no referrer, no forwarded address, no user agent of theirs.
 */

import type {
  GibsTileClient,
  GibsTileFetch,
  GibsTileRequest,
} from '../../core/ports/gibs-tile-client.js';
import { readBoundedBytes } from '../http/read-bounded-text.js';

export const GIBS_BASE_URL = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best';
export const GIBS_TILE_TIMEOUT_MS = 8_000;
/** A 256 px true-colour JPEG is 5 to 40 kB. */
export const GIBS_TILE_MAX_BYTES = 262_144;

export interface GibsTileClientOptions {
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetch?: typeof globalThis.fetch;
}

export function createGibsTileClient(options: GibsTileClientOptions = {}): GibsTileClient {
  const baseUrl = (options.baseUrl ?? GIBS_BASE_URL).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? GIBS_TILE_TIMEOUT_MS;
  const doFetch = options.fetch ?? globalThis.fetch;

  return {
    async fetchTile(request: GibsTileRequest): Promise<GibsTileFetch> {
      const { layer, day, matrixSet, zoom, y, x } = request;
      const url = `${baseUrl}/${layer}/default/${day}/${matrixSet}/${String(zoom)}/${String(y)}/${String(x)}.jpg`;
      try {
        const response = await doFetch(url, {
          signal: AbortSignal.timeout(timeoutMs),
          redirect: 'error',
        });
        const type = response.headers.get('content-type') ?? '';
        if (response.status !== 200 || !/^image\/jpeg\b/iu.test(type)) {
          await response.body?.cancel().catch(() => undefined);
          return failed(`answered ${String(response.status)} ${type}`);
        }
        const body = await readBoundedBytes(response, GIBS_TILE_MAX_BYTES);
        if (body === null) return failed('body exceeded the size cap');
        if (body[0] !== 0xff || body[1] !== 0xd8 || body[2] !== 0xff) return failed('not a JPEG');
        return { body, error: null };
      } catch (error) {
        return failed(error instanceof Error ? error.message : String(error));
      }
    },
  };
}

function failed(detail: string): GibsTileFetch {
  return { body: null, error: `GIBS tile request failed: ${detail}` };
}
