import { randomUUID } from 'node:crypto';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { epochMsFromIso } from '../../core/ports/clock.js';
import { createPgSnapshotReader } from './pg-snapshot-reader.js';
import { createPgChangeReader } from './pg-change-reader.js';
import { buildSnapshot } from '../../core/snapshot/snapshot-builder.js';
import {
  REHEARSAL_STATEMENT,
  REHEARSAL_CORRECTION,
  runCurationRehearsal,
} from '../../core/staff/curation-rehearsal.js';
import type { IncidentEntryVersion } from '../../core/staff/incident-log-workflow.js';
import { hashEntityState } from '../../core/staff/staff-audit.js';
import { auditedState, createPgIncidentLogStore } from './pg-incident-log-store.js';
import { sha256Hex } from './pg-staff-store.js';
import { dockerAvailable, migratePostgis, postgisImage } from './postgis-fixture.js';
import { staffFixture } from './staff-postgis-fixture.js';

const AT = epochMsFromIso('2026-10-22T08:00:00Z');
describe.skipIf(!dockerAvailable())('pg-incident-log-store as fire_watch_app', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let pool: Pool;
  let fixture: ReturnType<typeof staffFixture>;
  beforeAll(async () => {
    container = await new PostgreSqlContainer(postgisImage).start();
    ({ db, pool } = await migratePostgis(container.getConnectionUri()));
    fixture = staffFixture(pool, AT);
  }, 300_000);
  afterAll(async () => {
    await pool?.end();
    await db?.end();
    await container?.stop();
  });
  describe('incident log', () => {
    const v = (
      entryId: string,
      version: number,
      status: IncidentEntryVersion['status'],
      contributorIds: readonly string[],
    ): IncidentEntryVersion => ({
      entryId,
      version,
      status,
      contributorIds,
      triggersNotifications: false,
      major: false,
    });

    async function newEntryId(): Promise<string> {
      const { rows } = await pool.query<{ id: string }>('SELECT gen_random_uuid()::text AS id');
      return rows[0]?.id ?? '';
    }

    it('projects only published attribution and invalidates both feeds on correction', async () => {
      const eventId = 'fw-2026-fd7ab';
      await db.query(
        `INSERT INTO fire_events(public_id,status,status_changed_at,inactive_since,started_at,last_detection_at,centroid,config_version,source_registry_version)
 VALUES ($1,'officially_extinguished',now(),now(),now(),now(),ST_SetSRID(ST_MakePoint(23.28,42.58),4326),'clustering_v1','source_registry_v1')`,
        [eventId],
      );
      const log = createPgIncidentLogStore(pool);
      const editor = await fixture.newMember(['editor']);
      const reviewer = await fixture.newMember(['editor']);
      const entry = await newEntryId();
      const reader = createPgSnapshotReader(pool);
      const changes = createPgChangeReader(pool);
      const snapshot = async () =>
        buildSnapshot({
          read: await reader.readActiveSet(0),
          sources: [],
          generatedAtMs: AT,
          afterSeq: 0,
        });
      let cursor = (await snapshot()).max_seq;
      for (const version of [1, 2]) {
        const at = AT + version * 60000;
        const next = (status: IncidentEntryVersion['status']) => ({
          ...v(entry, version, status, [editor]),
          major: true,
        });
        const statement = {
          ...(version === 1 ? REHEARSAL_STATEMENT : REHEARSAL_CORRECTION),
          eventId,
        };
        expect(
          await log.write({
            expected: version === 1 ? null : { version: 1, status: 'published', editSeq: 2 },
            next: next('draft'),
            content: { kind: 'curated_statement', statement, corrects: version === 1 ? null : 1 },
            action: 'incident.edit',
            context: { actorId: editor, at },
          }),
        ).toEqual({ kind: 'written' });
        expect(
          await log.write({
            expected: { version, status: 'draft', editSeq: 0 },
            next: next('in_review'),
            action: 'incident.submit',
            context: { actorId: editor, at: at + 1 },
          }),
        ).toEqual({ kind: 'written' });
        const pending = await snapshot();
        expect(pending.max_seq).toBe(cursor);
        expect(pending.features[0]?.properties.source_url).toBe(
          version === 1 ? undefined : REHEARSAL_STATEMENT.source.url,
        );
        expect(
          await log.write({
            expected: { version, status: 'in_review', editSeq: 1 },
            next: next('published'),
            action: 'incident.publish',
            context: { actorId: reviewer, at: at + 2 },
          }),
        ).toEqual({ kind: 'written' });
        const doc = await snapshot();
        expect(doc.max_seq).toBeGreaterThan(cursor);
        const props = doc.features[0]?.properties;
        expect(props?.source_url).toBe(version === 1 ? statement.source.url : undefined);
        expect(props?.statement_ts).toBe(version === 1 ? statement.statedAt : undefined);
        expect(JSON.stringify(doc)).not.toContain(statement.source.capture);
        const page = await changes.readChangesSince(cursor, 10);
        expect(page.rows[0]?.statement).toEqual(
          version === 1
            ? { sourceUrl: statement.source.url, statementTs: statement.statedAt }
            : undefined,
        );
        cursor = doc.max_seq;
      }
    });

    it('walks draft → review → published → revision, with the trail re-hashable', async () => {
      const log = createPgIncidentLogStore(pool);
      const editor = await fixture.newMember(['editor']);
      const reviewer = await fixture.newMember(['editor']);
      const entry = await newEntryId();
      const content = { title: 'Feed outage', body: 'FIRMS was late by 3 h.' };

      expect(
        await log.write({
          expected: null,
          next: v(entry, 1, 'draft', [editor]),
          content,
          action: 'incident.edit',
          context: { actorId: editor, at: AT },
        }),
      ).toEqual({ kind: 'written' });
      expect(
        await log.write({
          expected: { version: 1, status: 'draft', editSeq: 0 },
          next: v(entry, 1, 'in_review', [editor]),
          action: 'incident.submit',
          context: { actorId: editor, at: AT },
        }),
      ).toEqual({ kind: 'written' });
      const published = v(entry, 1, 'published', [editor]);
      expect(
        await log.write({
          expected: { version: 1, status: 'in_review', editSeq: 1 },
          next: published,
          action: 'incident.publish',
          context: { actorId: reviewer, at: AT + 60_000 },
        }),
      ).toEqual({ kind: 'written' });

      const history = await log.listPublished(entry);
      expect(history).toHaveLength(1);
      expect(history[0]?.version).toEqual(published);
      expect(history[0]?.content).toEqual(content);
      expect(history[0]?.publishedAt).toBe(AT + 60_000);

      // A reader can re-hash what the public page shows and find it on the trail.
      const { rows } = await pool.query<{ after_hash: string }>(
        "SELECT after_hash FROM staff_audit_log WHERE entity_id = $1 AND action = 'incident.publish'",
        [entry],
      );
      expect(rows[0]?.after_hash).toBe(
        hashEntityState(auditedState(published, content), sha256Hex),
      );

      const revised = { ...content, body: 'FIRMS was late by 4 h.' };
      const revise = () =>
        log.write({
          expected: { version: 1, status: 'published', editSeq: 2 },
          next: v(entry, 2, 'draft', [reviewer]),
          content: revised,
          action: 'incident.edit',
          context: { actorId: reviewer, at: AT + 120_000 },
        });
      const revisions = await Promise.all([revise(), revise()]);
      expect(revisions.map((result) => result.kind).sort()).toEqual(['conflict', 'written']);
      const latest = await log.findLatest(entry);
      expect(latest?.version).toEqual(v(entry, 2, 'draft', [reviewer]));
      expect(latest?.content).toEqual(revised);
      expect((await log.listPublished(entry)).map((p) => p.content)).toEqual([content]);

      expect(await fixture.auditActions(entry)).toEqual([
        'incident.edit',
        'incident.submit',
        'incident.publish',
        'incident.edit',
      ]);
    });

    it('lets exactly one of two racing writes from the same version win', async () => {
      const log = createPgIncidentLogStore(pool);
      const a = await fixture.newMember();
      const b = await fixture.newMember();
      const entry = await newEntryId();
      await log.write({
        expected: null,
        next: v(entry, 1, 'draft', [a]),
        content: { t: 'x' },
        action: 'incident.edit',
        context: { actorId: a, at: AT },
      });

      const results = await Promise.all([
        log.write({
          expected: { version: 1, status: 'draft', editSeq: 0 },
          next: v(entry, 1, 'in_review', [a]),
          action: 'incident.submit',
          context: { actorId: a, at: AT },
        }),
        log.write({
          expected: { version: 1, status: 'draft', editSeq: 0 },
          next: v(entry, 1, 'draft', [a, b]),
          content: { t: 'y' },
          action: 'incident.edit',
          context: { actorId: b, at: AT },
        }),
      ]);
      expect(results.map((r) => r.kind).sort()).toEqual(['conflict', 'written']);
      expect(await fixture.auditActions(entry)).toHaveLength(2);
    });

    it('refuses a submit decided from a draft that was edited since', async () => {
      const log = createPgIncidentLogStore(pool);
      const a = await fixture.newMember();
      const b = await fixture.newMember();
      const entry = await newEntryId();
      await log.write({
        expected: null,
        next: v(entry, 1, 'draft', [a]),
        content: { t: 'x' },
        action: 'incident.edit',
        context: { actorId: a, at: AT },
      });
      const seen = await log.findLatest(entry);
      expect(seen?.editSeq).toBe(0);

      expect(
        await log.write({
          expected: { version: 1, status: 'draft', editSeq: 0 },
          next: v(entry, 1, 'draft', [a, b]),
          content: { t: 'y' },
          action: 'incident.edit',
          context: { actorId: b, at: AT },
        }),
      ).toEqual({ kind: 'written' });
      expect((await log.findLatest(entry))?.editSeq).toBe(1);

      // Same number, same status — only the counter tells the submitter the text moved.
      expect(
        await log.write({
          expected: { version: 1, status: 'draft', editSeq: 0 },
          next: v(entry, 1, 'in_review', [a]),
          action: 'incident.submit',
          context: { actorId: a, at: AT },
        }),
      ).toEqual({ kind: 'conflict' });
      expect((await log.findLatest(entry))?.version.status).toBe('draft');
      expect(await fixture.auditActions(entry)).toEqual(['incident.edit', 'incident.edit']);
    });

    it('keeps contributors in first-touch order as they accumulate', async () => {
      const log = createPgIncidentLogStore(pool);
      const a = await fixture.newMember();
      const b = await fixture.newMember();
      const entry = await newEntryId();
      await log.write({
        expected: null,
        next: v(entry, 1, 'draft', [b]),
        content: {},
        action: 'incident.edit',
        context: { actorId: b, at: AT },
      });
      await log.write({
        expected: { version: 1, status: 'draft', editSeq: 0 },
        next: v(entry, 1, 'draft', [b, a]),
        content: { t: 1 },
        action: 'incident.edit',
        context: { actorId: a, at: AT },
      });
      expect((await log.findLatest(entry))?.version.contributorIds).toEqual([b, a]);
    });

    it('freezes a published row and allows one open version per entry, whatever the caller', async () => {
      const log = createPgIncidentLogStore(pool);
      const a = await fixture.newMember();
      const entry = await newEntryId();
      await log.write({
        expected: null,
        next: v(entry, 1, 'draft', [a]),
        content: {},
        action: 'incident.edit',
        context: { actorId: a, at: AT },
      });
      await log.write({
        expected: { version: 1, status: 'draft', editSeq: 0 },
        next: v(entry, 1, 'in_review', [a]),
        action: 'incident.submit',
        context: { actorId: a, at: AT },
      });
      await log.write({
        expected: { version: 1, status: 'in_review', editSeq: 1 },
        next: v(entry, 1, 'published', [a]),
        action: 'incident.publish',
        context: { actorId: a, at: AT },
      });

      await expect(
        pool.query(
          'UPDATE incident_log_versions SET content = \'{"t":"rewritten"}\' WHERE entry_id = $1',
          [entry],
        ),
      ).rejects.toThrow(/published and cannot change/);

      const insertDraft = (version: number) =>
        pool.query(
          `INSERT INTO incident_log_versions
             (entry_id, version, status, triggers_notifications, major, content, created_at, updated_at)
           VALUES ($1, $2, 'draft', false, false, '{}', now(), now())`,
          [entry, version],
        );
      await insertDraft(2);
      await expect(insertDraft(3)).rejects.toThrow(/incident_log_versions_one_open/);
    });

    it('runs the curated_correction rehearsal on Postgres (TASKS L15)', async () => {
      const log = createPgIncidentLogStore(pool);
      const curator = await fixture.newMember(['editor']);
      const reviewer = await fixture.newMember(['editor']);
      const report = await runCurationRehearsal(
        { log, newId: randomUUID },
        {
          curator: { staffId: curator, roles: ['editor'], secondFactorVerified: true },
          reviewer: { staffId: reviewer, roles: ['editor'], secondFactorVerified: true },
          startAt: AT,
        },
      );
      expect(report.steps.filter((step) => !step.passed)).toEqual([]);
      expect(report.passed).toBe(true);
      expect(await fixture.auditActions(report.entryId ?? '')).toEqual([
        'incident.draft',
        'incident.submit',
        'incident.publish',
        'incident.edit',
        'incident.submit',
        'incident.publish',
      ]);
    });
  });
});
