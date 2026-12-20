import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { withMigrationLock } from './pg-migration-lock.js';
import { dockerAvailable, postgisImage } from './postgis-fixture.js';

describe.skipIf(!dockerAvailable())('migration advisory lock across deploy sessions', () => {
  let container: StartedPostgreSqlContainer;
  const session = () => new Client({ connectionString: container.getConnectionUri() });
  beforeAll(async () => {
    container = await new PostgreSqlContainer(postgisImage).start();
  }, 300_000);
  afterAll(async () => {
    await container?.stop();
  });

  it('times out a competing deploy and releases the lock even if migration fails', async () => {
    const migrate = vi.fn(() => Promise.resolve('applied'));
    await expect(
      withMigrationLock(
        session(),
        async () => {
          await expect(withMigrationLock(session(), migrate, 100)).rejects.toMatchObject({
            code: '55P03',
          });
          expect(migrate).not.toHaveBeenCalled();
          throw new Error('migration failed');
        },
        2000,
      ),
    ).rejects.toThrow('migration failed');
    expect(await withMigrationLock(session(), migrate, 2000)).toBe('applied');
    expect(migrate).toHaveBeenCalledTimes(1);
  });
});
