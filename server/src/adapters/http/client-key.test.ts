import { readFileSync } from 'node:fs';

import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { clientAddress, trustedPeers } from './client-key.js';

describe('trustedPeers', () => {
  it('matches IPv4, IPv4-mapped and IPv6 peers inside the ranges only', () => {
    const trusted = trustedPeers(['172.16.0.0/12', 'fd00::/8']);
    for (const peer of ['172.18.0.3', '::ffff:172.18.0.3', 'fd12::1']) {
      expect(trusted(peer), peer).toBe(true);
    }
    for (const peer of ['172.32.0.1', '::ffff:8.8.8.8', '2001:db8::1', '', 'proxy', undefined]) {
      expect(trusted(peer), String(peer)).toBe(false);
    }
  });
});

describe('clientAddress', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['2001:db8::1', '2001:db8::1'],
    // Not something an `inet` column accepts: the socket's address is recorded instead.
    ['fe80::1%eth0', '127.0.0.1'],
    ['garbage', '127.0.0.1'],
  ])('reads %s as %s', async (header, expected) => {
    const app = Fastify();
    app.get('/', (request) => ({ ip: clientAddress(request, 'cf-connecting-ip') }));
    const response = await app.inject({ url: '/', headers: { 'cf-connecting-ip': header } });
    expect(response.json()).toEqual({ ip: expected });
    await app.close();
  });
});

describe('the origin proxy (infra/proxy/nginx.conf)', () => {
  const conf = readFileSync(new URL('../../../../infra/proxy/nginx.conf', import.meta.url), 'utf8');
  const ranges = [
    ...(/geo \$from_cloudflare \{([^}]*)\}/u.exec(conf)?.[1] ?? '').matchAll(
      /^\s*(\S+\/\d+) 1;$/gmu,
    ),
  ].map((match) => match[1] ?? '');

  it('believes the client header only from well-formed Cloudflare ranges', () => {
    const trusted = trustedPeers(ranges);
    expect(ranges.length).toBeGreaterThan(20);
    expect(trusted('104.16.0.1')).toBe(true);
    expect(trusted('2606:4700::1')).toBe(true);
    expect(trusted('198.51.100.9')).toBe(false);
    expect(trusted('172.18.0.1')).toBe(false);
  });

  it('never passes the raw header on', () => {
    // nginx forwards a client header unless it is set, and a location that sets any header
    // inherits none: every server or location with its own list must name this one.
    const values = [...conf.matchAll(/proxy_set_header CF-Connecting-IP (\S+);/gu)].map(
      (match) => match[1],
    );
    expect(values).toEqual(['$edge_client_ip', '$edge_client_ip']);
    expect(conf.match(/proxy_set_header Host /gu)).toHaveLength(values.length);
    expect(conf.match(/\$http_cf_connecting_ip/gu)).toHaveLength(1);
  });
});
