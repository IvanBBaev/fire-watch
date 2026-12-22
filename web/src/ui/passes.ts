/** Shared attribution state. Map credits do not need the satellite forecast loader. */
import { computed, signal } from '@preact/signals';
import { CREDITS, renderCredit, type Credit } from '@fire-watch/contracts';

import type { Messages } from '../core/i18n/messages.js';
import type { Clock } from '../core/ports.js';
import type { PassesDoc } from '../core/passes.js';
import { passesCloudShown } from '../core/pass-metadata.js';
import { layersPanelOpen } from './layers.js';
import { creditRenderContext } from './logic/credits.js';

export type PassesStatus =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading'; readonly cell: string }
  /** No usable prediction: no server, the route refused the cell, or a body we cannot read. */
  | { readonly kind: 'unavailable'; readonly cell: string; readonly fetchedAtMs: number }
  | {
      readonly kind: 'ready';
      readonly cell: string;
      readonly doc: PassesDoc;
      /** Our monotonic clock when the copy arrived — only for deciding when to re-fetch. */
      readonly fetchedAtMs: number;
    };

export const passesStatus = signal<PassesStatus>({ kind: 'idle' });

/**
 * Whether forecast cloud is on screen now: the pass section is open and holds a document
 * with cloud values. The credits page reads it to owe the ECMWF credit (`cloudOn`).
 */
export const passesCloudOn = computed(() => {
  const status = passesStatus.value;
  return layersPanelOpen.value && status.kind === 'ready' && passesCloudShown(status.doc.cloud);
});

/** The CelesTrak credit, rendered from the contracts registry — never retyped here. */
export function celestrakCredit(
  clock: Pick<Clock, 'epochNow'>,
  messages: Pick<Messages, 'appTitle'>,
): { readonly text: string; readonly href: string | undefined } | null {
  const credit: Credit | undefined = CREDITS.find((entry) => entry.id === 'celestrak');
  if (credit === undefined) return null;
  return { text: renderCredit(credit, creditRenderContext(clock, messages)), href: credit.href };
}

/** Test seam. */
export function resetPassesForTest(): void {
  passesStatus.value = { kind: 'idle' };
}
