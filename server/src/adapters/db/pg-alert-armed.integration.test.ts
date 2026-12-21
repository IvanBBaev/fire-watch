import { randomBytes, randomUUID } from 'node:crypto';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { alertArmedSnapshot } from './pg-alert-armed.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';

describe.skipIf(!dockerAvailable())('K1 aggregate as fire_watch_app', () => {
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

  async function seed(hoursAgo: number) {
    const id = randomUUID();
    await db.query('INSERT INTO accounts (id) VALUES ($1)', [id]);
    await db.query(
      `INSERT INTO watch_zones (account_id,name,radius_m,centre_ciphertext,
        centre_key_id,centre_coarsened,grid_version,grid_cell)
      SELECT $1,'Test',5000,$2,'test',true,'grid5km_v1','12:34' FROM generate_series(1,2)`,
      [id, randomBytes(44)],
    );
    await db.query(
      `INSERT INTO channel_subscriptions(account_id,channel,endpoint,confirmed_at)
      VALUES ($1,'email',$2,now()), ($1,'push','test',now())`,
      [id, id + '@example.invalid'],
    );
    await db.query(
      `INSERT INTO account_sessions(token_hash,account_id,ua_family,created_at,last_seen_at,expires_at)
      SELECT $1,$2,'firefox',seen,seen,seen+interval '90 days'
      FROM (SELECT now() - $3::integer * interval '1 hour' AS seen) t`,
      [randomBytes(32), id, hoursAgo],
    );
    return id;
  }

  it('counts each account once and separates current readiness, recent activity and monthly activity', async () => {
    const before = await alertArmedSnapshot(pool);
    const active = await seed(167);
    await db.query(
      `INSERT INTO account_sessions(token_hash,account_id,ua_family,created_at,last_seen_at,expires_at)
      VALUES ($1,$2,'firefox',now(),now(),now()+interval '1 day')`,
      [randomBytes(32), active],
    );
    await db.query('UPDATE account_sessions SET revoked_at=now() WHERE account_id=$1', [active]);
    await seed(168);
    await seed(720);
    await seed(-2);
    const snapshot = await alertArmedSnapshot(pool);
    expect(snapshot).toEqual({
      metric: 'alert_armed_v1',
      measured_at: new Date(snapshot.measured_at).toISOString(),
      alert_armed_accounts: before.alert_armed_accounts + 4,
      alert_armed_weekly_users: before.alert_armed_weekly_users + 1,
      active_accounts_30d: before.active_accounts_30d + 2,
    });
    await db.query('UPDATE accounts SET deleted_at=now() WHERE id=$1', [active]);
    expect(await alertArmedSnapshot(pool)).toMatchObject({
      alert_armed_accounts: before.alert_armed_accounts + 3,
      alert_armed_weekly_users: before.alert_armed_weekly_users,
      active_accounts_30d: before.active_accounts_30d + 1,
    });
  });

  it('excludes pending, revoked and empty endpoints and never combines different owners', async () => {
    const before = await alertArmedSnapshot(pool);
    const a = await seed(1);
    const b = await seed(1);
    await db.query('UPDATE watch_zones SET deleted_at=now() WHERE account_id=$1', [a]);
    await db.query('UPDATE channel_subscriptions SET confirmed_at=NULL WHERE account_id=$1', [b]);
    const expectExcluded = async () => {
      expect(await alertArmedSnapshot(pool)).toMatchObject({
        alert_armed_accounts: before.alert_armed_accounts,
        alert_armed_weekly_users: before.alert_armed_weekly_users,
      });
    };
    await expectExcluded();
    await db.query(
      'UPDATE channel_subscriptions SET confirmed_at=now(), revoked_at=now() WHERE account_id=$1',
      [b],
    );
    await expectExcluded();
    await db.query(
      "UPDATE channel_subscriptions SET revoked_at=NULL, endpoint='' WHERE account_id=$1",
      [b],
    );
    await expectExcluded();
  });

  it('counts a full CP2 cohort without returning account rows', async () => {
    const before = await alertArmedSnapshot(pool);
    await db.query(
      `WITH cohort AS (
        INSERT INTO accounts (id) SELECT gen_random_uuid() FROM generate_series(1,500) RETURNING id
      ), zones AS (
        INSERT INTO watch_zones (account_id,name,radius_m,centre_ciphertext,
          centre_key_id,centre_coarsened,grid_version,grid_cell)
        SELECT id,'Test',5000,$1,'test',true,'grid5km_v1','12:34' FROM cohort
      ), channels AS (
        INSERT INTO channel_subscriptions(account_id,channel,endpoint,confirmed_at)
        SELECT id,'email',id::text || '@example.invalid',now() FROM cohort
      )
      INSERT INTO account_sessions(token_hash,account_id,ua_family,created_at,last_seen_at,expires_at)
      SELECT sha256(uuid_send(id)),id,'firefox',now(),now(),now()+interval '1 day' FROM cohort`,
      [randomBytes(44)],
    );
    expect(await alertArmedSnapshot(pool)).toMatchObject({
      alert_armed_accounts: before.alert_armed_accounts + 500,
      alert_armed_weekly_users: before.alert_armed_weekly_users + 500,
      active_accounts_30d: before.active_accounts_30d + 500,
    });
  });
});
