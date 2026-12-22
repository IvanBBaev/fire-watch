import { describe, expect, it, vi } from 'vitest';

import { fetchAccountExport } from './account-export.js';

const fileName = 'fire-watch-account-export-2026-12-21.json';
const headers = {
  'content-disposition': 'attachment; filename="' + fileName + '"',
  'content-type': 'application/json; charset=utf-8',
};
const signal = new AbortController().signal;

describe('signed-in account export', () => {
  it('passes the original attachment bytes through a private same-origin request', async () => {
    const body = '{"format":"account_export_v1"}\n';
    const result = await fetchAccountExport(signal, (path, options) => {
      expect(path).toBe('/api/v1/account/export');
      expect(options).toMatchObject({
        signal,
        credentials: 'same-origin',
        mode: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      });
      return Promise.resolve(new Response(body, { headers }));
    });
    if (typeof result === 'string') throw new Error('Expected file');
    expect(result.fileName).toBe(fileName);
    expect(await result.blob.text()).toBe(body);
  });
  it('does not request a private document when already cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const request = vi.fn<typeof fetch>();
    await expect(fetchAccountExport(controller.signal, request)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(request).not.toHaveBeenCalled();
  });

  it('ignores a late 401 after cancellation', async () => {
    const controller = new AbortController();
    const pending = fetchAccountExport(controller.signal, () =>
      Promise.resolve(new Response(null, { status: 401 })),
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('discards a blob that finishes after cancellation', async () => {
    const controller = new AbortController();
    const response = new Response(null, { headers });
    vi.spyOn(response, 'blob').mockImplementation(() => {
      controller.abort();
      return Promise.resolve(new Blob(['{}']));
    });
    await expect(
      fetchAccountExport(controller.signal, () => Promise.resolve(response)),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it.each([
    [401, 'signed-out'],
    [404, 'unavailable'],
    [429, 'rate-limited'],
  ] as const)('handles %i without rendering a server message', async (status, outcome) => {
    expect(
      await fetchAccountExport(signal, () => Promise.resolve(new Response('private', { status }))),
    ).toBe(outcome);
  });
  it('rejects fallback HTML, empty files, partial data and unexpected names', async () => {
    for (const response of [
      new Response('<html>'),
      new Response('', { headers }),
      new Response('{}', { headers, status: 206 }),
      new Response('{}', {
        headers: { ...headers, 'content-disposition': 'attachment; filename="other.json"' },
      }),
    ]) {
      await expect(fetchAccountExport(signal, () => Promise.resolve(response))).rejects.toThrow();
    }
  });
});
