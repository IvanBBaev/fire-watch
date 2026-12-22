import { describe, it, expect, vi } from 'vitest';
import { confirmEmail } from './confirm-email.js';

const signal = new AbortController().signal;
const channelId = '13131313-0000-4000-8000-0000000000a1';
const token = 'c'.repeat(43);
describe('email alert confirmation', () => {
  it('exchanges the fragment only in a same-origin POST body without session cookies', async () => {
    const request = vi.fn(() =>
      Promise.resolve(Response.json({ status: 'confirmed', channel_id: channelId })),
    );
    expect(await confirmEmail(token, signal, request)).toBe('confirmed');
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      '/api/v1/channels/email/confirm',
      expect.objectContaining({
        signal,
        method: 'POST',
        mode: 'same-origin',
        referrerPolicy: 'strict-origin',
        redirect: 'error',
        cache: 'no-store',
        credentials: 'omit',
        body: JSON.stringify({ token }),
      }),
    );
  });
  it.each([
    ['link_invalid', 'invalid'],
    ['link_expired', 'expired'],
    ['link_used', 'used'],
    ['link_superseded', 'replaced'],
    ['channel_removed', 'removed'],
    ['other', 'failed'],
  ])('recognizes %s without displaying provider text', async (code, expected) => {
    expect(
      await confirmEmail(token, signal, () =>
        Promise.resolve(
          Response.json({ code, status: 'confirmed', detail: token }, { status: 400 }),
        ),
      ),
    ).toBe(expected);
  });
  it('rejects incomplete or contradictory acknowledgements without another POST', async () => {
    const confirmed = { status: 'confirmed', channel_id: channelId };
    for (const response of [
      Response.json({ status: 'confirmed' }),
      Response.json({ ...confirmed, channel_id: 'unknown' }),
      Response.json({ ...confirmed, code: 'link_used' }),
      new Response(JSON.stringify(confirmed), { headers: { 'content-type': 'text/plain' } }),
      Response.json(confirmed, { status: 202 }),
    ]) {
      const request = vi.fn(() => Promise.resolve(response));
      expect(await confirmEmail(token, signal, request)).toBe('failed');
      expect(request).toHaveBeenCalledTimes(1);
    }
  });
  it('never sends malformed links or mistakes a fallback page for consent', async () => {
    const request = vi.fn(() => Promise.resolve(new Response('<html>')));
    expect(await confirmEmail('short', signal, request)).toBe('invalid');
    expect(request).not.toHaveBeenCalled();
    expect(await confirmEmail(token, signal, request)).toBe('failed');
    expect(
      await confirmEmail(token, signal, () => Promise.resolve(new Response(null, { status: 503 }))),
    ).toBe('unavailable');
    expect(await confirmEmail(token, signal, () => Promise.reject(new Error('offline')))).toBe(
      'failed',
    );
  });
});
