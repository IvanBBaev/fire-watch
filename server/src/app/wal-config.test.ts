import { describe, expect, it } from 'vitest';

import { ConfigError } from './config.js';
import { DEFAULT_WAL_SPOOL, parseWalArgs, readWalSpoolDir } from './wal-config.js';

describe('parseWalArgs', () => {
  it('reads the three commands', () => {
    expect(parseWalArgs(['ship'])).toEqual({ command: 'ship' });
    expect(
      parseWalArgs([
        'restore',
        '--data-dir=/srv/pitr',
        '--target-time=2026-12-24T14:30:00+02:00',
        '--system-id=42',
      ]),
    ).toEqual({
      command: 'restore',
      dataDir: '/srv/pitr',
      targetMs: Date.UTC(2026, 11, 24, 12, 30),
      systemId: '42',
    });
  });

  it.each([
    [[]],
    [['drop']],
    [['ship', '--now']],
    [['restore']],
    [['restore', '--data-dir=relative']],
    [['restore', '--data-dir=/a', '--target-time=2026-12-24T14:30:00']],
    [['restore', '--data-dir=/a', '--target-time=yesterday']],
    [['restore', '--data-dir=/a', '--system-id=x']],
  ])('refuses %j', (argv) => {
    expect(() => parseWalArgs(argv)).toThrow(ConfigError);
  });
});

it('defaults the spool and refuses a relative one', () => {
  expect(readWalSpoolDir({})).toBe(DEFAULT_WAL_SPOOL);
  expect(() => readWalSpoolDir({ FIRE_WATCH_WAL_SPOOL: 'spool' })).toThrow(ConfigError);
});
