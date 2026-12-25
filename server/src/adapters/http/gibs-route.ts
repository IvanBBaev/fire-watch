/**
 * `GET /overlays/gibs/true-color/<day>/<y>/<x>.jpg` — one tile of NASA's daily true-colour
 * mosaic for the event page's before/after comparison (TASKS V2-E2, R5-SEC-8).
 *
 * What a response promises:
 *
 *   * **Not an open proxy.** The layer and zoom are fixed; the tile must lie over the covered
 *     area and the day must have happened (`core/imagery/gibs-tile.ts`). Anything else is
 *     refused before NASA is contacted. No query strings.
 *   * **NASA learns nothing about the reader.** The request is the server's own.
 *   * **Bounded cost.** A memory cache, one request per tile at a time, an hourly budget over
 *     all readers, and per client a request limit and an hourly share of that budget, so one
 *     client cannot spend it for everyone. The edge caches what the route answers.
 *   * **Relayed bytes.** The body is what NASA sent, checked only to be a JPEG; nothing here
 *     knows whether the picture is clear. The page carries the GIBS credit.
 */

import type { FastifyInstance } from 'fastify';

import { budgetClientKey } from '../../core/auth/auth-mail-budget.js';
import { createRateLimiter } from '../../core/http/rate-limiter.js';
import {
  isServedGibsTile,
  parseGibsTile,
  type GibsTileService,
} from '../../core/imagery/gibs-tile.js';
import type { Clock } from '../../core/ports/clock.js';
import { clientKey } from './client-key.js';
import { createProblemHandler, ProblemError, type ProblemObserver } from './problem.js';

/** Named because two places must agree on it: the route and the probe hook's exemption. */
export const GIBS_TILE_PATH = '/overlays/gibs/true-color/:day/:y/:x';

/** A panel is up to 18 tiles and a step of the date 9, so this is a brisk reader. */
export const DEFAULT_GIBS_RATE_LIMIT = 240;
export const DEFAULT_GIBS_RATE_LIMIT_WINDOW_MS = 60_000;

/**
 * Tiles one client may make us fetch from NASA per hour: twenty cold panels, and a fifth of
 * the budget all readers share (`DEFAULT_GIBS_UPSTREAM_BUDGET`). Warm tiles cost nothing.
 */
export const DEFAULT_GIBS_CLIENT_MISSES = 240;
export const DEFAULT_GIBS_CLIENT_MISS_WINDOW_MS = 3_600_000;

const RETRY_AFTER_SECONDS = 60;

export interface GibsRouteDeps {
  readonly service: GibsTileService;
  readonly clock: Clock;
  readonly onProblem?: ProblemObserver | undefined;
  readonly rateLimit?: { readonly limit: number; readonly windowMs: number } | undefined;
  readonly missLimit?: { readonly limit: number; readonly windowMs: number } | undefined;
  readonly clientIpHeader?: string | undefined;
}

export function registerGibsRoute(app: FastifyInstance, deps: GibsRouteDeps): void {
  const limiter = createRateLimiter({
    limit: deps.rateLimit?.limit ?? DEFAULT_GIBS_RATE_LIMIT,
    windowMs: deps.rateLimit?.windowMs ?? DEFAULT_GIBS_RATE_LIMIT_WINDOW_MS,
  });
  const misses = createRateLimiter({
    limit: deps.missLimit?.limit ?? DEFAULT_GIBS_CLIENT_MISSES,
    windowMs: deps.missLimit?.windowMs ?? DEFAULT_GIBS_CLIENT_MISS_WINDOW_MS,
  });

  void app.register((scope, _options, done) => {
    scope.setErrorHandler(createProblemHandler(deps.onProblem));
    scope.route<{ Params: { day: string; y: string; x: string } }>({
      method: ['GET', 'HEAD'],
      url: GIBS_TILE_PATH,
      handler: async (request, reply) => {
        const now = deps.clock.now();
        const client = clientKey(request, deps.clientIpHeader);
        const decision = limiter.check(client, now);
        if (!decision.allowed) {
          throw new ProblemError({
            status: 429,
            title: 'Too many requests',
            detail: 'Too many requests from this client; retry after the indicated delay.',
            code: 'rate_limited',
            retryAfterSeconds: decision.retryAfterSeconds,
          });
        }
        if (Object.keys(request.query as object).length > 0) {
          throw new ProblemError({
            status: 400,
            title: 'Invalid query',
            detail: 'This resource takes no query parameters.',
          });
        }
        const tile = parseGibsTile(request.params.day, request.params.y, request.params.x);
        if (tile === null || !isServedGibsTile(tile, now)) {
          throw new ProblemError({
            status: 404,
            title: 'No such tile',
            detail: 'Imagery is relayed only for past days over the covered area.',
          });
        }
        let retryAfterSeconds = RETRY_AFTER_SECONDS;
        const lookup = await deps.service.lookup(tile, () => {
          // An IPv6 client rotates inside its /64 for free, so the /64 is the client.
          const share = misses.check(budgetClientKey(client), now);
          if (!share.allowed) retryAfterSeconds = share.retryAfterSeconds;
          return share.allowed;
        });
        if (!lookup.ok) {
          // The body stays general; the log line says which limit or fault it was.
          const cause = new Error(
            `gibs relay: ${lookup.reason}${lookup.error === undefined ? '' : ` (${lookup.error})`}`,
          );
          if (lookup.reason === 'client_budget_exhausted') {
            throw new ProblemError(
              {
                status: 429,
                title: 'Too many requests',
                detail: 'Too much new imagery requested by this client; retry later.',
                code: 'rate_limited',
                retryAfterSeconds,
              },
              { cause },
            );
          }
          throw new ProblemError(
            {
              status: 503,
              title: 'Imagery temporarily unavailable',
              detail:
                lookup.reason === 'budget_exhausted'
                  ? 'The imagery relay is at capacity; retry later.'
                  : 'The upstream imagery service did not answer with a tile.',
              retryAfterSeconds,
            },
            { cause },
          );
        }
        const maxAge = Math.floor(lookup.maxAgeMs / 1000);
        return reply
          .header('cache-control', `public, max-age=${String(maxAge)}`)
          .header('x-content-type-options', 'nosniff')
          .type('image/jpeg')
          .send(Buffer.from(lookup.body));
      },
    });
    done();
  });
}
