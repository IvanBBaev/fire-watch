import { describe, expect, it } from 'vitest';

import { baseBackupKey, walFileKey } from './wal-archive.js';
import {
  runWalRestore,
  runWalShip,
  type SpooledWalFile,
  type WalBaseRecord,
  type WalRestoreWorkspace,
  type WalShipState,
  type WalSpool,
} from './wal-run.js';

const ID = '7400000000000000001';
const NOW = Date.UTC(2026, 11, 24, 12, 0, 0);
const A = '000000010000000000000005';
const B = '000000010000000000000006';
const SHA = 'a'.repeat(64);

interface ShipOptions {
  readonly failOn?: string;
  readonly ledger?: WalShipState;
  readonly databaseDown?: boolean;
  /** What the spooled segments say about themselves. */
  readonly headerId?: string | null;
}

function shipWorld(options: ShipOptions = {}) {
  let base: WalBaseRecord | null = null;
  let spooled: readonly SpooledWalFile[] = [
    { fileName: A, writtenAtMs: NOW - 120_000 },
    { fileName: B, writtenAtMs: NOW - 60_000 },
  ];
  const uploaded: string[] = [];
  let recorded = options.ledger ?? null;
  const spool: WalSpool = {
    list: () => Promise.resolve(spooled),
    segmentSystemId: () => Promise.resolve(options.headerId ?? null),
    encrypt: (name) => Promise.resolve({ path: `/staging/${name}`, bytes: 1, sha256: SHA }),
    discard: (name) => {
      spooled = spooled.filter((file) => file.fileName !== name);
      return Promise.resolve();
    },
  };
  return {
    uploaded,
    left: () => spooled.map((file) => file.fileName),
    recorded: () => recorded,
    spool: (...files: readonly SpooledWalFile[]) => {
      spooled = files;
    },
    takeBase: (record: WalBaseRecord) => {
      base = record;
    },
    run: () =>
      runWalShip({
        database: {
          systemId: () =>
            options.databaseDown === true
              ? Promise.reject(new Error('no server'))
              : Promise.resolve(ID),
        },
        spool,
        writer: {
          upload: (key) => {
            if (key === options.failOn) return Promise.reject(new Error('R2 is down'));
            uploaded.push(key);
            return Promise.resolve({ etag: null });
          },
        },
        ledger: {
          lastSystemId: () => Promise.resolve(recorded === null ? null : ID),
          read: () => Promise.resolve(recorded),
          write: (_id, state) => {
            recorded = state;
            return Promise.resolve();
          },
          readBase: () => Promise.resolve(base),
          writeBase: () => Promise.reject(new Error('ship never writes the base record')),
        },
        clock: { now: () => NOW },
      }),
  };
}

const shippedTo = (lastSegment: string, at: number): WalShipState => ({
  recoveryPointMs: at,
  lastSegment,
  lastWrittenMs: at,
  gapBefore: null,
});

describe('runWalShip', () => {
  it('uploads in order, empties the spool and moves the recovery point', async () => {
    const world = shipWorld();
    expect(await world.run()).toEqual({
      shipped: 2,
      recoveryPointMs: NOW - 60_000,
      lagSeconds: 60,
      status: 'ok',
      gapBefore: null,
    });
    expect(world.uploaded).toEqual([walFileKey(ID, A), walFileKey(ID, B)]);
    expect(world.left()).toEqual([]);
  });

  it('keeps an unsent file and the recovery point before it', async () => {
    const world = shipWorld({ failOn: walFileKey(ID, B) });
    await expect(world.run()).rejects.toThrow('R2 is down');
    expect(world.left()).toEqual([B]);
    expect(world.recorded()?.recoveryPointMs).toBe(NOW - 120_000);
  });

  it('reports a growing lag when nothing reaches the spool', async () => {
    const world = shipWorld({ ledger: shippedTo(A, NOW - 4_000_000) });
    world.spool();
    expect(await world.run()).toMatchObject({ shipped: 0, lagSeconds: 4_000, status: 'critical' });
  });
});

describe('runWalShip across a hole', () => {
  // Archiving was off between 6 and 9: 7 and 8 exist nowhere.
  const NINE = '000000010000000000000009';
  const TEN = '00000001000000000000000A';
  const before = shippedTo(B, NOW - 2 * 3_600_000);

  it('uploads what follows but holds the recovery point, so the lag pages', async () => {
    const world = shipWorld({ ledger: before });
    world.spool(
      { fileName: NINE, writtenAtMs: NOW - 120_000 },
      { fileName: TEN, writtenAtMs: NOW - 60_000 },
    );
    expect(await world.run()).toEqual({
      shipped: 2,
      recoveryPointMs: before.recoveryPointMs,
      lagSeconds: 7_200,
      status: 'critical',
      gapBefore: NINE,
    });
    expect(await world.run()).toMatchObject({ shipped: 0, status: 'critical', gapBefore: NINE });
  });

  it('moves on only once a base backup starts past the hole and the WAL covers it', async () => {
    const world = shipWorld({ ledger: before });
    world.spool({ fileName: NINE, writtenAtMs: NOW - 120_000 });
    world.takeBase({ startSegment: B, takenAtMs: NOW - 7_300_000 });
    expect(await world.run()).toMatchObject({ gapBefore: NINE });

    world.takeBase({ startSegment: NINE, takenAtMs: NOW - 90_000 });
    expect(await world.run()).toMatchObject({ gapBefore: NINE, status: 'critical' });

    world.spool({ fileName: TEN, writtenAtMs: NOW - 60_000 });
    expect(await world.run()).toMatchObject({
      gapBefore: null,
      recoveryPointMs: NOW - 60_000,
      status: 'ok',
    });
  });

  it('does not take a repeated upload or a new timeline for a hole', async () => {
    const world = shipWorld({ ledger: before });
    world.spool(
      { fileName: B, writtenAtMs: before.lastWrittenMs },
      { fileName: '000000020000000000000007', writtenAtMs: NOW - 60_000 },
    );
    expect(await world.run()).toMatchObject({ gapBefore: null, recoveryPointMs: NOW - 60_000 });
  });
});

describe('runWalShip without a database', () => {
  const ledger = shippedTo('000000010000000000000004', NOW - 180_000);

  it('ships what is spooled when every segment names the known cluster', async () => {
    const world = shipWorld({ databaseDown: true, ledger, headerId: ID });
    expect(await world.run()).toMatchObject({ shipped: 2, status: 'ok' });
    expect(world.uploaded).toEqual([walFileKey(ID, A), walFileKey(ID, B)]);
  });

  it.each([
    ['another cluster', { ledger, headerId: '7400000000000000002' }],
    ['an unreadable header', { ledger, headerId: null }],
    ['nothing shipped before', { headerId: ID }],
  ])('uploads nothing for %s', async (_case, options) => {
    const world = shipWorld({ databaseDown: true, ...options });
    await expect(world.run()).rejects.toThrow('no server');
    expect(world.uploaded).toEqual([]);
    expect(world.left()).toEqual([A, B]);
  });
});

describe('runWalRestore', () => {
  function restoreWorld(recordedSha256: string | null) {
    const steps: string[] = [];
    const step = (text: string) => {
      steps.push(text);
      return Promise.resolve();
    };
    const workspace: WalRestoreWorkspace = {
      prepare: () => step('prepare'),
      downloadPath: (name) => `/work/${name}`,
      unpackBase: () => step('base'),
      unpackWal: (_path, name) => step(name),
      discard: (path) => step(`discard ${path}`),
      configureRecovery: (targetMs) => step(`recover ${String(targetMs)}`),
    };
    const keys = [baseBackupKey(ID, NOW - 1_000, A), walFileKey(ID, A)];
    const reader = {
      list: () => Promise.resolve(keys.map((key) => ({ key, lastModifiedMs: NOW, sizeBytes: 1 }))),
      download: (key: string, path: string) =>
        Promise.resolve({ key, path, bytes: 1, sha256: SHA, recordedSha256 }),
    };
    return {
      steps,
      run: () => runWalRestore({ targetMs: NOW, systemId: null }, { reader, workspace }),
    };
  }

  it('unpacks the base, then the WAL, then arms recovery, and leaves no download behind', async () => {
    const world = restoreWorld(SHA);
    await world.run();
    expect(world.steps).toEqual([
      'prepare',
      'base',
      'discard /work/base.tar.gz.age',
      A,
      `discard /work/${A}.gz.age`,
      `recover ${String(NOW)}`,
    ]);
  });

  it('refuses an object that does not match its recorded hash, or has none', async () => {
    for (const recorded of ['b'.repeat(64), null]) {
      const world = restoreWorld(recorded);
      await expect(world.run()).rejects.toThrow(/sha256/);
      expect(world.steps).toEqual(['prepare', 'discard /work/base.tar.gz.age']);
    }
  });
});
