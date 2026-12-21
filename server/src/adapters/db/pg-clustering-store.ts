/**
 * The live identity pipeline's persistence over Postgres (ADR-002 D1 layers 2–3, D4;
 * TASKS D1/D4 wiring). Implements {@link ClusteringStore}; the core decides, this module
 * only reads and writes what the core asked for, in the transaction the port prescribes.
 *
 * ## Transactions and the run lock
 *
 * `withBatch` and `withTick` each check out one client, `BEGIN`, and take
 * `SELECT … FROM clustering_runs WHERE id = $1 FOR UPDATE` before reading anything. The
 * row lock is what serialises two writers on the same run — a restarted worker whose
 * predecessor has not quite died, an operator's one-shot CLI — and it is taken *before*
 * the ledger check, so the second writer to arrive sees the first one's ledger row and
 * skips the batch instead of re-minting the same public ids into a unique-index failure
 * halfway through an all-or-nothing plan (I3). The runtime role holds UPDATE on
 * `clustering_runs`, which is the privilege `FOR UPDATE` needs.
 *
 * `liveRun` serialises on a transaction-scoped advisory lock instead, because the row it
 * would lock may not exist yet: two workers starting together must not create two live
 * runs, and 001 has no unique index that would stop them.
 *
 * ## Engine cluster ids and database ids
 *
 * `clusters.id` is `GENERATED ALWAYS AS IDENTITY`, so the database, not the engine, picks
 * the id of a new working-set row. That is sound because the tie-breaks depend only on
 * the *order* of internal ids (the port's contract), and order is preserved: every new
 * row gets an id above every existing one, and the seeds of one batch are inserted one
 * statement each in ascending engine id, so identity values are drawn in that order.
 * `nextClusterId` is `max(clusters.id) + 1` over every run — strictly above anything the
 * working set can hold, which is all `stateFromStored` checks. Everything else a batch
 * writes is keyed by `public_id`, which the engine and the registry agree on by
 * construction, so no engine-id → database-id map ever has to be carried through a plan.
 *
 * ## Where this departs from the plan's wording, and why
 *
 *   - **Detection re-attribution copies, it does not move.** `merge-plan.ts` describes
 *     an UPDATE of `event_detections.fire_event_id`; the runtime role holds only SELECT
 *     and INSERT on that table (it is the append-only provenance of every assignment), so
 *     the loser's rows are copied onto the survivor with `ON CONFLICT DO NOTHING` and the
 *     originals stay under the tombstone. Every member read here goes through a *live*
 *     event's `clusters` row, never through `event_detections` alone, so the copies left
 *     behind are never counted twice.
 *   - **An absorbed seed bumps `seq` twice**: once on insert (the column default) and
 *     once when the tombstone step sets `merged_into` (004's trigger). A single insert
 *     already carrying `merged_into` would need the survivor's internal id before the
 *     survivor may have been inserted; two bumps cost nothing a client can observe.
 *   - **Reignition candidates carry the stored centroid** (`fire_events.centroid`, the
 *     5 dp grid), where the replay computes a float centroid from the members. The
 *     rule's distance comparison is quantised to 1 mm and the grid is ~1 m, so a tie the
 *     replay breaks one way could in principle break the other here. Stated rather than
 *     hidden; recomputing from members would cost a member read per candidate.
 *
 * Every statement is exported as {@link PG_CLUSTERING_SQL} so the unit tests can pin the
 * shape; the integration test is what proves the SQL against the real schema.
 */

import { LIVE_RUN_LOCK_KEY } from './lock-classes.js';
import { assertSourceId } from '@fire-watch/contracts';
import type { ClusteringConfig } from '../../core/clustering/types.js';
import { canonicalJson } from '../../core/determinism/canonical-json.js';
import { isoFromEpochMs } from '../../core/ports/clock.js';
import type {
  BatchTransaction,
  ClusteringRun,
  ClusteringStore,
  PendingBatch,
  PendingBatchQuery,
  TickTransaction,
} from '../../core/ports/clustering-store.js';
import { epochMs, field, string } from './pg-rows.js';
import type { PgClusteringClient, Row } from './clustering-client.js';
import { decodeRun } from './clustering-rows.js';
import { PG_CLUSTERING_SQL as sql } from './clustering-sql.js';
import { batchTransaction, tickTransaction } from './clustering-transactions.js';
export type { PgClusteringClient } from './clustering-client.js';
export { aggregateArrays, verdictArrays, hullWkt } from './clustering-rows.js';
export { PG_CLUSTERING_SQL } from './clustering-sql.js';

export interface PgClusteringPool {
  connect(): Promise<PgClusteringClient>;
}

export { LIVE_RUN_LOCK_KEY };

/**
 * @param config the one parameter set this store writes under. `liveRun` refuses any
 * other, and the hull diameter is converted from the core's integer quanta with this
 * set's metric — the quantum the core measured in.
 */
export function createPgClusteringStore(
  pool: PgClusteringPool,
  config: ClusteringConfig,
): ClusteringStore {
  const quantumKm = config.values.metric.quantumKm;

  async function inTransaction<T>(
    work: (client: PgClusteringClient) => Promise<T | typeof SKIP>,
  ): Promise<T | typeof SKIP> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const value = await work(client);
      await client.query(value === SKIP ? 'ROLLBACK' : 'COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  return {
    async liveRun(requested: ClusteringConfig): Promise<ClusteringRun> {
      if (requested.version !== config.version || requested.digest !== config.digest) {
        throw new Error(
          `the clustering store was built for ${config.version} (${config.digest}) and was ` +
            `asked for ${requested.version} (${requested.digest})`,
        );
      }
      const run = await inTransaction(async (client) => {
        await client.query(sql.lockLiveRuns, [LIVE_RUN_LOCK_KEY]);
        const { rows } = await client.query<Row>(sql.selectLiveRuns);
        if (rows.length > 1) {
          throw new Error(
            `${String(rows.length)} live clustering runs exist; exactly one is expected, and ` +
              'which one continues is a D7 promotion decision, not the worker’s',
          );
        }
        const [existing] = rows;
        if (existing !== undefined) return decodeRun(existing);
        const inserted = await client.query<Row>(sql.insertLiveRun, [
          config.version,
          config.digest,
          canonicalJson(config.values),
        ]);
        const [row] = inserted.rows;
        if (row === undefined) throw new Error('clustering_runs insert returned no row');
        return decodeRun(row);
      });
      if (run === SKIP) throw new Error('unreachable: liveRun never skips');
      if (run.configVersion !== config.version || run.configDigest !== config.digest) {
        // Changing parameters under a running registry is a D7 promotion (offline run,
        // diff, ratified switch). Continuing the old run with new parameters would stamp
        // new events with a version the run never used.
        throw new Error(
          `the live clustering run ${String(run.id)} was produced under ${run.configVersion} ` +
            `(${run.configDigest}); this worker runs ${config.version} (${config.digest}). ` +
            'A parameter change is a D7 promotion, not a restart.',
        );
      }
      return run;
    },

    async pendingBatches(
      run: ClusteringRun,
      query: PendingBatchQuery,
    ): Promise<readonly PendingBatch[]> {
      if (!Number.isInteger(query.limit) || query.limit < 1) {
        throw new RangeError(`limit must be a positive integer, got ${String(query.limit)}`);
      }
      const client = await pool.connect();
      try {
        const { rows } = await client.query<Row>(sql.selectPendingBatches, [
          run.id,
          isoFromEpochMs(query.notBefore),
          query.limit,
        ]);
        return rows.map((row) => ({
          source: assertSourceId(string(field(row, 'source'), 'source')),
          availableAt: epochMs(field(row, 'available_at'), 'available_at'),
        }));
      } finally {
        client.release();
      }
    },

    async withBatch<T>(
      run: ClusteringRun,
      batch: PendingBatch,
      work: (tx: BatchTransaction) => Promise<T>,
    ): Promise<T | null> {
      const value = await inTransaction<T>(async (client) => {
        await client.query(sql.lockRun, [run.id]);
        const ledger = await client.query<Row>(sql.selectLedgerEntry, [
          run.id,
          isoFromEpochMs(batch.availableAt),
          batch.source,
        ]);
        // Another writer applied it between our `pendingBatches` and the lock: skip, and
        // roll back the (read-only) transaction rather than commit nothing.
        if (ledger.rows.length > 0) return SKIP;
        return work(batchTransaction(client, run, batch, quantumKm));
      });
      return value === SKIP ? null : value;
    },

    async withTick<T>(run: ClusteringRun, work: (tx: TickTransaction) => Promise<T>): Promise<T> {
      const value = await inTransaction<T>(async (client) => {
        const { rows } = await client.query<Row>(sql.lockRun, [run.id]);
        const [locked] = rows;
        if (locked === undefined) {
          throw new Error(`clustering run ${String(run.id)} does not exist`);
        }
        const ticked = field(locked, 'lifecycle_ticked_at');
        return work(
          tickTransaction(
            client,
            run,
            ticked === null ? null : epochMs(ticked, 'lifecycle_ticked_at'),
          ),
        );
      });
      if (value === SKIP) throw new Error('unreachable: a tick never skips');
      return value;
    },
  };
}

/** Sentinel for "roll back and report skipped"; never a value `work` can return. */
const SKIP: unique symbol = Symbol('skip');
