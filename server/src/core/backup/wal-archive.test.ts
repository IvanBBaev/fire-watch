import { describe, expect, it } from 'vitest';

import { ERASURE_HORIZON } from '../erasure/erasure-horizon.js';
import { BACKUP_RETENTION, lifecycleRules, planRetention } from './retention.js';
import {
  BASE_BACKUP_INTERVAL_DAYS,
  baseBackupKey,
  parseWalArchiveKey,
  planWalRestore,
  WAL_RETENTION_DAYS,
  walFileKey,
  walLag,
} from './wal-archive.js';

const ID = '7400000000000000001';
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 7, 4, 0, 0);
const segment = (n: number, timeline = 1) =>
  timeline.toString(16).padStart(8, '0').toUpperCase() +
  Math.floor(n / 256)
    .toString(16)
    .padStart(8, '0')
    .toUpperCase() +
  (n % 256).toString(16).padStart(8, '0').toUpperCase();
const wal = (...names: string[]) => names.map((name) => walFileKey(ID, name));

describe('WAL archive keys', () => {
  it('round-trips segments, histories, backup labels and base backups', () => {
    for (const name of [segment(5), '00000002.history', `${segment(5)}.00000028.backup`]) {
      expect(parseWalArchiveKey(walFileKey(ID, name))).toMatchObject({
        kind: 'wal',
        systemId: ID,
        fileName: name,
      });
    }
    expect(parseWalArchiveKey(baseBackupKey(ID, T0, segment(5)))).toMatchObject({
      kind: 'base',
      takenAtMs: T0,
      startSegment: segment(5),
    });
  });

  it('refuses names that could leave the prefix', () => {
    expect(() => walFileKey(ID, '../fw-main/x')).toThrow(RangeError);
    expect(() => walFileKey('../1', segment(1))).toThrow(RangeError);
    expect(parseWalArchiveKey(`fw-wal/${ID}/wal/../../x.gz.age`)).toBeNull();
    expect(parseWalArchiveKey(`fw-wal/${ID}/wal/00000001....gz.age`)).toBeNull();
  });
});

describe('planWalRestore', () => {
  const older = baseBackupKey(ID, T0, segment(5));
  const newer = baseBackupKey(ID, T0 + 7 * DAY, segment(258));

  it('takes the newest base at or before the target, and the WAL from its first segment', () => {
    const keys = [older, newer, ...wal(segment(4), segment(5), segment(6), segment(7))];
    const plan = planWalRestore(keys, { targetMs: T0 + DAY, systemId: null });
    expect(plan.base.key).toBe(older);
    expect(plan.wal.map((w) => w.fileName)).toEqual([segment(5), segment(6), segment(7)]);
    expect(() => planWalRestore(keys, { targetMs: T0 - 1, systemId: null })).toThrow(/no base/);
  });

  it('counts across the 256-segment boundary and across a timeline switch', () => {
    const keys = [
      baseBackupKey(ID, T0, segment(254)),
      ...wal(segment(254), segment(255), segment(256), '00000002.history', segment(256, 2)),
    ];
    expect(planWalRestore(keys, { targetMs: null, systemId: null })).toMatchObject({
      gapAfter: null,
      wal: { length: 5 },
    });
  });

  it('stops at a hole when there is a target, and refuses "latest"', () => {
    const keys = [older, ...wal(segment(5), segment(6), segment(8))];
    const plan = planWalRestore(keys, { targetMs: T0 + DAY, systemId: null });
    expect(plan.gapAfter).toBe(segment(6));
    expect(plan.wal.map((w) => w.fileName)).toEqual([segment(5), segment(6)]);
    expect(() => planWalRestore(keys, { targetMs: null, systemId: null })).toThrow(/gap after/);
  });

  it('refuses a base whose first segment is missing, and an unnamed cluster', () => {
    const request = { targetMs: null, systemId: null };
    expect(() => planWalRestore([older, ...wal(segment(6))], request)).toThrow(/not archived/);
    expect(() => planWalRestore([], request)).toThrow(/empty/);
    const two = [older, baseBackupKey('42', T0, segment(1)), walFileKey('42', segment(1))];
    expect(() => planWalRestore(two, request)).toThrow(/2 clusters/);
    expect(planWalRestore(two, { targetMs: null, systemId: '42' }).base.systemId).toBe('42');
  });
});

describe('WAL retention', () => {
  it('clears an erased row inside the horizon even when a page kept it until the next vacuum', () => {
    const tier = ERASURE_HORIZON.backupTiers.find((t) => t.tier === 'wal-pitr');
    expect(tier?.retentionDays).toBe(WAL_RETENTION_DAYS);
    expect(
      BASE_BACKUP_INTERVAL_DAYS + WAL_RETENTION_DAYS + BACKUP_RETENTION.noncurrentVersionDays,
    ).toBeLessThanOrEqual(ERASURE_HORIZON.horizonDays);
    expect(lifecycleRules().find((rule) => rule.prefix === 'fw-wal/')).toMatchObject({
      expireCurrentAfterDays: WAL_RETENTION_DAYS,
    });
  });

  it('ages a base by its key and a segment by its upload', () => {
    const now = T0 + WAL_RETENTION_DAYS * DAY;
    const listed = (key: string, lastModifiedMs: number | null) => ({
      key,
      lastModifiedMs,
      sizeBytes: 1,
    });
    const plan = planRetention(
      [
        listed(baseBackupKey(ID, T0, segment(5)), now),
        listed(walFileKey(ID, segment(5)), now - DAY),
        listed(walFileKey(ID, segment(6)), T0),
        listed(walFileKey(ID, segment(7)), null),
      ],
      now,
    );
    expect(plan.verdicts.map((v) => v.action)).toEqual([
      'expire',
      'keep',
      'expire',
      'unrecognized',
    ]);
  });
});

describe('walLag', () => {
  it('warns past 15 minutes and turns critical past 60', () => {
    expect(walLag(null, T0)).toEqual({ seconds: null, status: 'no_data' });
    expect(walLag(T0, T0 + 900_000).status).toBe('ok');
    expect(walLag(T0, T0 + 901_000).status).toBe('warn');
    expect(walLag(T0, T0 + 3_601_000).status).toBe('critical');
  });
});
