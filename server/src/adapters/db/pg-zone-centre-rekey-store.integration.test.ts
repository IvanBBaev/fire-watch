import { randomBytes, randomUUID } from 'node:crypto';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rotateZoneCentreKeys } from '../../core/zones/rotate-zone-centre-keys.js';
import { createPgZoneCentreRekeyStore } from './pg-zone-centre-rekey-store.js';
import { createAesGcmZoneCipher } from '../crypto/aes-gcm-zone-cipher.js';
import { createPgWatchZoneStore } from './pg-watch-zone-store.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';

describe.skipIf(!dockerAvailable())('zone centre rotation as fire_watch_app', () => {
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

  it('rejects stale bytes and key ids, rolls back a failed batch and rotates deleted rows too', async () => {
    const accountId = randomUUID();
    await db.query('INSERT INTO accounts (id) VALUES ($1)', [accountId]);
    const old = { id: 'old', key: randomBytes(32) },
      active = { id: 'active', key: randomBytes(32) };
    const legacy = createAesGcmZoneCipher({ active: old, retired: [] });
    const cipher = createAesGcmZoneCipher({ active, retired: [old] });
    const centre = { lat: 42.6, lon: 23.3 };
    const zones = createPgWatchZoneStore(pool);
    const store = createPgZoneCentreRekeyStore(pool);
    const ids = [randomUUID(), randomUUID(), randomUUID()].sort();
    for (const id of ids) {
      await zones.insert({
        id,
        accountId,
        name: 'Home',
        radiusM: 5000,
        minScore: 0.45,
        coarsened: false,
        gridVersion: 'zone_grid_v1',
        gridCell: '852:466',
        createdAtIso: '2026-08-20T05:20:00Z',
        sealed: legacy.seal(id, centre),
      });
    }
    await db.query('UPDATE watch_zones SET deleted_at=now() WHERE id=$1', [ids[1]]);
    await db.query(
      `INSERT INTO watch_zones (account_id,name,area,radius_m) VALUES
      ($1,'Legacy',ST_GeogFromText('SRID=4326;POINT(23.3 42.6)'),5000)`,
      [accountId],
    );
    await expect(
      store.inBatch(async (batch) => {
        const rows = await batch.lockNotUnder(active.id, null, 1);
        expect(rows.map((row) => row.zoneId)).toEqual(ids.slice(0, 1));
        const first = rows[0];
        if (!first) throw new Error('expected a locked zone');
        const { zoneId, sealed: from } = first;
        const to = cipher.seal(zoneId, centre);
        await expect(
          pool.query('SELECT id FROM watch_zones WHERE id=$1 FOR UPDATE NOWAIT', [zoneId]),
        ).rejects.toMatchObject({ code: '55P03' });
        expect(await batch.replace([{ zoneId, from: { ...from, keyId: 'different' }, to }])).toBe(
          0,
        );
        expect(await batch.replace([{ zoneId, from: legacy.seal(zoneId, centre), to }])).toBe(0);
        expect(await batch.replace([{ zoneId, from, to }])).toBe(1);
        throw new Error('abort rotation');
      }),
    ).rejects.toThrow('abort rotation');
    expect(await store.countByKeyId()).toEqual(new Map([[old.id, 3]]));
    const report = await rotateZoneCentreKeys(
      { store, cipher, activeKeyId: active.id },
      { batchSize: 1, maxBatches: null, dryRun: false },
    );
    expect(report).toMatchObject({ rotated: 3, complete: true, after: { active: 3 } });
    const { rows } = await db.query<{
      id: string;
      centre_ciphertext: Buffer;
      grid_cell: string;
      account_id: string;
    }>(
      'SELECT id,centre_ciphertext,grid_cell,account_id FROM watch_zones WHERE centre_ciphertext IS NOT NULL ORDER BY id',
    );
    expect(rows.map((row) => row.id)).toEqual(ids);
    for (const row of rows) {
      expect(row.account_id).toBe(accountId);
      expect(row.grid_cell).toBe('852:466');
      expect(cipher.open(row.id, { keyId: active.id, ciphertext: row.centre_ciphertext })).toEqual(
        centre,
      );
    }
  });
});
