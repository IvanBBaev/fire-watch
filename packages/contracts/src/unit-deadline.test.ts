import { afterEach, describe, expect, it, vi } from 'vitest';

import { unitDeadline } from './unit-deadline.js';

describe('unit runner deadlines', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps idle budgets without an override', () => {
    vi.stubEnv('FIRE_WATCH_UNIT_LOAD_MARGIN', undefined);
    expect(unitDeadline(10_000)).toBe(10_000);
    expect(unitDeadline(30_000, '')).toBe(30_000);
  });

  it('scales both the default and longer waits, rounding up', () => {
    vi.stubEnv('FIRE_WATCH_UNIT_LOAD_MARGIN', '1.5');
    expect(unitDeadline(10_001)).toBe(15_002);
    expect(unitDeadline(60_000)).toBe(90_000);
  });

  it.each(['0', '-1', '0.5', 'Infinity', 'bad', ' '])('refuses margin %j', (raw) => {
    expect(() => unitDeadline(10_000, raw)).toThrow(/FIRE_WATCH_UNIT_LOAD_MARGIN/);
  });

  it('refuses to schedule an overflowing timer', () => {
    expect(() => unitDeadline(120_000, '20000')).toThrow(/timer range/);
  });
});
