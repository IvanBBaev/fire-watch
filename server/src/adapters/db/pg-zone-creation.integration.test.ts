import { randomBytes, randomUUID } from 'node:crypto';

import { SOURCE_REGISTRY_VERSION } from '@fire-watch/contracts';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { epochMsFromIso } from '../../core/ports/clock.js';
import { createAesGcmZoneCipher } from '../crypto/aes-gcm-zone-cipher.js';
import { createPgAlertDecisionLog } from './pg-alert-decision-log.js';
import { createPgZoneCreator } from './pg-zone-creation.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';

describe.skipIf(!dockerAvailable())('zone creation as fire_watch_app', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let pool: Pool;
  let eventId = '';
  let seq = '';
  const accountId = randomUUID();
  const cipher = createAesGcmZoneCipher({
    active: { id: 'k2026a', key: randomBytes(32) },
    retired: [],
  });

  beforeAll(async () => {
    container = await new PostgreSqlContainer(postgisImage).start();
    ({ db, pool } = await migratePostgis(container.getConnectionUri()));
    await db.query("INSERT INTO accounts (id, timezone) VALUES ($1,'Europe/Sofia')", [accountId]);
    const event = await db.query<{ id: string; seq: string }>(
      `INSERT INTO fire_events (public_id, status, status_changed_at, started_at,
        last_detection_at, centroid, score, config_version, source_registry_version)
       VALUES ('fw-2026-aaaaa', 'active','2026-08-12T12:00Z','2026-08-12T12:00Z',
         '2026-08-14T11:00Z', ST_SetSRID(ST_MakePoint(23.3,42.6),4326),0.9,
         'clustering_v1','source_registry_v1') RETURNING id::text, seq::text`,
    );
    eventId = event.rows[0]?.id ?? '';
    seq = event.rows[0]?.seq ?? '';
    await db.query(
      `WITH run AS (
         INSERT INTO clustering_runs (kind, config_version, config_digest)
         VALUES ('live', 'clustering_v1', 'abcd1234') RETURNING id
       ), members AS (
         INSERT INTO detections (detection_uid, source, product_tier, acq_ts, available_at,
           lat, lon, confidence_raw, confidence, source_registry_version, ingest_config_version)
         SELECT lpad(n::text,64,'0'), 'firms:viirs:snpp','NRT','2026-08-14T11:00Z',
           '2026-08-14T11:00Z',42.6,23.3,'n','nominal',$1,'ingest_v1'
         FROM generate_series(1,3) AS n RETURNING detection_uid, acq_ts
       )
       INSERT INTO event_detections (clustering_run_id, fire_event_id, detection_uid, acq_ts, attached_at)
       SELECT run.id, $2, detection_uid, acq_ts, acq_ts FROM run CROSS JOIN members`,
      [SOURCE_REGISTRY_VERSION, eventId],
    );
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
    await db?.end();
    await container?.stop();
  });

  function create(zoneId: string) {
    return createPgZoneCreator(pool, { cipher, newZoneId: () => zoneId })(
      { accountId, name: 'Home', centre: { lat: 42.6, lon: 23.3 } },
      epochMsFromIso('2026-08-14T12:00:00Z'),
    );
  }

  async function counts(zoneId: string) {
    const { rows } = await db.query<{ zones: number; states: number; decisions: number }>(
      `SELECT (SELECT count(*)::int FROM watch_zones WHERE id=$1) AS zones,
              (SELECT count(*)::int FROM alert_states WHERE watch_zone_id=$1) AS states,
              (SELECT count(*)::int FROM alert_decision_log WHERE watch_zone_id=$1) AS decisions`,
      [zoneId],
    );
    return rows[0];
  }

  it('commits the zone, live seed and decision together', async () => {
    const zoneId = randomUUID();
    const result = await create(zoneId);
    expect(result.seed.upserts).toHaveLength(1);
    expect(await counts(zoneId)).toEqual({ zones: 1, states: 1, decisions: 1 });
    expect(await createPgAlertDecisionLog(pool).loadForPair(zoneId, eventId)).toMatchObject([
      { pass: 'zone_creation', triggerRefSeq: seq, outcome: 'seed', reason: 'pre_existing_event' },
    ]);
  });

  it('leaves neither zone nor state when the final decision insert fails', async () => {
    const zoneId = randomUUID();
    await db.query(
      'ALTER TABLE alert_decision_log ADD CONSTRAINT reject_seed CHECK (false) NOT VALID',
    );
    try {
      await expect(create(zoneId)).rejects.toMatchObject({
        code: '23514',
        constraint: 'reject_seed',
      });
      expect(await counts(zoneId)).toEqual({ zones: 0, states: 0, decisions: 0 });
    } finally {
      await db.query('ALTER TABLE alert_decision_log DROP CONSTRAINT reject_seed');
    }
    await create(zoneId);
    expect(await counts(zoneId)).toEqual({ zones: 1, states: 1, decisions: 1 });
  });
});
