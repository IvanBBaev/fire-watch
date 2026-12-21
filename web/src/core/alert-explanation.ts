import {
  EXPLANATION_CODES,
  EXPLANATION_PATH,
  ZONE_CHOICES_PATH,
  type ExplanationCode,
} from '@fire-watch/contracts';

export class ZoneSessionExpired extends Error {}

export interface ZoneChoice {
  readonly id: string;
  readonly name: string;
}
export type AlertExplanation =
  | { code: 'not_evaluated' }
  | {
      code: ExplanationCode;
      decidedAt: string;
      ruleVersion: string;
      pass: 'evaluation' | 'zone_creation';
    };
const zoneIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
async function read(path: string, signal: AbortSignal, request: typeof fetch): Promise<unknown> {
  const response = await request(path, {
    signal,
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { accept: 'application/json' },
  });
  if (response.status === 401) throw new ZoneSessionExpired();
  if (response.status !== 200) throw new Error('Private lookup unavailable');
  return response.json();
}

export async function zoneChoices(
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<ZoneChoice[]> {
  const data = await read(ZONE_CHOICES_PATH, signal, request);
  if (!record(data) || !Array.isArray(data['zones'])) throw new Error('Invalid zone list');
  return data['zones'].map((zone: unknown) => {
    if (
      !record(zone) ||
      typeof zone['id'] !== 'string' ||
      !zoneIdPattern.test(zone['id']) ||
      typeof zone['name'] !== 'string' ||
      !zone['name'].trim() ||
      zone['name'].length > 100
    )
      throw new Error('Invalid zone choice');
    return { id: zone['id'], name: zone['name'] };
  });
}

export async function readExplanation(
  zoneId: string,
  eventId: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<AlertExplanation> {
  if (!zoneIdPattern.test(zoneId) || !/^fw-[0-9]{4}-[0-9a-z]{5}$/u.test(eventId))
    throw new Error('Invalid selection');
  const path = EXPLANATION_PATH.replace(':zoneId', zoneId).replace(':publicId', eventId);
  const data = await read(path, signal, request);
  if (!record(data)) throw new Error('Invalid explanation');
  const { code, decidedAt, ruleVersion, pass, reason } = data;
  if (
    code === 'not_evaluated' &&
    [reason, pass, decidedAt, ruleVersion].every((part) => part === null)
  )
    return { code };
  const known = EXPLANATION_CODES.find((item) => item === code);
  if (
    !known ||
    typeof decidedAt !== 'string' ||
    !Number.isFinite(Date.parse(decidedAt)) ||
    typeof ruleVersion !== 'string' ||
    !/^[a-z0-9_]+_v[0-9]+$/u.test(ruleVersion) ||
    (pass !== 'evaluation' && pass !== 'zone_creation')
  )
    throw new Error('Invalid decision');
  return { code: known, decidedAt, ruleVersion, pass };
}
