import { randomUUID } from 'node:crypto';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { DecisionLogEntry } from '../../core/ports/alert-decision-log.js';
import { createPgAlertDecisionLog } from './pg-alert-decision-log.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';

describe.skipIf(!dockerAvailable())('alert decision history as fire_watch_app', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let pool: Pool;
  const fireEventId = '9007199254740993';
  const zoneId = randomUUID();
  const otherZone = randomUUID();
  const first: DecisionLogEntry = {
    zoneId,
    fireEventId,
    triggerRefSeq: '9007199254740993',
    pass: 'evaluation',
    outcome: 'suppress',
    reason: 'below_zone_threshold',
    code: 'suppressed_below_zone_threshold',
    alertType: null,
    ladderStep: 0,
    inQuietHours: false,
    ruleVersion: 'alert_gating_v1',
    decidedAtIso: '2026-08-14T12:00:00Z',
  };

  beforeAll(async () => {
    container = await new PostgreSqlContainer(postgisImage).start();
    ({ db, pool } = await migratePostgis(container.getConnectionUri()));
    await db.query(
      `WITH owner AS (INSERT INTO accounts (timezone) VALUES ('Europe/Sofia') RETURNING id)
       INSERT INTO watch_zones (id, account_id, name, area, radius_m)
       SELECT zone, owner.id, zone::text, ST_GeogFromText('SRID=4326;POINT(23.3 42.6)'), 5000
       FROM owner CROSS JOIN unnest($1::uuid[]) AS zone`,
      [[zoneId, otherZone]],
    );
    await db.query(
      `INSERT INTO fire_events (id, public_id, status, status_changed_at, started_at,
        last_detection_at, centroid, config_version, source_registry_version)
       OVERRIDING SYSTEM VALUE
       SELECT n, 'fw-2026-aaaa' || (n % 10)::text, 'active', now(), now(), now(),
          ST_SetSRID(ST_MakePoint(23.3,42.6),4326), 'clustering_v1','source_registry_v1'
       FROM unnest($1::bigint[]) AS n`,
      [[fireEventId, '42']],
    );
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
    await db?.end();
    await container?.stop();
  });

  it('isolates pairs, retains each pass and ignores replays without rewriting history', async () => {
    const log = createPgAlertDecisionLog(pool);
    const seed: DecisionLogEntry = {
      ...first,
      pass: 'zone_creation',
      outcome: 'seed',
      reason: 'pre_existing_event',
      code: 'seeded_pre_existing_event',
    };
    const earlier = {
      ...first,
      triggerRefSeq: '9007199254740994',
      decidedAtIso: '2026-08-14T11:59:00Z',
    };
    const send: DecisionLogEntry = {
      ...first,
      triggerRefSeq: '9007199254740995',
      outcome: 'send',
      reason: 'first_alert',
      code: 'sent_first_alert',
      alertType: 'new_fire',
      ladderStep: 1,
    };
    const batch = [
      send,
      first,
      seed,
      earlier,
      { ...first, zoneId: otherZone },
      { ...first, fireEventId: '42' },
    ];
    expect(await log.append(batch)).toBe(6);
    expect(await log.append(batch.map((row) => ({ ...row, inQuietHours: true })))).toBe(0);
    expect(await log.loadForPair(zoneId, fireEventId)).toStrictEqual([earlier, first, seed, send]);
  });

  it('rolls back the entire batch if one event is missing', async () => {
    const log = createPgAlertDecisionLog(pool);
    const row = { ...first, zoneId: otherZone, fireEventId: '42' };
    await expect(log.append([row, { ...row, fireEventId: '99' }])).rejects.toMatchObject({
      code: '23503',
    });
    expect(await log.loadForPair(otherZone, '42')).toEqual([]);
  });
});
