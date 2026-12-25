import { lintAlertText } from '@fire-watch/contracts';
import { describe, expect, it } from 'vitest';

import type {
  AlertChannelAdapter,
  DeliveryOutcome,
  OutboundMessage,
} from '../../../core/ports/alert-channel.js';
import type { OperatorOutboxQueue } from '../../../core/ports/operator-outbox.js';
import { CANARY_MESSAGE, createOperatorGateway } from './operator-gateway.js';

const NOW = 1_785_670_200_000;

function setup(outcome: DeliveryOutcome, due = true) {
  const calls: string[] = [];
  const sent: OutboundMessage[] = [];
  const queue: OperatorOutboxQueue = {
    claim: () => Promise.resolve(due ? { id: '7', kind: 'canary' } : null),
    acknowledge: (id, at) => {
      calls.push(`ack ${id} ${String(at - NOW)}`);
      return Promise.resolve();
    },
    recordFailure: (id, error) => {
      calls.push(`fail ${id} ${error}`);
      return Promise.resolve();
    },
  };
  const channel: AlertChannelAdapter = {
    channel: 'telegram',
    deliver: (message) => {
      sent.push(message);
      return Promise.resolve(outcome);
    },
  };
  const gateway = createOperatorGateway({
    queue,
    channel,
    chatId: '-1001',
    now: () => NOW,
    onDelivered: () => {
      calls.push('ping');
      return Promise.resolve();
    },
  });
  return { gateway, calls, sent };
}

describe('createOperatorGateway', () => {
  it('pings only after the provider acknowledgement is stored', async () => {
    const { gateway, calls, sent } = setup({ kind: 'delivered', providerAckAt: NOW + 5 });
    expect(await gateway.runOnce()).toEqual({ kind: 'delivered', id: '7' });
    expect(calls).toEqual(['ack 7 5', 'ping']);
    expect(sent[0]).toMatchObject({ outboxId: 'operator:7', endpoint: '-1001' });
  });

  it('keeps the row and does not ping when the send fails, permanently or not', async () => {
    for (const outcome of [
      { kind: 'transient', error: 'down' },
      { kind: 'permanent', error: 'down', subscription: 'prune' },
    ] as const) {
      const { gateway, calls } = setup(outcome);
      expect(await gateway.runOnce()).toEqual({ kind: 'failed', id: '7', error: 'down' });
      expect(calls).toEqual(['fail 7 down']);
    }
  });

  it('sends nothing when no row is due', async () => {
    const { gateway, sent } = setup({ kind: 'delivered', providerAckAt: NOW }, false);
    expect(await gateway.runOnce()).toEqual({ kind: 'idle' });
    expect(sent).toEqual([]);
  });

  it('says nothing the never-send list forbids', () => {
    const text = `${CANARY_MESSAGE.title} ${CANARY_MESSAGE.body}`;
    expect(lintAlertText(text, { voice: 'own' })).toEqual([]);
  });
});
