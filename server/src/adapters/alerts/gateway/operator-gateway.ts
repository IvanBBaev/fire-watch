/**
 * The sender of the operator outbox (TASKS J1, GP-20): one due row per call, to the one
 * operator chat, through the same channel adapter code the user alerts use.
 *
 * It has none of the notification gateway's rules because none apply: there is no
 * recipient to resolve, no zone, no send budget. For the same reason the kill switch does
 * not stop it. The switch stops messages to users, and an operator who has just thrown it
 * still needs to know that the path works.
 */

import type { AlertChannelAdapter, RenderedAlert } from '../../../core/ports/alert-channel.js';
import type { OperatorOutboxQueue } from '../../../core/ports/operator-outbox.js';

/** Fixed operator copy, so there is nothing to render. */
export const CANARY_MESSAGE: RenderedAlert = {
  title: 'Fire Watch delivery check',
  body: 'Automatic test of the alert path. No action is needed.',
  footer: '',
  url: null,
};

export interface OperatorGatewayDeps {
  readonly queue: OperatorOutboxQueue;
  readonly channel: AlertChannelAdapter;
  readonly chatId: string;
  readonly now: () => number;
  /** Tells the off-box check that a canary was delivered. Never throws. */
  readonly onDelivered?: () => Promise<void>;
}

export type OperatorSendResult =
  | { readonly kind: 'idle' }
  | { readonly kind: 'delivered'; readonly id: string }
  | { readonly kind: 'failed'; readonly id: string; readonly error: string };

export interface OperatorGateway {
  runOnce(): Promise<OperatorSendResult>;
}

export function createOperatorGateway(deps: OperatorGatewayDeps): OperatorGateway {
  return {
    async runOnce() {
      const row = await deps.queue.claim(deps.now());
      if (row === null) return { kind: 'idle' };
      const outcome = await deps.channel.deliver({
        outboxId: `operator:${row.id}`,
        channel: deps.channel.channel,
        endpoint: deps.chatId,
        rendered: CANARY_MESSAGE,
        locale: 'en',
        ttlSeconds: 600,
      });
      if (outcome.kind === 'delivered') {
        await deps.queue.acknowledge(row.id, outcome.providerAckAt);
        await deps.onDelivered?.();
        return { kind: 'delivered', id: row.id };
      }
      // A permanent refusal is retried too: only the operator can fix the chat or the bot,
      // and the canary must recover by itself once they have.
      const error = outcome.kind === 'deferred' ? outcome.reason : outcome.error;
      await deps.queue.recordFailure(row.id, error);
      return { kind: 'failed', id: row.id, error };
    },
  };
}
