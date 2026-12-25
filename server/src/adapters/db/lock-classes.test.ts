import { expect, it } from 'vitest';
import { LIVE_RUN_LOCK_KEY, LOCK_CLASSES } from './lock-classes.js';

it('keeps the existing lock identities stable across releases', () => {
  expect(LOCK_CLASSES).toMatchObject({
    authLink: 7007,
    channelOptIn: 7012,
    worker: 7020,
    staffBootstrap: 7030,
    webhook: 7035,
    metaAlertState: 7036,
    migrations: 7040,
  });
  expect(LIVE_RUN_LOCK_KEY).toBe(7_331_002);
});

it('assigns a distinct PostgreSQL int4 class to every purpose', () => {
  const values = Object.values(LOCK_CLASSES);
  expect(new Set(values).size).toBe(values.length);
  for (const value of values) {
    expect(Number.isInteger(value)).toBe(true);
    expect(value).toBeGreaterThan(0);
    expect(value).toBeLessThanOrEqual(2_147_483_647);
  }
});
