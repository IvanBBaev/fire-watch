/**
 * The account routes through the production wiring against a real Postgres (TASKS I2, I4,
 * I6): no `createSurface`, so the session guard, the eraser, the zone creator and the
 * exporter are exactly the ones `wireAuthRoutes` builds, over its own pools, as the
 * runtime role.
 *
 * What a unit test cannot show: that a session cookie resolves through `account_sessions`,
 * that `DELETE /api/v1/account` goes through `createPgAccountEraser` (the account is
 * tombstoned and its ledger row written, and the cookie stops working), and that a zone
 * created over HTTP comes back from the list and the export decrypted.
 *
 * Skipped when there is no Docker daemon, which is the normal state of a laptop here;
 * `FIRE_WATCH_REQUIRE_DOCKER=1` in CI turns that skip into a failure.
 */

import { execFile, execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import Fastify, { type FastifyInstance } from 'fastify';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createAesGcmZoneCipher } from '../adapters/crypto/aes-gcm-zone-cipher.js';
import { createAuthTokens } from '../adapters/crypto/auth-tokens.js';
import { createPgChannelOptInFlows } from '../adapters/db/pg-channel-opt-in.js';
import { createPgPool } from '../adapters/db/pg-pool.js';
import { createPgAlertDecisionLog } from '../adapters/db/pg-alert-decision-log.js';
import { ACCOUNT_EXPORT_PATH } from '../adapters/http/account-export-route.js';
import { ACCOUNT_PATH } from '../adapters/http/account-route.js';
import { SESSION_COOKIE_NAME } from '../adapters/http/session-cookie.js';
import { ZONES_PATH } from '../adapters/http/zones-route.js';
import { wireAuthRoutes, type AuthWiring } from './auth-wiring.js';
import { loadConfig, type Environment } from './config.js';

const execFileAsync = promisify(execFile);

const POSTGIS_IMAGE = 'postgis/postgis:16-3.4';
const ORIGIN = 'https://app.example.invalid';

const serverDir = fileURLToPath(new URL('../../', import.meta.url));
const dbmateBin = fileURLToPath(new URL('../../node_modules/.bin/dbmate', import.meta.url));

function dockerAvailable(): boolean {
  try {
    execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
}

const hasDocker = dockerAvailable();
if (!hasDocker && process.env['FIRE_WATCH_REQUIRE_DOCKER'] === '1') {
  throw new Error(
    'FIRE_WATCH_REQUIRE_DOCKER=1 but no Docker daemon is reachable. The account routes ' +
      'are only ever run against Postgres here, so skipping them in CI is a false green.',
  );
}

function env(databaseUrl: string): Environment {
  return {
    DATABASE_URL: databaseUrl,
    FIRMS_MAP_KEY: '0123456789abcdef0123456789abcdef',
    FIRE_WATCH_AUTH_ENABLED: 'true',
    FIRE_WATCH_AUTH_MAIL_FROM: 'sign-in@auth.example.invalid',
    FIRE_WATCH_AUTH_MAIL_DOMAIN: 'auth.example.invalid',
    FIRE_WATCH_AUTH_LANDING_URL: `${ORIGIN}/sign-in`,
    FIRE_WATCH_AUTH_ALLOWED_ORIGINS: ORIGIN,
    FIRE_WATCH_SES_REGION: 'eu-central-1',
    FIRE_WATCH_SES_ACCESS_KEY_ID: 'AKIAIOSFODNN7EXAMPLE',
    FIRE_WATCH_SES_SECRET_ACCESS_KEY: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY',
    FIRE_WATCH_SES_FROM_ADDRESS: 'alerts@alerts.example.invalid',
  };
}

describe.skipIf(!hasDocker)('account routes through the production wiring', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let server: FastifyInstance;
  let wiring: AuthWiring;
  const zoneKeyring = { active: { id: 'itest-1', key: randomBytes(32) }, retired: [] };

  /** An account with a live session; returns the cookie a browser would send. */
  async function signedInAccount(): Promise<{ accountId: string; cookie: string }> {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO accounts (timezone, email, email_verified_at)
       VALUES ('Europe/Sofia', $1, now()) RETURNING id`,
      [`routes-${randomUUID()}@example.org`],
    );
    const accountId = rows[0]?.id ?? '';
    const token = randomBytes(32).toString('base64url');
    await db.query(
      `INSERT INTO account_sessions (token_hash, account_id, ua_family, created_at,
                                     last_seen_at, expires_at)
       VALUES ($1, $2, 'firefox', now(), now(), now() + interval '1 day')`,
      [createHash('sha256').update(token, 'utf8').digest(), accountId],
    );
    return { accountId, cookie: `${SESSION_COOKIE_NAME}=${token}` };
  }

  beforeAll(async () => {
    container = await new PostgreSqlContainer(POSTGIS_IMAGE).start();
    const databaseUrl = `${container.getConnectionUri()}?sslmode=disable`;
    await execFileAsync(dbmateBin, ['--no-dump-schema', 'up'], {
      cwd: serverDir,
      env: { ...process.env, DATABASE_URL: databaseUrl },
    });
    db = new Client({ connectionString: databaseUrl });
    await db.connect();

    server = Fastify({ logger: false });
    wiring = wireAuthRoutes(server, loadConfig(env(databaseUrl), 'fire-watch-api-test'), {
      onProblem: () => undefined,
      zoneKeyring,
    });
    await server.ready();
  }, 180_000);

  afterAll(async () => {
    await server.close();
    await wiring.close();
    await db.end();
    await container.stop();
  });

  it('answers GET /api/v1/account for a live session and 401 for none', async () => {
    const { cookie } = await signedInAccount();
    const me = await server.inject({ method: 'GET', url: ACCOUNT_PATH, headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({ signed_in: true });
    const anonymous = await server.inject({ method: 'GET', url: ACCOUNT_PATH });
    expect(anonymous.statusCode).toBe(401);
  });

  it('keeps delivery disabled but confirms a pending channel once and only lets its owner unlink it', async () => {
    const owner = await signedInAccount();
    const other = await signedInAccount();
    const email = 'alerts-' + randomUUID() + '@example.org';
    const disabled = await server.inject({
      method: 'POST',
      url: '/api/v1/channels/email',
      headers: { origin: ORIGIN, cookie: owner.cookie },
      payload: { email },
    });
    expect(disabled.statusCode).toBe(503);
    expect(
      (
        await db.query(
          'SELECT 1 FROM channel_subscriptions WHERE account_id=$1 UNION ALL SELECT 1 FROM channel_confirmations WHERE account_id=$1',
          [owner.accountId],
        )
      ).rows,
    ).toHaveLength(0);

    // Seed via the actual issuance transaction, with in-memory delivery only.
    // No production configuration flag or mail transport is needed to exercise the receiver.
    const pool = createPgPool({
      databaseUrl: container.getConnectionUri() + '?sslmode=disable',
      role: 'fire_watch_app',
      applicationName: 'channel-test',
      max: 1,
    });
    let token = '';
    const flows = createPgChannelOptInFlows(pool, {
      tokens: createAuthTokens(),
      mailer: {
        sendConfirmation(message) {
          token = message.token;
          return Promise.resolve();
        },
      },
      bot: { acknowledgeLink: () => Promise.reject(new Error('Unexpected bot call')) },
    });
    const issued = await flows
      .requestEmail({ accountId: owner.accountId, email }, Date.now())
      .finally(() => pool.end());
    expect(issued.status).toBe('pending');
    expect(token).toHaveLength(43);
    const confirm = (origin: string) =>
      server.inject({
        method: 'POST',
        url: '/api/v1/channels/email/confirm',
        headers: { origin },
        payload: { token },
      });
    expect((await confirm('https://foreign.example.invalid')).statusCode).toBe(403);
    const success = await confirm(ORIGIN);
    expect(success.statusCode).toBe(200);
    expect(success.headers['cache-control']).toBe('private, no-store');
    expect(success.headers['set-cookie']).toBeUndefined();
    expect(success.json()).toStrictEqual({
      status: 'confirmed',
      channel_id: issued.subscriptionId,
    });
    const reused = await confirm(ORIGIN);
    expect(reused.statusCode).toBe(400);
    expect(reused.json()).toMatchObject({ code: 'link_used' });
    expect(reused.body).not.toContain(token);
    const unlink = (cookie: string) =>
      server.inject({
        method: 'DELETE',
        url: '/api/v1/channels/' + issued.subscriptionId,
        headers: { origin: ORIGIN, cookie },
      });
    expect((await unlink(other.cookie)).statusCode).toBe(404);
    const removed = await unlink(owner.cookie);
    expect(removed.statusCode).toBe(204);
    expect(removed.headers['cache-control']).toBe('private, no-store');
    const stored = await db.query(
      'SELECT 1 FROM channel_subscriptions WHERE id=$1 AND confirmed_at IS NOT NULL AND revoked_at IS NOT NULL',
      [issued.subscriptionId],
    );
    expect(stored.rows).toHaveLength(1);
  });

  it('reveals only the latest evaluation for a live zone owned by the session', async () => {
    const owner = await signedInAccount();
    const other = await signedInAccount();
    const created = await server.inject({
      method: 'POST',
      url: ZONES_PATH,
      headers: { origin: ORIGIN, cookie: owner.cookie },
      payload: { name: 'Home', lat: 42.58, lon: 23.28 },
    });
    expect(created.statusCode).toBe(201);
    const zoneId = created.json<{ zone: { id: string } }>().zone.id;
    const choices = (cookie: string) =>
      server.inject({ method: 'GET', url: '/api/zones/choices', headers: { cookie } });
    expect((await choices(owner.cookie)).json()).toEqual({ zones: [{ id: zoneId, name: 'Home' }] });
    expect((await choices(other.cookie)).json()).toEqual({ zones: [] });
    const read = (cookie: string, id = zoneId, publicId = 'fw-2026-h7abc') =>
      server.inject({
        method: 'GET',
        url: `/api/zones/${id}/events/${publicId}/explanation`,
        headers: { cookie },
      });
    const { rows } = await db.query<{
      id: string;
    }>(`INSERT INTO fire_events(public_id,status,status_changed_at,started_at,last_detection_at,centroid,config_version,source_registry_version)
      VALUES ('fw-2026-h7abc','active',now(),now(),now(),ST_SetSRID(ST_MakePoint(23.28,42.58),4326),'clustering_v1','source_registry_v1')
      RETURNING id::text`);
    const none = {
      code: 'not_evaluated',
      reason: null,
      ruleVersion: null,
      decidedAt: null,
      pass: null,
    };
    const initial = await read(owner.cookie);
    expect(initial.statusCode).toBe(200);
    expect(initial.json()).toStrictEqual(none);

    const log = createPgAlertDecisionLog(db);
    const first = {
      zoneId,
      fireEventId: rows[0]?.id ?? '',
      triggerRefSeq: '1',
      pass: 'evaluation',
      outcome: 'send',
      reason: 'first_alert',
      code: 'sent_first_alert',
      alertType: 'new_fire',
      ladderStep: 1,
      inQuietHours: false,
      ruleVersion: 'alert_gating_v1',
      decidedAtIso: '2026-08-20T05:20:00Z',
    } as const;
    await log.append([first]);
    expect((await read(owner.cookie)).json()).toStrictEqual({
      code: 'sent_first_alert',
      reason: 'first_alert',
      ruleVersion: 'alert_gating_v1',
      decidedAt: first.decidedAtIso,
      pass: 'evaluation',
    });

    const later = '2026-08-20T05:30:00Z';
    await log.append([
      {
        ...first,
        triggerRefSeq: '3',
        outcome: 'suppress',
        reason: 'cooldown',
        code: 'suppressed_cooldown',
        alertType: null,
        decidedAtIso: later,
      },
      { ...first, triggerRefSeq: '2', decidedAtIso: later },
      { ...first, triggerRefSeq: '4' },
    ]);
    expect((await read(owner.cookie)).json()).toStrictEqual({
      code: 'suppressed_cooldown',
      reason: 'cooldown',
      ruleVersion: 'alert_gating_v1',
      decidedAt: later,
      pass: 'evaluation',
    });
    expect((await read(owner.cookie, zoneId, 'fw-2026-zzzzz')).json()).toStrictEqual(none);
    const missing = await read(owner.cookie, randomUUID());
    const foreign = await read(other.cookie);
    expect(missing.statusCode).toBe(404);
    expect(foreign.statusCode).toBe(404);
    for (const result of [missing, foreign])
      expect(result.json()).toMatchObject({ code: 'zone_not_found' });

    const removed = await server.inject({
      method: 'DELETE',
      url: `${ZONES_PATH}/${zoneId}`,
      headers: { cookie: owner.cookie, origin: ORIGIN },
    });
    expect(removed.statusCode).toBe(204);
    expect((await read(owner.cookie)).statusCode).toBe(404);
  });

  it('enforces the radius floor and stores only the encrypted, snapped centre by default', async () => {
    const owner = await signedInAccount();
    const other = await signedInAccount();
    const create = (radius_m: number) =>
      server.inject({
        method: 'POST',
        url: ZONES_PATH,
        headers: { origin: ORIGIN, cookie: owner.cookie },
        payload: { name: 'Home', lat: 42.58123, lon: 23.28789, radius_m },
      });
    const tooSmall = await create(1999);
    expect(tooSmall.statusCode).toBe(400);
    expect(tooSmall.json()).toMatchObject({ code: 'zone_radius_invalid' });
    const created = await create(2000);
    expect(created.statusCode).toBe(201);
    const centre = { lat: 42.585, lon: 23.285 };
    const zone = created.json<{ zone: { id: string } }>().zone;
    expect(zone).toMatchObject({ name: 'Home', coarsened: true, centre, radius_m: 2000 });

    // Read the persisted row independently of the response and the list decoder.
    const { rows } = await db.query<{
      id: string;
      area: unknown;
      centre_ciphertext: Buffer;
      centre_key_id: string;
      centre_coarsened: boolean;
    }>(
      `SELECT id, area, centre_ciphertext, centre_key_id, centre_coarsened
       FROM watch_zones WHERE account_id = $1`,
      [owner.accountId],
    );
    expect(rows).toHaveLength(1);
    const row = rows[0];
    if (!row) throw new Error('Missing watch zone');
    expect(row).toMatchObject({
      id: zone.id,
      area: null,
      centre_coarsened: true,
      centre_key_id: zoneKeyring.active.id,
    });
    expect(
      createAesGcmZoneCipher(zoneKeyring).open(row.id, {
        keyId: row.centre_key_id,
        ciphertext: row.centre_ciphertext,
      }),
    ).toEqual(centre);

    const listed = await server.inject({
      method: 'GET',
      url: ZONES_PATH,
      headers: { cookie: owner.cookie },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json()).toEqual({ zones: [zone] });

    const othersList = await server.inject({
      method: 'GET',
      url: ZONES_PATH,
      headers: { cookie: other.cookie },
    });
    expect(othersList.statusCode).toBe(200);
    expect(othersList.json()).toEqual({ zones: [] });

    const exported = await server.inject({
      method: 'GET',
      url: ACCOUNT_EXPORT_PATH,
      headers: { cookie: owner.cookie },
    });
    expect(exported.statusCode).toBe(200);
    expect(exported.json()).toMatchObject({
      tables: { watch_zones: [{ id: zone.id, centre, centre_status: 'opened' }] },
    });
    for (const response of [created, listed, exported]) {
      expect(response.body).not.toContain('42.58123');
      expect(response.body).not.toContain('23.28789');
      // The export names the omitted column in its metadata.
      expect(response.body).not.toMatch(/"centre_ciphertext"\s*:/u);
    }
  });

  it('erases through createPgAccountEraser: tombstone, ledger row, and a dead cookie', async () => {
    const { accountId, cookie } = await signedInAccount();
    const erased = await server.inject({
      method: 'DELETE',
      url: ACCOUNT_PATH,
      headers: { origin: ORIGIN, cookie },
    });
    expect(erased.statusCode).toBe(204);

    const { rows } = await db.query<{ deleted: boolean; email: string | null }>(
      'SELECT deleted_at IS NOT NULL AS deleted, email FROM accounts WHERE id = $1',
      [accountId],
    );
    expect(rows[0]?.deleted).toBe(true);
    expect(rows[0]?.email).toBeNull();
    const { rows: ledger } = await db.query<{ n: number }>(
      `SELECT count(*)::integer AS n FROM erasure_requests
       WHERE account_hash = sha256(convert_to($1::text, 'UTF8'))`,
      [accountId],
    );
    expect(ledger[0]?.n).toBe(1);

    const after = await server.inject({ method: 'GET', url: ACCOUNT_PATH, headers: { cookie } });
    expect(after.statusCode).toBe(401);
  });
});
