import { once } from 'node:events';
import { createServer, request as httpRequest } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { ProblemCode } from '@fire-watch/contracts';

export const AUTH_PREFIX = '/api/v1/auth/';
export const ACCOUNT_PATH = '/api/v1/account';
export const REQUEST_EMAIL_PATH = '/api/v1/channels/email';
export const CONFIRM_EMAIL_PATH = '/api/v1/channels/email/confirm';
export const EXPORT_PATH = ACCOUNT_PATH + '/export';
export const TEST_ZONE = '12345678-0000-4000-8000-000000000001';

/** How the fake auth routes answer. */
export type AuthMode =
  | { readonly kind: 'disabled' }
  | {
      readonly kind: 'enabled';
      readonly fallback?: 'continue' | 'logout';
      readonly incompleteConfirmation?: boolean;
      readonly shiftedZone?: boolean;
      readonly decisionFailure?: 401 | 503;
      readonly zoneFailure?: 401 | 503;
      readonly link?: 'sent' | 'rate-limited';
      /** Refuse `continue` with this problem, as the server's `AUTH_REFUSALS` would. */
      readonly continueRefusal?: { readonly title: string; readonly code: ProblemCode };
    };

export interface ProxiedRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly body: string;
}

export interface AuthProxy {
  readonly baseUrl: string;
  readonly requests: readonly ProxiedRequest[];
  setMode(mode: AuthMode): void;
  close(): Promise<void>;
}

/** A problem document; `code` is absent only where the server's is (Fastify's own 404). */
function problem(
  response: ServerResponse,
  status: number,
  title: string,
  code: ProblemCode | undefined,
  extra: Record<string, string> = {},
): void {
  response.writeHead(status, { 'content-type': 'application/problem+json', ...extra });
  response.end(
    JSON.stringify({ type: 'about:blank', title, status, ...(code === undefined ? {} : { code }) }),
  );
}

/** The proxy's one piece of server state: whether "the cookie" is set. */
interface FakeSession {
  signedIn: boolean;
}

/**
 * Mirrors `server/src/adapters/http/auth-route.ts` and the `GET` of `account-route.ts`
 * closely enough to drive the pages. The session is a flag here, not a cookie: what is
 * under test is what the page sends and shows, not the server's cookie handling.
 */
function answerAuth(
  mode: AuthMode,
  session: FakeSession,
  path: string,
  body: string,
  response: ServerResponse,
): void {
  if (mode.kind === 'disabled') {
    problem(response, 404, 'Not Found', undefined);
    return;
  }
  if (mode.fallback && path === AUTH_PREFIX + mode.fallback) {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><title>Fallback</title>');
    return;
  }
  if (path === ACCOUNT_PATH || path === EXPORT_PATH) {
    if (!session.signedIn) {
      problem(response, 401, 'Not signed in', 'not_signed_in');
      return;
    }
    if (path === EXPORT_PATH) {
      response.writeHead(200, {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        'content-disposition': 'attachment; filename="fire-watch-account-export-2026-12-21.json"',
      });
      response.end(JSON.stringify({ format: 'account_export_v1' }));
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    response.end(JSON.stringify({ signed_in: true, session_expires_at: '2099-01-01T00:00:00Z' }));
    return;
  }
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(body) as Record<string, unknown>;
  } catch {
    // Treated as an empty body below.
  }
  if (path === `${AUTH_PREFIX}link`) {
    if (typeof parsed['email'] !== 'string') {
      problem(response, 400, 'Invalid request body', 'invalid_body');
      return;
    }
    if (mode.link === 'rate-limited') {
      problem(response, 429, 'Too many sign-in links', 'rate_limited', { 'retry-after': '600' });
      return;
    }
    response.writeHead(202, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ status: 'sent' }));
    return;
  }
  if (path === `${AUTH_PREFIX}continue`) {
    if (typeof parsed['token'] !== 'string') {
      problem(response, 400, 'Invalid request body', 'invalid_body');
      return;
    }
    if (mode.continueRefusal !== undefined) {
      problem(response, 400, mode.continueRefusal.title, mode.continueRefusal.code);
      return;
    }
    session.signedIn = true;
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ account_created: true }));
    return;
  }
  if (path === `${AUTH_PREFIX}logout`) {
    session.signedIn = false;
    response.writeHead(204);
    response.end();
    return;
  }
  problem(response, 404, 'Not Found', undefined);
}

export async function startAuthProxy(upstream: string): Promise<AuthProxy> {
  const requests: ProxiedRequest[] = [];
  let mode: AuthMode = { kind: 'disabled' };
  const session: FakeSession = { signedIn: false };
  const upstreamUrl = new URL(upstream);

  const server: Server = createServer((incoming: IncomingMessage, response: ServerResponse) => {
    const chunks: Buffer[] = [];
    incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
    incoming.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      const url = incoming.url ?? '/';
      requests.push({
        method: incoming.method ?? 'GET',
        url,
        headers: { ...incoming.headers },
        body,
      });
      const path = url.split('?')[0] ?? url;
      if (mode.kind === 'enabled' && path === CONFIRM_EMAIL_PATH && incoming.method === 'POST') {
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(
          JSON.stringify(
            mode.incompleteConfirmation
              ? { status: 'confirmed' }
              : { status: 'confirmed', channel_id: TEST_ZONE },
          ),
        );
        return;
      }
      if (session.signedIn && path === REQUEST_EMAIL_PATH && incoming.method === 'POST') {
        response.writeHead(202, { 'content-type': 'application/json' });
        response.end(
          JSON.stringify({
            status: 'pending',
            channel_id: TEST_ZONE,
            expires_at: '2099-01-01T00:00:00Z',
          }),
        );
        return;
      }
      if (session.signedIn && path === '/api/zones/choices') {
        if (mode.kind === 'enabled' && mode.zoneFailure) {
          problem(response, mode.zoneFailure, 'Zone lookup failed', undefined);
          return;
        }
        response.writeHead(200, { 'content-type': 'application/json' });
        const zones =
          mode.kind === 'enabled' && mode.decisionFailure
            ? [{ id: TEST_ZONE, name: 'Private test zone' }]
            : [];
        response.end(JSON.stringify({ zones }));
        return;
      }
      if (
        session.signedIn &&
        mode.kind === 'enabled' &&
        mode.decisionFailure &&
        path === '/api/zones/' + TEST_ZONE + '/events/fw-2026-q7f3d/explanation'
      ) {
        problem(response, mode.decisionFailure, 'Decision lookup failed', undefined);
        return;
      }
      if (session.signedIn && path === '/api/v1/zones' && incoming.method === 'POST') {
        const data = JSON.parse(body) as {
          name: string;
          radius_m: number;
          coarsen: boolean;
          lat: number;
          lon: number;
          min_score: number;
        };
        response.writeHead(201, { 'content-type': 'application/json' });
        response.end(
          JSON.stringify({
            zone: {
              id: TEST_ZONE,
              name: data.name,
              radius_m: data.radius_m,
              coarsened: data.coarsen,
              min_score: data.min_score,
              centre: {
                lat: data.lat,
                lon: mode.kind === 'enabled' && mode.shiftedZone ? data.lon + 0.01 : data.lon,
              },
            },
            onboarding: [{ event_id: 'fw-2026-q7f3d', distance_km: 2.6 }],
          }),
        );
        return;
      }
      if (
        session.signedIn &&
        path === '/api/v1/zones/' + TEST_ZONE &&
        incoming.method === 'DELETE'
      ) {
        response.writeHead(204);
        response.end();
        return;
      }
      if (path.startsWith(AUTH_PREFIX) || path === ACCOUNT_PATH || path === EXPORT_PATH) {
        answerAuth(mode, session, path, body, response);
        return;
      }
      const forwarded = httpRequest(
        {
          hostname: upstreamUrl.hostname,
          port: upstreamUrl.port,
          method: incoming.method,
          // Exercise the API-mode event page only against the local harness snapshot.
          path:
            path === '/snapshot.json'
              ? url.replace('/snapshot.json', '/fixtures/snapshot.json')
              : url,
          headers: { ...incoming.headers, host: upstreamUrl.host },
        },
        (answer) => {
          response.writeHead(answer.statusCode ?? 502, answer.headers);
          answer.pipe(response);
        },
      );
      forwarded.on('error', () => {
        if (!response.headersSent) response.writeHead(502);
        response.end();
      });
      // The reader went away (a navigation, a closed stream): stop the upstream request too.
      // Not `incoming`'s 'close' — that fires as soon as the request body has been read.
      response.on('close', () => forwarded.destroy());
      forwarded.end(body.length > 0 ? body : undefined);
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    requests,
    setMode(next) {
      mode = next;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}
