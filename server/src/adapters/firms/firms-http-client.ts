/**
 * The FIRMS Area API over HTTP — the only code that holds the MAP_KEY.
 *
 * FIRMS carries the key as a *path segment*, not a header or a query parameter:
 *
 *   https://firms.modaps.eosdis.nasa.gov/api/area/csv/<MAP_KEY>/<PRODUCT>/<AREA>/<DAYS>
 *
 * A key in a path is a key in every access log, proxy log, exception message and stack
 * trace the URL ever reaches. So the URL is assembled here and nowhere else, and every
 * error this module raises is redacted before it leaves — including errors raised by
 * `fetch` itself, which happily quote the URL they failed on.
 *
 * There is no retry. A failed poll is recorded as a failed poll (DATA-SOURCES §A1.1
 * pitfall 10) and the next cycle, ten to fifteen minutes later, is the retry — one that
 * is visible in the archive rather than hidden inside a call.
 */

import type { Clock } from '../../core/ports/clock.js';
import type {
  FirmsAreaClient,
  FirmsAreaQuery,
  FirmsAreaResponse,
  FirmsAvailabilityQuery,
  FirmsAvailabilityResponse,
} from '../../core/ports/firms-client.js';
import { readBoundedText } from '../http/read-bounded-text.js';

export const FIRMS_BASE_URL = 'https://firms.modaps.eosdis.nasa.gov/api/area/csv';

/** The same host, the same key-in-the-path shape, a different endpoint (pitfall 10). */
export const FIRMS_AVAILABILITY_BASE_URL =
  'https://firms.modaps.eosdis.nasa.gov/api/data_availability/csv';

/** Long enough for a slow day at NASA, short enough that a cycle cannot pile up. */
export const FIRMS_TIMEOUT_MS = 60_000;

/**
 * The most one detection CSV may weigh, in either mode. A row is about 90 bytes, so this
 * is some 700,000 rows: more than the ~600,000 estimated for Bulgaria plus the 100 km
 * buffer over a whole extreme year on every VIIRS sensor (reviews/03-geodata §5.7), where
 * the largest request here is ten days of one sensor. For scale, the file of one sensor
 * for the entire world was 5 MB for "24h" and 32 MB for seven days on 2026-12-23.
 */
export const FIRMS_MAX_CSV_BYTES = 64 * 1024 * 1024;

/** One short row per product; this only has to stop a body that is something else. */
export const FIRMS_MAX_AVAILABILITY_BYTES = 1024 * 1024;

/** How much of an unexpected body an error carries, in characters. */
const BODY_EXCERPT_CHARS = 200;

/** Up to four UTF-8 bytes per character of the diagnostic excerpt. */
const ERROR_BODY_MAX_BYTES = BODY_EXCERPT_CHARS * 4;

export interface FirmsHttpClientOptions {
  readonly mapKey: string;
  /** Stamps `available_at` the moment the body is in our hands. */
  readonly clock: Clock;
  readonly baseUrl?: string;
  /**
   * Where `fetchDataAvailability` asks. Defaults to {@link FIRMS_AVAILABILITY_BASE_URL},
   * or — when `baseUrl` points somewhere else, as a fake server does — to the same host
   * with the endpoint swapped. A test that redirects the area fetch and still reached NASA
   * for availability would be a test that talks to the internet without saying so.
   */
  readonly availabilityBaseUrl?: string;
  readonly timeoutMs?: number;
  /** Largest area CSV accepted. Defaults to {@link FIRMS_MAX_CSV_BYTES}. */
  readonly maxCsvBytes?: number;
  /** Injected so the test never opens a socket. */
  readonly fetch?: typeof globalThis.fetch;
}

export class FirmsHttpError extends Error {
  override readonly name = 'FirmsHttpError';
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.status = status;
  }
}

export function createFirmsHttpClient(options: FirmsHttpClientOptions): FirmsAreaClient {
  const mapKey = assertMapKey(options.mapKey);
  const baseUrl = (options.baseUrl ?? FIRMS_BASE_URL).replace(/\/+$/, '');
  const availabilityBaseUrl = (options.availabilityBaseUrl ?? availabilityBaseFor(baseUrl)).replace(
    /\/+$/,
    '',
  );
  const timeoutMs = options.timeoutMs ?? FIRMS_TIMEOUT_MS;
  const maxCsvBytes = options.maxCsvBytes ?? FIRMS_MAX_CSV_BYTES;
  const doFetch = options.fetch ?? globalThis.fetch;
  const redact = (text: string): string => text.split(mapKey).join('<MAP_KEY>');

  /**
   * One GET, one CSV body, every failure redacted. `label` is what the operator sees —
   * the product, never the URL, because the URL is the key.
   */
  const fetchCsv = async (url: string, label: string, maxBytes: number): Promise<string> => {
    let httpResponse: Response;
    try {
      httpResponse = await doFetch(url, {
        headers: { accept: 'text/csv' },
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'error',
      });
    } catch (error) {
      // `fetch` quotes the URL it failed on, and the URL is the key.
      throw new FirmsHttpError(
        `FIRMS request failed for ${label}: ${redact(describe(error))}`,
        null,
      );
    }

    if (!httpResponse.ok) {
      // Redact before the excerpt: a key cut in half no longer matches the key.
      const body = dropCutKey(redact(await readBodySafely(httpResponse)), mapKey);
      throw new FirmsHttpError(
        `FIRMS returned ${String(httpResponse.status)} for ${label}: ${excerpt(body)}`,
        httpResponse.status,
      );
    }

    let csv: string | null;
    try {
      csv = await readBoundedText(httpResponse, maxBytes);
    } catch (error) {
      throw new FirmsHttpError(
        `FIRMS response body was unreadable for ${label}: ${redact(describe(error))}`,
        httpResponse.status,
      );
    }
    if (csv === null) {
      throw new FirmsHttpError(
        `FIRMS response body for ${label} is over the ${String(maxBytes)}-byte limit`,
        httpResponse.status,
      );
    }
    return csv;
  };

  return {
    async fetchArea(query: FirmsAreaQuery): Promise<FirmsAreaResponse> {
      const csv = await fetchCsv(areaUrl(baseUrl, mapKey, query), query.product, maxCsvBytes);

      // Read the clock only once the body is complete: `available_at` is when the rows
      // were in our hands, and on a slow transfer the gap is minutes, not milliseconds.
      return { csv, availableAt: options.clock.now() };
    },

    async fetchDataAvailability(query: FirmsAvailabilityQuery): Promise<FirmsAvailabilityResponse> {
      const csv = await fetchCsv(
        availabilityUrl(availabilityBaseUrl, mapKey, query.product),
        `${query.product} availability`,
        FIRMS_MAX_AVAILABILITY_BYTES,
      );

      return { csv, fetchedAt: options.clock.now() };
    },
  };
}

/**
 * `.../<MAP_KEY>/<PRODUCT>/<AREA>/<DAY_RANGE>[/<START_DATE>]`. Each segment is encoded,
 * so a malformed product or area can never escape into the path and address a different
 * endpoint — with one deliberate exception: the comma that separates the bbox ordinates.
 *
 * A comma is a sub-delimiter, legal unencoded in a path segment (RFC 3986 §3.3), and it
 * is what the documented URL looks like. Sending `%2C` relies on the server decoding the
 * path before it routes, which is a bet with no upside: it would fail as a 404 whose body
 * we redact, in the middle of a season we cannot re-poll.
 */
export function areaUrl(baseUrl: string, mapKey: string, query: FirmsAreaQuery): string {
  if (!Number.isInteger(query.dayRange) || query.dayRange < 1 || query.dayRange > 10) {
    throw new RangeError(`day_range must be an integer in 1..10, got ${String(query.dayRange)}`);
  }
  const segments = [
    mapKey,
    query.product,
    query.area,
    String(query.dayRange),
    ...(query.startDate === undefined ? [] : [query.startDate]),
  ];
  return `${baseUrl}/${segments.map(encodePathSegment).join('/')}`;
}

/** `.../data_availability/csv/<MAP_KEY>/<SOURCE>` — the key is a path segment here too. */
export function availabilityUrl(baseUrl: string, mapKey: string, product: string): string {
  if (product.trim() === '') {
    throw new RangeError('a data-availability query needs a product');
  }
  return `${baseUrl}/${[mapKey, product].map(encodePathSegment).join('/')}`;
}

/**
 * The availability endpoint that belongs to a given area endpoint.
 *
 * The two differ by one path segment, so a `baseUrl` override — a fake server in a test, a
 * mirror in an emergency — carries over instead of silently splitting the client across two
 * hosts. A `baseUrl` that is not an area endpoint gets the documented default, because
 * guessing a second endpoint out of an unrecognised URL is how a poller ends up asking
 * something arbitrary for its health.
 */
function availabilityBaseFor(baseUrl: string): string {
  return baseUrl.endsWith('/area/csv')
    ? `${baseUrl.slice(0, -'/area/csv'.length)}/data_availability/csv`
    : FIRMS_AVAILABILITY_BASE_URL;
}

function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/%2C/g, ',');
}

/**
 * A key that is empty, padded or not a single path segment is a misconfiguration, and it
 * has to fail at wiring time. Discovering it at 03:00 through a 404 whose message we
 * deliberately redact is the worst possible time.
 */
function assertMapKey(mapKey: string): string {
  if (!/^[A-Za-z0-9_-]{16,}$/.test(mapKey)) {
    throw new RangeError(
      'FIRMS map key must be at least 16 characters of [A-Za-z0-9_-] and nothing else — ' +
        'a stray slash, space or newline would rewrite the request path ' +
        `(got ${String(mapKey.length)} characters)`,
    );
  }
  return mapKey;
}

function describe(error: unknown): string {
  if (error instanceof Error) {
    const cause = error.cause instanceof Error ? ` (${error.cause.message})` : '';
    return `${error.message}${cause}`;
  }
  return String(error);
}

async function readBodySafely(httpResponse: Response): Promise<string> {
  try {
    return (await readBoundedText(httpResponse, ERROR_BODY_MAX_BYTES, 'excerpt')) ?? '';
  } catch {
    return '<unreadable body>';
  }
}

/**
 * Drops the start of a key that the byte limit cut off at the end of the body. Collapsing
 * whitespace can pull the end of the body into the excerpt, so its distance from the
 * excerpt is no protection. A whole body that happens to end like this loses a few characters.
 */
function dropCutKey(body: string, mapKey: string): string {
  for (let length = mapKey.length - 1; length > 0; length -= 1) {
    if (body.endsWith(mapKey.slice(0, length))) return body.slice(0, -length);
  }
  return body;
}

function excerpt(body: string): string {
  const collapsed = body.replace(/\s+/g, ' ').trim();
  return collapsed.length > BODY_EXCERPT_CHARS
    ? `${collapsed.slice(0, BODY_EXCERPT_CHARS)}…`
    : collapsed;
}
