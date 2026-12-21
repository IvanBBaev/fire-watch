import { describe, expect, it, vi } from 'vitest';
import { requestChannel } from './request-channel.js';

const email = 'reader@example.invalid';
const signal = new AbortController().signal;
describe('request an email alert channel', () => {
  it('only sends the address in a same-origin authenticated POST body', async () => {
    const request = vi.fn(() =>
      Promise.resolve(Response.json({ status: 'pending', channel_id: 'id' }, { status: 202 })),
    );
    expect(await requestChannel(' ' + email + ' ', signal, request)).toBe('pending');
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      '/api/v1/channels/email',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        mode: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'strict-origin',
        signal,
        body: JSON.stringify({ email }),
      }),
    );
  });
  it.each([
    [200, { status: 'confirmed', channel_id: 'id' }, 'confirmed'],
    [202, { status: 'confirmed', channel_id: 'id' }, 'failed'],
    [200, { status: 'pending', channel_id: 'id' }, 'failed'],
    [200, { status: 'confirmed' }, 'failed'],
    [503, { code: 'channel_unavailable' }, 'disabled'],
    [503, { detail: email }, 'failed'],
    [400, { code: 'invalid_email' }, 'invalid'],
    [401, {}, 'signed-out'],
    [429, {}, 'limited'],
  ] as const)('maps %s %j to %s', async (status, data, expected) => {
    expect(
      await requestChannel(email, signal, () => Promise.resolve(Response.json(data, { status }))),
    ).toBe(expected);
  });
  it('does not send blank addresses or retry an uncertain submission', async () => {
    const request = vi.fn(() => Promise.reject(new Error('offline')));
    expect(await requestChannel(' ', signal, request)).toBe('invalid');
    expect(await requestChannel(email, signal, request)).toBe('failed');
    expect(request).toHaveBeenCalledTimes(1);
  });
});
