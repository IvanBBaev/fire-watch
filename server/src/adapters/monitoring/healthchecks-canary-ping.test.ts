import { describe, expect, it } from 'vitest';

import { createHealthchecksCanaryPing } from './healthchecks-canary-ping.js';

const BASE = 'https://hc-ping.example/secret-key';

function ping(reply: () => Promise<Response>) {
  const urls: string[] = [];
  const errors: string[] = [];
  const run = createHealthchecksCanaryPing({
    pingBaseUrl: `${BASE}/`,
    fetch: (url) => {
      urls.push(url as string);
      return reply();
    },
    onError: (reason) => errors.push(reason),
  });
  return { run, urls, errors };
}

describe('createHealthchecksCanaryPing', () => {
  it('posts to the alert-canary check', async () => {
    const { run, urls, errors } = ping(() => Promise.resolve(new Response('OK')));
    await run();
    expect(urls).toEqual([`${BASE}/alert-canary`]);
    expect(errors).toEqual([]);
  });

  it('reports a rejected or failed ping without throwing or quoting the URL', async () => {
    const missing = ping(() => Promise.resolve(new Response('', { status: 404 })));
    await missing.run();
    expect(missing.errors).toEqual(['canary ping rejected with HTTP 404']);

    const down = ping(() => Promise.reject(new Error(`connect ${BASE}/alert-canary failed`)));
    await down.run();
    expect(down.errors).toEqual(['connect <HEARTBEAT_URL>/alert-canary failed']);
  });
});
