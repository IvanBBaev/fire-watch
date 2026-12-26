import { EXPLANATION_CODES } from '@fire-watch/contracts';
import { describe, expect, it, vi } from 'vitest';
import { readExplanation, zoneChoices, ZoneSessionExpired } from './alert-explanation.js';

const zone = '12345678-0000-4000-8000-000000000001';
const event = 'fw-2026-h7abc';
const signal = new AbortController().signal;
const decision = {
  pass: 'evaluation',
  decidedAt: '2026-09-10T14:00:00Z',
  ruleVersion: 'alert_gating_v1',
};
const missing = {
  code: 'not_evaluated',
  reason: null,
  pass: null,
  decidedAt: null,
  ruleVersion: null,
};
describe('private alert checker', () => {
  it('requests only zone choices and drops unexpected fields', async () => {
    const request = vi.fn(() =>
      Promise.resolve(Response.json({ zones: [{ id: zone, name: 'Home', extra: true }] })),
    );
    expect(await zoneChoices(signal, request)).toStrictEqual([{ id: zone, name: 'Home' }]);
    expect(request).toHaveBeenCalledWith(
      '/api/zones/choices',
      expect.objectContaining({
        signal,
        cache: 'no-store',
        credentials: 'same-origin',
        redirect: 'error',
      }),
    );
  });
  it.each(EXPLANATION_CODES)('accepts %s without rendering raw server copy', async (code) => {
    const request = vi.fn(() =>
      Promise.resolve(Response.json({ ...decision, code, reason: 'ignored', copy: 'ignored' })),
    );
    expect(await readExplanation(zone, event, signal, request)).toStrictEqual({
      ...decision,
      code,
    });
    expect(request).toHaveBeenCalledWith(
      '/api/zones/' + zone + '/events/' + event + '/explanation',
      expect.objectContaining({
        signal,
        cache: 'no-store',
        mode: 'same-origin',
        referrerPolicy: 'no-referrer',
      }),
    );
  });
  it.each(['2026-09-10', '2026-09-10T14:00:00', '2026-02-29T14:00:00Z'])(
    'rejects an ambiguous or impossible decision time %s',
    async (decidedAt) => {
      const body = { ...decision, code: 'sent_first_alert', decidedAt };
      await expect(
        readExplanation(zone, event, signal, () => Promise.resolve(Response.json(body))),
      ).rejects.toThrow('Invalid decision');
    },
  );
  it('only treats an explicit empty record as no decision', async () => {
    expect(
      await readExplanation(zone, event, signal, () => Promise.resolve(Response.json(missing))),
    ).toEqual({ code: 'not_evaluated' });
    for (const body of [
      { ...missing, reason: 'unknown' },
      { ...decision, code: 'unknown' },
      { ...decision, code: 'sent_first_alert', decidedAt: 'bad' },
      null,
    ]) {
      await expect(
        readExplanation(zone, event, signal, () => Promise.resolve(Response.json(body))),
      ).rejects.toThrow();
    }
  });
  it.each([401, 404, 503])(
    'only treats 401 as session expiry on both private lookups (%i)',
    async (status) => {
      const request = () => Promise.resolve(new Response(null, { status }));
      for (const lookup of [
        () => zoneChoices(signal, request),
        () => readExplanation(zone, event, signal, request),
      ]) {
        const error = await lookup().catch((cause: unknown) => cause);
        expect(error).toBeInstanceOf(Error);
        expect(error instanceof ZoneSessionExpired).toBe(status === 401);
      }
    },
  );
  it('refuses invalid identifiers before requesting anything', async () => {
    const request = vi.fn<typeof fetch>();
    await expect(readExplanation('../', event, signal, request)).rejects.toThrow();
    await expect(readExplanation(zone, 'event?other', signal, request)).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
});
