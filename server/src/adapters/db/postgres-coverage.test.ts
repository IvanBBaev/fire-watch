import { readdirSync } from 'node:fs';

import { expect, it } from 'vitest';

// Keep this list exact so a new suite also requires retiring its exception.
const withoutSuite = [
  'pg-alertable-events.ts',
  'pg-erasure-drill.ts',
  'pg-event-status-store.ts',
  'pg-parity-reader.ts',
  'pg-pool.ts',
  'pg-rows.ts',
  'pg-shadow-diff-reader.ts',
  'pg-zone-seed-candidate-reader.ts',
];

it('requires a sibling integration suite for every new Postgres adapter', () => {
  const files = new Set(
    readdirSync(new URL('.', import.meta.url), { recursive: true, encoding: 'utf8' }),
  );
  const missing = [...files]
    .filter(
      (path) =>
        /(^|[/\\])pg-.*\.ts$/.test(path) &&
        !path.endsWith('.test.ts') &&
        !files.has(path.replace(/\.ts$/, '.integration.test.ts')),
    )
    .sort();
  expect(missing).toEqual(withoutSuite);
  expect(withoutSuite.length).toBeLessThanOrEqual(8);
});
