import { describe, expect, it, vi } from 'vitest';
import { zoneChoices, ZoneSessionExpired } from './alert-explanation.js';
import { removeZone, saveZone, zonePreviewEnabled, type ZoneDraft } from './watch-zones.js';

const id = '12345678-0000-4000-8000-000000000001';
const draft: ZoneDraft = {
  place: { lat: 42.58123, lon: 23.28789 },
  name: ' Home ',
  radiusKm: 10,
  sensitivity: 'confirmed',
};
const signal = new AbortController().signal;
const zone = {
  id,
  name: 'Home',
  coarsened: true,
  radius_m: 10000,
  centre: { lat: 42.585, lon: 23.285 },
  min_score: 0.75,
};
describe('local watch-zone preview', () => {
  it('requires both explicit opt-in and a loopback origin', () => {
    expect(zonePreviewEnabled(true, 'http://127.0.0.1:8080')).toBe(true);
    expect(zonePreviewEnabled(undefined, 'http://localhost')).toBe(false);
    expect(zonePreviewEnabled(true, 'http://localhost.example.org')).toBe(false);
    expect(zonePreviewEnabled(true, 'https://example.org')).toBe(false);
  });
  it('sends only a snapped centre and keeps only labels and existing event links', async () => {
    const request = vi.fn(() =>
      Promise.resolve(
        Response.json(
          { zone, onboarding: [{ event_id: 'fw-2026-h7abc', distance_km: 2.1 }] },
          { status: 201 },
        ),
      ),
    );
    expect(await saveZone(draft, signal, request)).toEqual({
      zone: { name: 'Home', id },
      events: ['fw-2026-h7abc'],
    });
    expect(request).toHaveBeenCalledWith(
      '/api/v1/zones',
      expect.objectContaining({
        signal,
        method: 'POST',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        mode: 'same-origin',
        redirect: 'error',
        body: JSON.stringify({
          name: 'Home',
          lat: 42.585,
          lon: 23.285,
          radius_m: 10000,
          coarsen: true,
          min_score: 0.75,
        }),
      }),
    );
  });
  it('accepts a matching lower threshold without retaining the returned centre', async () => {
    const request = () =>
      Promise.resolve(
        Response.json({ zone: { ...zone, min_score: 0.45 }, onboarding: [] }, { status: 201 }),
      );
    expect(await saveZone({ ...draft, sensitivity: 'likely' }, signal, request)).toEqual({
      zone: { id, name: 'Home' },
      events: [],
    });
  });
  it.each([
    { centre: null },
    { centre: draft.place },
    { centre: { ...zone.centre, lat: 42.595 } },
    { centre: { ...zone.centre, lon: 23.295 } },
    { min_score: 0.45 },
    { min_score: undefined },
  ])('does not confirm or retry a mismatched write (%j)', async (mismatch) => {
    const request = vi.fn(() =>
      Promise.resolve(
        Response.json({ zone: { ...zone, ...mismatch }, onboarding: [] }, { status: 201 }),
      ),
    );
    await expect(saveZone(draft, signal, request)).rejects.toThrow('Unexpected zone');
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('rejects invalid input without a request', async () => {
    const request = vi.fn<typeof fetch>();
    for (const radiusKm of [1, 1.999, 31, NaN])
      await expect(saveZone({ ...draft, radiusKm }, signal, request)).rejects.toThrow();
    await expect(saveZone({ ...draft, name: '  ' }, signal, request)).rejects.toThrow();
    await expect(removeZone('../account', signal, request)).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
  it('does not retry or link arbitrary server paths after a write', async () => {
    const request = vi.fn(() =>
      Promise.resolve(
        Response.json({ zone, onboarding: [{ event_id: '../settings' }] }, { status: 201 }),
      ),
    );
    await expect(saveZone(draft, signal, request)).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
  });
  it.each([401, 429, 503])(
    'distinguishes expired zone sessions from errors (%i)',
    async (status) => {
      const request = () => Promise.resolve(new Response(null, { status }));
      for (const action of [
        () => zoneChoices(signal, request),
        () => saveZone(draft, signal, request),
        () => removeZone(id, signal, request),
      ]) {
        if (status === 401) await expect(action()).rejects.toBeInstanceOf(ZoneSessionExpired);
        else await expect(action()).rejects.not.toBeInstanceOf(ZoneSessionExpired);
      }
    },
  );
  it('requires a confirmed removal', async () => {
    const request = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    await removeZone(id, signal, request);
    expect(request).toHaveBeenCalledWith(
      '/api/v1/zones/' + id,
      expect.objectContaining({ method: 'DELETE', signal }),
    );
    await expect(
      removeZone(id, signal, () => Promise.resolve(new Response(null, { status: 404 }))),
    ).rejects.toThrow();
  });
});
