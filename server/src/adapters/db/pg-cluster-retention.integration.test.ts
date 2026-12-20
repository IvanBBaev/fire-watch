import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { retainClusters } from './pg-cluster-retention.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';

describe.skipIf(!dockerAvailable())('cluster retention as fire_watch_app', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let pool: Pool;
  beforeAll(async () => {
    container = await new PostgreSqlContainer(postgisImage).start();
    ({ db, pool } = await migratePostgis(container.getConnectionUri()));
  }, 300000);
  afterAll(async () => {
    await pool?.end();
    await db?.end();
    await container?.stop();
  });

  it('serializes with the identity cycle and only removes an archived, replayable working row', async () => {
    await db.query(`
 INSERT INTO clustering_runs(kind,config_version,config_digest,lifecycle_ticked_at)
 VALUES ('live','clustering_v1','test','2023-12-30T23:59:59Z');
 INSERT INTO detections(detection_uid,source,product_tier,acq_ts,available_at,lat,lon,scan_km,track_km,frp_mw,confidence_raw,confidence,source_registry_version,ingest_config_version,quarantined)
 VALUES (repeat('1',64),'firms:viirs:snpp','NRT','2023-08-01','2023-08-01',41.86,26.13,0.39,0.36,4.5,'n','nominal','sources_v1','ingest_v1',false);
 INSERT INTO fire_events(public_id,status,status_changed_at,display_tier,inactive_since,started_at,last_detection_at,centroid,config_version,source_registry_version,needs_review)
 SELECT 'fw-2023-aaaa'||i,CASE WHEN i=2 THEN 'active' ELSE 'archived' END,'2023-09-01',
 CASE WHEN i=2 THEN 'map' ELSE 'archive' END,CASE WHEN i<>2 THEN '2023-08-15'::timestamptz END,
 '2023-08-01','2023-08-01',ST_SetSRID(ST_MakePoint(26.13,41.86),4326),'clustering_v1','sources_v1',i=3 FROM generate_series(1,5) i;
 INSERT INTO clusters(clustering_run_id,fire_event_id,centroid,first_detection_at,last_detection_at,seed_detection_uid,minted_at,updated_at)
 SELECT 1,id,centroid,started_at,CASE WHEN id=4 THEN '2023-12-01'::timestamptz ELSE last_detection_at END,
 repeat('1',64),started_at,started_at FROM fire_events;
 INSERT INTO event_detections(clustering_run_id,fire_event_id,detection_uid,acq_ts)
 SELECT 1,id,repeat('1',64),started_at FROM fire_events WHERE id<>5;
 `);
    const request = {
      runId: '1',
      seasonEnd: '2023-11-30',
      replaySafeThrough: '2023-11-30',
      apply: true,
    };
    expect(await retainClusters(pool, request)).toMatchObject({ ready: false, removed: 0 });
    await db.query("UPDATE clustering_runs SET lifecycle_ticked_at='2023-12-31T00:00:00Z'");
    await db.query('BEGIN');
    try {
      await db.query('SELECT id FROM clustering_runs FOR UPDATE');
      expect(await retainClusters(pool, request)).toMatchObject({ ready: false, removed: 0 });
    } finally {
      await db.query('ROLLBACK');
    }
    expect(await retainClusters(pool, { ...request, apply: false })).toMatchObject({
      ready: true,
      eligible: 1,
      removed: 0,
    });
    expect(await retainClusters(pool, request)).toMatchObject({
      ready: true,
      eligible: 1,
      removed: 1,
    });
    expect(await retainClusters(pool, request)).toMatchObject({
      ready: true,
      eligible: 0,
      removed: 0,
    });
    expect(
      (await db.query('SELECT fire_event_id::int AS id FROM clusters ORDER BY 1')).rows,
    ).toEqual([2, 3, 4, 5].map((id) => ({ id })));
    for (const [table, count] of [
      ['fire_events', 5],
      ['event_detections', 4],
      ['detections', 1],
      ['clustering_runs', 1],
    ] as const) {
      expect((await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows).toEqual([
        { n: count },
      ]);
    }
  });
});
