import { randomBytes, randomUUID } from 'node:crypto';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createAesGcmZoneCipher } from '../crypto/aes-gcm-zone-cipher.js';
import { createPgWatchZoneStore } from './pg-watch-zone-store.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';

describe.skipIf(!dockerAvailable())('watch zones as fire_watch_app', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let pool: Pool;
  beforeAll(async () => {
    container = await new PostgreSqlContainer(postgisImage).start();
    ({ db, pool } = await migratePostgis(container.getConnectionUri()));
  }, 300_000);
  afterAll(async () => {
    await pool?.end();
    await db?.end();
    await container?.stop();
  });

  it('returns quiet hours to the minute only for live accounts', async () => {
    const id = randomUUID();
    await db.query(
      "INSERT INTO accounts (id,quiet_hours_start,quiet_hours_end,new_fire_overrides_quiet_hours) VALUES ($1,'21:45','06:15',false)",
      [id],
    );
    const store = createPgWatchZoneStore(pool);
    expect(await store.loadAccountAlertSettings(id)).toEqual({
      timezone: 'Europe/Sofia',
      quietHoursStart: '21:45',
      quietHoursEnd: '06:15',
      newFireOverridesQuietHours: false,
    });
    await db.query('UPDATE accounts SET deleted_at=now() WHERE id=$1', [id]);
    expect(await store.loadAccountAlertSettings(id)).toBeNull();
  });

  it('scopes owner and grid reads independently and omits deleted and legacy zones', async () => {
    const owner = randomUUID(),
      other = randomUUID();
    await db.query('INSERT INTO accounts (id) VALUES ($1),($2)', [owner, other]);
    const store = createPgWatchZoneStore(pool);
    const cipher = createAesGcmZoneCipher({
      active: { id: 'test', key: randomBytes(32) },
      retired: [],
    });
    const insert = async (accountId: string, gridCell: string, lat: number) => {
      const id = randomUUID();
      const zone = {
        id,
        accountId,
        name: 'Home',
        radiusM: 5000,
        minScore: 0.45,
        coarsened: false,
        gridVersion: 'zone_grid_v1',
        gridCell,
        createdAtIso: '2026-08-20T05:20:00Z',
        sealed: cipher.seal(id, { lat, lon: 23.3 }),
      };
      await store.insert(zone);
      return zone;
    };
    const home = await insert(owner, '852:466', 42.6);
    const away = await insert(other, '854:466', 42.7);
    const deleted = await insert(owner, '852:466', 42.6);
    await db.query('UPDATE watch_zones SET deleted_at=now() WHERE id=$1', [deleted.id]);
    await db.query(
      `INSERT INTO watch_zones (account_id,name,area,radius_m) VALUES
      ($1,'Legacy',ST_GeogFromText('SRID=4326;POINT(23.3 42.6)'),5000)`,
      [owner],
    );
    expect(await store.listForAccount(owner)).toEqual([home]);
    expect(await store.listLiveInCells(home.gridVersion, [home.gridCell])).toEqual([home]);
    expect(await store.listLiveInCells(home.gridVersion, [away.gridCell])).toEqual([away]);
    expect(await store.listLiveInCells('zone_grid_v2', [home.gridCell])).toEqual([]);
  });
});
