import { parseSnapshot } from '../core/feed/index.js';
import type { Snapshot } from '../core/types.js';

// Cache only the validated full public wire document. Never let a saved copy
// satisfy a live poll, advance its cursor, renew freshness or set a server clock.
const CACHE = 'fire-watch-public-snapshot-v1';

export async function saveSnapshot(url: string, body: unknown): Promise<void> {
  try {
    const cache = await caches.open(CACHE);
    await cache.put(url, Response.json(body));
  } catch {
    // Storage denied or full. Keep the online path independent of disk.
  }
}

export async function readSnapshot(url: string, show: (snapshot: Snapshot) => void): Promise<void> {
  try {
    const saved = await (await caches.open(CACHE)).match(url);
    if (!saved) return;
    const snapshot = parseSnapshot(await saved.json());
    if (!snapshot.partial) show(snapshot);
  } catch {
    // An incompatible schema or unavailable storage leaves the normal empty state.
  }
}
