/** Shared HTTP contract for the polling-only API journey and its scripted origin.
 * Test support only. No dependency on either implementation or on a test runner.
 */
import { type ClientConfigDocument } from './client-config.js';
import { FRESHNESS_STATES, FRESHNESS_STATUSES, type FreshnessRow } from './freshness.js';
import { isLifecycleState, SCORE_BUCKETS } from './lifecycle.js';

type Shape = Record<string, unknown>;
function check(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error('Polling contract mismatch: ' + label);
}
function object(value: unknown, label: string): asserts value is Shape {
  check(typeof value === 'object' && value !== null && !Array.isArray(value), label);
}
function list(value: unknown, label: string): unknown[] {
  check(Array.isArray(value), label);
  return value;
}
const text = (value: unknown) => typeof value === 'string';
const time = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const nullable = (test: (value: unknown) => boolean) => (value: unknown) =>
  value === null || test(value);
const oneOf = (values: readonly string[]) => (value: unknown) =>
  typeof value === 'string' && values.includes(value);

function fields(row: unknown, schema: Record<string, (value: unknown) => boolean>, label: string) {
  object(row, label);
  for (const [key, valid] of Object.entries(schema)) check(valid(row[key]), label + '.' + key);
}

function snapshot(body: unknown, partial: boolean): number {
  object(body, 'snapshot');
  check(
    body['type'] === 'FeatureCollection' &&
      body['schema_version'] === 2 &&
      body['partial'] === partial,
    'snapshot envelope',
  );
  check(time(body['generated_at']), 'generated_at');
  const mark = body['max_seq'];
  check(typeof mark === 'number' && Number.isSafeInteger(mark) && mark > 0, 'max_seq');
  const sources = list(body['sources'], 'sources');
  check(sources.length > 0, 'source rows');
  for (const row of sources)
    fields(row, { source_id: text, last_observed_at: nullable(time) }, 'source');
  const credits = list(body['attribution'], 'attribution');
  check(credits.length > 0, 'credits');
  for (const row of credits) fields(row, { id: text, source: text, text }, 'attribution');
  const features = list(body['features'], 'features');
  check(partial ? features.length === 0 : features.length > 0, 'features at current cursor');
  for (const feature of features) {
    object(feature, 'feature');
    check(feature['type'] === 'Feature' && text(feature['id']), 'feature identity');
    const geometry = feature['geometry'];
    object(geometry, 'geometry');
    const coords = list(geometry['coordinates'], 'coordinates');
    check(
      geometry['type'] === 'Point' && coords.length === 2 && coords.every(Number.isFinite),
      'point',
    );
    fields(
      feature['properties'],
      {
        id: (id) => id === feature['id'],
        seq: Number.isSafeInteger,
        status: isLifecycleState,
        score_bucket: oneOf(SCORE_BUCKETS),
        merged_into: nullable(text),
        first_observed_at: time,
        last_observed_at: time,
        detection_count: Number.isSafeInteger,
        place_name_bg: text,
        place_name_en: text,
        area_ha: nullable(Number.isFinite),
        next_pass_window: nullable((value) => {
          object(value, 'pass window');
          return time(value['start']) && time(value['end']);
        }),
        source_ids: nullable((value) => Array.isArray(value) && value.every(text)),
        static_source_verdict: nullable(oneOf(['clear', 'annotated'])),
      },
      'feature.properties',
    );
  }
  return mark;
}

const freshnessRow = {
  row: text,
  state: oneOf(FRESHNESS_STATES),
  lastSuccessAt: nullable(time),
  lastDataAt: nullable(time),
  ageSeconds: nullable(Number.isFinite),
  warnSeconds: Number.isFinite,
  criticalSeconds: Number.isFinite,
  consecutiveFailures: Number.isSafeInteger,
  pages: (v: unknown) => typeof v === 'boolean',
  mutedUntil: nullable(time),
  muteReason: nullable(text),
} satisfies Record<keyof FreshnessRow, (value: unknown) => boolean>;

export async function assertPollingOrigin(base: string, snapshotPath: string) {
  const read = async (
    path: string,
    status: number,
    headers: Record<string, string>,
    init?: RequestInit,
  ) => {
    const response = await fetch(base + path, { ...init, signal: AbortSignal.timeout(5000) });
    check(response.status === status, path + ' status ' + String(response.status));
    for (const [key, value] of Object.entries(headers)) {
      check(
        response.headers.get(key) === value,
        path + ' ' + key + ' received ' + String(response.headers.get(key)),
      );
    }
    return response;
  };
  const json = async (response: Response, media = 'application/json'): Promise<unknown> => {
    check(
      response.headers.get('content-type')?.split(';')[0] === media,
      response.url + ' media type',
    );
    return response.json();
  };
  const cors = { 'access-control-allow-origin': '*' };
  const config = await json(
    await read('/api/v1/client-config', 200, { ...cors, 'cache-control': 'public, max-age=30' }),
  );
  object(config, 'config');
  const expected: ClientConfigDocument = {
    transport: 'poll',
    poll_interval_ms: 5000,
    static_snapshot_url: null,
  };
  for (const [key, value] of Object.entries(expected))
    check(config[key] === value, 'config.' + key);
  const headers = {
    ...cors,
    'cache-control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=60',
  };
  const full = await read(snapshotPath, 200, headers);
  const mark = snapshot(await json(full), false);
  const etag = '"v2-' + String(mark) + '"';
  check(full.headers.get('etag') === etag, 'snapshot ETag');
  const validated = { ...headers, etag };
  const head = await read(snapshotPath, 200, validated, { method: 'HEAD' });
  check((await head.text()) === '', 'HEAD body');
  const cached = await read(snapshotPath, 304, validated, {
    headers: { 'if-none-match': 'W/' + etag },
  });
  check((await cached.text()) === '', '304 body');
  const initial = await read(snapshotPath + '?updated_after_seq=0', 200, validated);
  check(snapshot(await json(initial), false) === mark, 'zero cursor');
  const delta = await read(snapshotPath + '?updated_after_seq=' + String(mark), 200, validated);
  check(snapshot(await json(delta), true) === mark, 'delta cursor');
  const report = await json(
    await read('/api/health/freshness', 200, {
      'cache-control': 'no-store, max-age=0',
      'cdn-cache-control': 'no-store',
      'cloudflare-cdn-cache-control': 'no-store',
    }),
  );
  object(report, 'freshness');
  fields(
    report,
    { status: oneOf(FRESHNESS_STATUSES), budgetVersion: text, generatedAt: time },
    'freshness',
  );
  const rows = list(report['rows'], 'freshness rows');
  check(rows.length > 0, 'empty freshness report');
  for (const row of rows) fields(row, freshnessRow, 'freshness row');
  const stream = '/api/v1/stream';
  const problem = await json(
    await read(stream, 503, {
      ...cors,
      'retry-after': '60',
      'cache-control': 'no-store',
      'cdn-cache-control': 'no-store',
      'cloudflare-cdn-cache-control': 'no-store',
    }),
    'application/problem+json',
  );
  fields(
    problem,
    {
      type: (v) => v === 'about:blank',
      status: (v) => v === 503,
      title: text,
      detail: text,
      instance: (v) => v === stream,
      correlation_id: text,
    },
    'stream refusal',
  );
}
