import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createProcessRunner } from './process-runner.js';
import { createFsWalLedger, createFsWalSpool } from './wal-tools.js';

const ID = '7400000000000000001';
const SEGMENT = '000000010000000000000005';
const STATE = {
  recoveryPointMs: 1_000,
  lastSegment: SEGMENT,
  lastWrittenMs: 2_000,
  gapBefore: SEGMENT,
};

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'fw-wal-tools-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('createFsWalLedger', () => {
  it('keeps the two records apart and answers for its own cluster only', async () => {
    const path = join(dir, 'staging', 'wal.json');
    const ledger = createFsWalLedger(path);
    expect(await ledger.read(ID)).toBeNull();
    expect(await ledger.lastSystemId()).toBeNull();
    await ledger.write(ID, STATE);
    await ledger.writeBase(ID, { startSegment: SEGMENT, takenAtMs: 3_000 });
    await ledger.write(ID, { ...STATE, gapBefore: null });

    const reopened = createFsWalLedger(path);
    expect(await reopened.read(ID)).toEqual({ ...STATE, gapBefore: null });
    expect(await reopened.readBase(ID)).toEqual({ startSegment: SEGMENT, takenAtMs: 3_000 });
    expect(await reopened.lastSystemId()).toBe(ID);
    expect(await reopened.read('1')).toBeNull();
    expect(await reopened.readBase('1')).toBeNull();
  });

  it('reads a damaged file as empty', async () => {
    const path = join(dir, 'wal.json');
    writeFileSync(path, '{"system_id":');
    expect(await createFsWalLedger(path).read(ID)).toBeNull();
  });
});

describe('segmentSystemId', () => {
  // The layout itself is checked against a real segment in wal-archive.integration.test.ts.
  function segment(flags: number): Buffer {
    const page = Buffer.alloc(8_192);
    page.writeUInt16LE(0xd113, 0);
    page.writeUInt16LE(flags, 2);
    page.writeBigUInt64LE(BigInt(ID), 24);
    return page;
  }

  it('reads the id from a long page header and refuses anything else', async () => {
    const spoolDir = join(dir, 'spool');
    mkdirSync(spoolDir);
    const spool = createFsWalSpool(createProcessRunner(), {
      spoolDir,
      stagingDir: join(dir, 'staging'),
      ageRecipient: 'age1standin',
    });
    const put = (body: Buffer) => {
      writeFileSync(join(spoolDir, `${SEGMENT}.gz`), gzipSync(body));
    };
    put(segment(0x0002));
    expect(await spool.segmentSystemId(SEGMENT)).toBe(ID);
    put(segment(0));
    expect(await spool.segmentSystemId(SEGMENT)).toBeNull();
    put(Buffer.alloc(10));
    expect(await spool.segmentSystemId(SEGMENT)).toBeNull();
    await expect(spool.segmentSystemId('000000010000000000000006')).rejects.toThrow(/ENOENT/);
  });
});
