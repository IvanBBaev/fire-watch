import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { epochMsFromIso, isoFromEpochMs } from '../../core/ports/clock.js';
import { createAuthTokens } from '../crypto/auth-tokens.js';
import { createPgAuthLinkStore, createPgSessionStore, createPgSignInFlows } from './pg-auth.js';

const AT = epochMsFromIso('2026-08-20T05:20:00Z');
const userAgent = 'Mozilla/5.0 Firefox/130.0';
const image = process.env['FIRE_WATCH_PG_IMAGE'] ?? 'postgis/postgis:16-3.4';

function dockerAvailable(): boolean {
  try {
    execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 15_000 });
    return true;
  } catch (error) {
    if (process.env['FIRE_WATCH_REQUIRE_DOCKER'] === '1') throw error;
    return false;
  }
}

describe.skipIf(!dockerAvailable())('sign-in transactions as fire_watch_app', () => {
  let container: StartedPostgreSqlContainer;
  let db: Client;
  let pool: Pool;
  const tokens = createAuthTokens();

  beforeAll(async () => {
    container = await new PostgreSqlContainer(image).start();
    const connectionString = container.getConnectionUri() + '?sslmode=disable';
    await promisify(execFile)(
      fileURLToPath(new URL('../../../node_modules/.bin/dbmate', import.meta.url)),
      ['--no-dump-schema', 'up'],
      {
        cwd: fileURLToPath(new URL('../../../', import.meta.url)),
        env: { ...process.env, DATABASE_URL: connectionString },
      },
    );
    db = new Client({ connectionString });
    await db.connect();
    pool = new Pool({
      connectionString,
      max: 2,
      options: '-c role=fire_watch_app',
      application_name: 'auth-flow-test',
    });
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
    await db?.end();
    await container?.stop();
  });

  async function issue(email: string, at = AT) {
    let token = '';
    const flows = createPgSignInFlows(pool, {
      tokens,
      mailer: {
        sendSignInLink(message) {
          token = message.token;
          return Promise.resolve();
        },
      },
    });
    await flows.requestLink({ email, userAgent }, at);
    return { flows, request: { token, userAgent } };
  }

  it('lets exactly one of two simultaneous clicks create a session, then revokes it', async () => {
    const email = 'race@example.org';
    const { flows, request } = await issue(email);
    // Keep both transactions at their conditional writes after reading an open link.
    await db.query('BEGIN');
    await db.query('SELECT id FROM auth_link_requests WHERE email = $1 FOR UPDATE', [email]);
    const clicks = Promise.allSettled([
      flows.continueLink(request, AT + 1),
      flows.continueLink(request, AT + 1),
    ]);
    try {
      await vi.waitFor(
        async () => {
          // Clear the statistics snapshot cached by the lock holder's transaction.
          await db.query('SELECT pg_stat_clear_snapshot()');
          const blocked = await db.query(
            "SELECT pid FROM pg_stat_activity WHERE application_name = 'auth-flow-test' AND wait_event_type = 'Lock'",
          );
          expect(blocked.rowCount).toBe(2);
        },
        { timeout: 5000 },
      );
    } finally {
      await db.query('ROLLBACK');
    }
    const results = await clicks;
    const winners = results.filter((result) => result.status === 'fulfilled');
    expect(winners).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'used' },
    });
    const winner = winners[0]?.value;
    if (!winner) throw new Error('missing winning session');
    expect(winner.accountCreated).toBe(true);
    const sessions = await db.query('SELECT id FROM account_sessions WHERE account_id = $1', [
      winner.accountId,
    ]);
    expect(sessions.rows).toEqual([{ id: winner.sessionId }]);
    const active = await flows.authenticate(winner.sessionToken, AT + 2000);
    expect(active?.accountId).toBe(winner.accountId);
    // A delayed touch must not move either timestamp backwards.
    await createPgSessionStore(pool).touch(
      winner.sessionId,
      isoFromEpochMs(AT + 100),
      isoFromEpochMs(winner.expiresAt),
    );
    const persisted = await db.query<{ last_seen_at: Date; expires_at: Date }>(
      'SELECT last_seen_at, expires_at FROM account_sessions WHERE id = $1',
      [winner.sessionId],
    );
    expect(persisted.rows[0]?.last_seen_at.getTime()).toBe(AT + 2000);
    expect(persisted.rows[0]?.expires_at.getTime()).toBe(active?.expiresAt);
    await flows.signOut(winner.sessionToken, AT + 4000);
    await expect(flows.authenticate(winner.sessionToken, AT + 5000)).resolves.toBeNull();
  });

  it('retains the previous link and issuance budget when delivery fails', async () => {
    const email = 'rollback@example.org';
    const original = await issue(email);
    const failing = createPgSignInFlows(pool, {
      tokens,
      mailer: { sendSignInLink: () => Promise.reject(new Error('delivery failed')) },
    });
    await expect(failing.requestLink({ email, userAgent }, AT + 1)).rejects.toThrow(
      'delivery failed',
    );
    const attempts = await createPgAuthLinkStore(pool).issuedSince(email, isoFromEpochMs(AT - 1));
    expect(attempts).toEqual([AT]);
    await expect(original.flows.continueLink(original.request, AT + 2)).resolves.toMatchObject({
      accountCreated: true,
    });
  });

  it('rejects superseded and expired links at the write boundary', async () => {
    const email = 'renew@example.org';
    const first = await issue(email);
    const second = await issue(email, AT + 1);
    const links = createPgAuthLinkStore(pool);
    for (const [request, at] of [
      [first.request, AT + 2],
      [second.request, AT + 15 * 60_000 + 1],
    ] as const) {
      const hash = tokens.hash(request.token);
      if (!hash) throw new Error('missing link hash');
      const link = await links.findByTokenHash(hash);
      if (!link) throw new Error('missing link');
      await expect(links.consume(link.id, isoFromEpochMs(at))).resolves.toBe(false);
    }
  });

  it('reuses a live account and starts a fresh identity after erasure', async () => {
    const email = 'return@example.org';
    const first = await issue(email);
    const original = await first.flows.continueLink(first.request, AT + 1);
    const again = await issue(email, AT + 2);
    await expect(again.flows.continueLink(again.request, AT + 3)).resolves.toMatchObject({
      accountCreated: false,
      accountId: original.accountId,
    });
    await db.query(
      'UPDATE accounts SET deleted_at = $1, email = NULL, email_verified_at = NULL WHERE id = $2',
      [isoFromEpochMs(AT + 4), original.accountId],
    );
    await expect(first.flows.authenticate(original.sessionToken, AT + 5)).resolves.toBeNull();
    const next = await issue(email, AT + 6);
    const fresh = await next.flows.continueLink(next.request, AT + 7);
    expect(fresh.accountCreated).toBe(true);
    expect(fresh.accountId).not.toBe(original.accountId);
  });
});
