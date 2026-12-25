/**
 * Who a request is from, for the purposes of a per-client cap: the probe surface's rate
 * limiter and the stream's connection cap must agree on it, or a client could be under
 * one cap and over the other for the same traffic.
 */

import { BlockList, isIP } from 'node:net';

import type { FastifyRequest } from 'fastify';

/**
 * Longer than any textual IP, v6 zones included. A key is an identity, not storage: an
 * edge header stuffed with garbage must not mint kilobyte-sized keys.
 */
export const MAX_CLIENT_KEY_LENGTH = 64;

/**
 * The edge-owned header when it is configured and present, the socket address otherwise.
 * The fallback keeps loopback traffic — the supervisor's probe, a curl over SSH — keyed
 * sanely on a box where the header is configured but the request never went through the
 * edge. See `HealthServerDeps.clientIpHeader` for why the header can be believed at all.
 */
export function clientKey(request: FastifyRequest, clientIpHeader: string | undefined): string {
  if (clientIpHeader !== undefined) {
    const raw = request.headers[clientIpHeader];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value !== undefined && value !== '') {
      return value.slice(0, MAX_CLIENT_KEY_LENGTH);
    }
  }
  return request.ip;
}

/**
 * The client's address for a record that must hold one (the staff audit's `inet` column).
 * {@link clientKey} is an identity and may be any short text; this is always an address.
 */
export function clientAddress(request: FastifyRequest, clientIpHeader: string | undefined): string {
  const key = clientKey(request, clientIpHeader);
  // Postgres refuses a zone index, which `isIP` accepts.
  return isIP(key) !== 0 && !key.includes('%') ? key : request.ip;
}

/**
 * Whether a socket peer may name the client, from CIDR ranges. Throws on anything that is
 * not one, so a typo is a failed start rather than a proxy that is never believed.
 */
export function trustedPeers(ranges: readonly string[]): (peer: string | undefined) => boolean {
  const list = new BlockList();
  for (const range of ranges) {
    const match = /^([0-9a-fA-F.:]+)\/(\d{1,3})$/u.exec(range);
    const address = match?.[1] ?? '';
    const prefix = Number(match?.[2] ?? Number.NaN);
    const family = isIP(address);
    if (family === 0 || !(prefix >= 1 && prefix <= (family === 4 ? 32 : 128))) {
      throw new RangeError(`not a CIDR range: ${JSON.stringify(range)}`);
    }
    list.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return (peer) => {
    // A dual-stack listener reports an IPv4 peer as `::ffff:a.b.c.d`.
    const address = (peer ?? '').replace(/^::ffff:(?=\d+\.)/iu, '');
    const family = isIP(address);
    return family !== 0 && list.check(address, family === 4 ? 'ipv4' : 'ipv6');
  };
}
