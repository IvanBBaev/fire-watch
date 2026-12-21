import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ConfigError } from './config.js';
import {
  API_CONNECTIONS,
  WORKER_CONNECTIONS,
  OPERATIONS_RESERVE,
  POSTGRES_MAX_CONNECTIONS,
  assertPoolBudget,
} from './pool-budget.js';

describe('PostgreSQL connection budget', () => {
  it('covers every optional pool and keeps the documented reserve in Compose', () => {
    const compose = readFileSync(new URL('../../../infra/compose.yaml', import.meta.url), 'utf8');
    expect(compose.match(/max_connections=\d+/g)).toEqual([
      `max_connections=${POSTGRES_MAX_CONNECTIONS}`,
    ]);
    const required = API_CONNECTIONS + WORKER_CONNECTIONS + OPERATIONS_RESERVE;
    expect(POSTGRES_MAX_CONNECTIONS).toBe(Math.ceil(required * 1.2));
    expect([API_CONNECTIONS, WORKER_CONNECTIONS, OPERATIONS_RESERVE]).toEqual([16, 20, 12]);
    expect(() => assertPoolBudget(POSTGRES_MAX_CONNECTIONS)).not.toThrow();
  });

  it('accepts an exact fit and refuses to borrow the last operations slot', () => {
    const required = API_CONNECTIONS + WORKER_CONNECTIONS + OPERATIONS_RESERVE;
    expect(() => assertPoolBudget(required)).not.toThrow();
    expect(() => assertPoolBudget(required - 1)).toThrow(ConfigError);
    expect(() => assertPoolBudget(Number.NaN)).toThrow(ConfigError);
  });
});
