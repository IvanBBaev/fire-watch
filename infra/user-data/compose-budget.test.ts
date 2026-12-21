import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Service {
  mem_limit: string;
  command?: string[];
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
    expect(services['postgres']).toMatchObject({
      mem_limit: '1536m',
      command: [
        'postgres',
        '-c',
        'max_connections=58',
        '-c',
        'shared_buffers=1GB',
        '-c',
        'work_mem=2MB',
      ],
    });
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
