/**
 * Keeps the imagery handles current (ADR-001 A2.3): "clients refetch client-config on tab
 * wake / reconnect; a session with imagery on falls back to the basemap on its next fetch".
 *
 * Reuse the boot document when provided. Fetch on every wake and every reconnect — nothing on a timer, because
 * A2.3 accepts that an open, focused tab keeps drawing imagery until its next wake: that
 * lag is what the ceiling's headroom below the free tier pays for.
 *
 * Failure policy, the one asymmetry with the transport reader: a fetch that fails
 * (network, non-2xx, a body that is not JSON) keeps whatever is current, since a flaky
 * connection is not news about the quota; a document that *answers* without a valid block
 * turns imagery off, since that is exactly how the server says so. Responses that arrive
 * out of order are dropped, so a slow early answer never undoes a later one.
 */

import { readClientConfigDocument } from '../feed/client-config.js';
import type { PageLifecycle } from '../ports.js';
import type { ImageryHandles } from './imagery-config.js';
import { parseImageryHandles, sameImageryHandles } from './imagery-config.js';

export interface ImageryRefreshDeps {
  readonly fetchFn: typeof fetch;
  /** The client-config document (`ClientConfig.clientConfigUrl`). */
  readonly url: string;
  readonly lifecycle: PageLifecycle;
  /** Called with the new handles only when they actually change. */
  readonly onChange: (handles: ImageryHandles | null) => void;
}

export interface ImageryRefresh {
  /** Fetch once now; resolves when the answer (if any) has been applied. Never rejects. */
  refresh(): Promise<void>;
  start(initial?: { readonly document: unknown }): void;
  stop(): void;
  current(): ImageryHandles | null;
}

export function createImageryRefresh(deps: ImageryRefreshDeps): ImageryRefresh {
  let current: ImageryHandles | null = null;
  let issued = 0;
  let applied = 0;
  let unsubscribe: (() => void)[] = [];

  const apply = (document: unknown, sequence: number): void => {
    if (document === undefined || sequence < applied) return;
    applied = sequence;
    const handles = parseImageryHandles(document);
    if (sameImageryHandles(current, handles)) return;
    current = handles;
    deps.onChange(current);
  };

  const refresh = async (): Promise<void> => {
    const sequence = ++issued;
    apply(await readClientConfigDocument(deps.fetchFn, deps.url), sequence);
  };

  const onSignal = (): void => {
    void refresh();
  };

  return {
    refresh,
    start(initial): void {
      if (unsubscribe.length > 0) return;
      unsubscribe = [deps.lifecycle.onWake(onSignal), deps.lifecycle.onOnline(onSignal)];
      if (initial === undefined) void refresh();
      else apply(initial.document, ++issued);
    },
    stop(): void {
      for (const off of unsubscribe) off();
      unsubscribe = [];
    },
    current: () => current,
  };
}
