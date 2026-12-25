import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Service {
  volumes?: string[];
  secrets?: string[];
  mem_limit: string;
  command?: string[];
  environment?: Record<string, string>;
}

const { services } = parse(readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8'), {
  merge: true,
}) as { services: Record<string, Service> };

describe('OPERATIONS §9.2 host capacity', () => {
  it('keeps at least 768 MiB outside all service limits, including migrations', () => {
    let total = 0;
    for (const service of Object.values(services)) {
      expect(service.mem_limit).toMatch(/^[1-9]\d*m$/);
      total += Number(service.mem_limit.slice(0, -1));
    }
    expect(total).toBe(3040);
    expect(Math.floor(4e9 / 2 ** 20) - total).toBeGreaterThanOrEqual(768);
  });
  it('keeps space for PostgreSQL backends beyond shared buffers', () => {
    expect(services['postgres']?.mem_limit).toBe('1536m');
    expect(services['postgres']?.command?.slice(0, 7)).toEqual([
      'postgres',
      '-c',
      'max_connections=58',
      '-c',
      'shared_buffers=1GB',
      '-c',
      'work_mem=2MB',
    ]);
  });
  it('archives WAL only when asked, and at least every five minutes (OPERATIONS §5)', () => {
    const settings = services['postgres']?.command ?? [];
    expect(settings).toContain('archive_mode=${FIRE_WATCH_WAL_ARCHIVE_ACTIVE:-off}');
    expect(settings).toContain('archive_timeout=300');
  });
  it('gives the API both settings its watch-zone guard reads (OPS-3)', () => {
    // Without the first, assertZonesRecoverable never fires on a real host.
    expect(services['api']?.environment).toMatchObject({
      FIRE_WATCH_ENVIRONMENT: '${FIRE_WATCH_ENVIRONMENT:-production}',
      FIRE_WATCH_WAL_ARCHIVE: '${FIRE_WATCH_WAL_ARCHIVE_ACTIVE:-off}',
    });
  });
  it('publishes the proxy on IPv4 only, so a visitor keeps an address of their own', () => {
    expect((services['proxy'] as { ports?: string[] }).ports).toEqual([
      '0.0.0.0:80:8080',
      '0.0.0.0:443:8443',
    ]);
  });
  it('recreates every service that reads a file a deploy can replace', () => {
    const deploy = readFileSync(new URL('../deploy.sh', import.meta.url), 'utf8');
    const recreated = [...deploy.matchAll(/^ *compose up .*--force-recreate (.*?) \|\|/gmu)]
      .flatMap(([, rest = '']) => rest.split(' '))
      .filter((word) => !word.startsWith('--'));
    const readers = Object.entries(services)
      .filter(([, s]) => s.secrets?.length || s.volumes?.some((v) => v.startsWith('./')))
      .map(([name]) => name);
    // Postgres reads its password only when the database is first created.
    expect(recreated.sort()).toEqual(readers.filter((name) => name !== 'postgres').sort());
  });
  it.each([
    ['api', 384, 224],
    ['worker', 640, 384],
    ['migrate', 192, 96],
  ] as const)('caps %s old space below its container limit', (name, limit, heap) => {
    const service = services[name];
    expect(service?.mem_limit).toBe(String(limit) + 'm');
    expect(service?.command?.slice(0, 2)).toEqual(['node', '--max-old-space-size=' + String(heap)]);
    expect(heap).toBeLessThanOrEqual(limit * 0.6);
  });
});
