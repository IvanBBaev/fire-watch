// R5-SRE-7: `provision.sh --restore-from`, run for real against a stand-in host.
//
// `ssh` is replaced by a shell that evaluates the remote command the way sshd does, and
// `docker` by a script that records its arguments. The restore CLI is a stand-in too: it
// calls the command prefix it was given with arguments that break when a shell splits them.

import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Each case runs the real script, a process per step; a loaded machine needs the room.
const SCRIPT_TIMEOUT = 60_000;

const INFRA = fileURLToPath(new URL('../', import.meta.url));
const AWKWARD = ['-c', `SELECT 'it''s' AS "a b";`, '$HOME `id` \\ *', '', 'line\nbreak'];
const KEY = 'fw-main/daily/2026/12/24/fire-watch-main-20261224T022000Z.dump.age';

let root: string;
let bin: string;

function script(path: string, body: string): void {
  writeFileSync(path, body);
  chmodSync(path, 0o755);
}

function restore(args: readonly string[], env: Record<string, string> = {}) {
  return spawnSync('bash', [join(root, 'infra/provision.sh'), ...args], {
    encoding: 'utf8',
    env: { HOME: root, TMPDIR: root, PATH: `${bin}:${process.env['PATH'] ?? ''}`, ...env },
  });
}

function calls(): { args: string[]; stdin: string }[] {
  const log = join(root, 'docker.log');
  if (!existsSync(log)) return [];
  return readFileSync(log, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as { args: string[]; stdin: string });
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'fw-restore-from-'));
  bin = join(root, 'bin');
  mkdirSync(bin);
  mkdirSync(join(root, 'infra'));
  mkdirSync(join(root, 'server/dist/app'), { recursive: true });
  cpSync(join(INFRA, 'provision.sh'), join(root, 'infra/provision.sh'));
  cpSync(join(INFRA, 'cloud-init.yaml'), join(root, 'infra/cloud-init.yaml'));
  writeFileSync(join(root, 'package.json'), '{"type":"commonjs"}');
  script(join(bin, 'age'), '#!/bin/sh\n');
  // The last argument is the remote command, which the remote login shell evaluates.
  script(join(bin, 'ssh'), '#!/bin/bash\nexec bash -c "${@: -1}"\n');
  script(
    join(bin, 'docker'),
    `#!${process.execPath}
const { appendFileSync, readFileSync } = require('node:fs');
if (process.argv.includes('pg_isready') && process.env.FAKE_PG_DOWN) process.exit(1);
const stdin = process.argv.includes('-i') ? readFileSync(0, 'utf8') : '';
appendFileSync(${JSON.stringify(join(root, 'docker.log'))},
  JSON.stringify({ args: process.argv.slice(2), stdin }) + '\\n');
`,
  );
  writeFileSync(
    join(root, 'server/dist/app/restore-cli.js'),
    `const { spawnSync } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const run = spawnSync(process.env.FIRE_WATCH_BACKUP_PG_EXEC, ${JSON.stringify(['psql', ...AWKWARD])},
  { input: 'dump bytes', encoding: 'utf8' });
writeFileSync(${JSON.stringify(join(root, 'cli.json'))}, JSON.stringify({
  argv: process.argv.slice(2), user: process.env.PGUSER,
  workdir: process.env.FIRE_WATCH_RESTORE_WORKDIR, status: run.status, stderr: run.stderr }));
process.exit(Number(process.env.FAKE_CLI_EXIT ?? 0));
`,
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function cli(): { argv: string[]; user: string; workdir: string; status: number; stderr: string } {
  return JSON.parse(readFileSync(join(root, 'cli.json'), 'utf8')) as ReturnType<typeof cli>;
}

describe('provision.sh --restore-from', { timeout: SCRIPT_TIMEOUT }, () => {
  it('hands every Postgres argument and the dump to the remote container unchanged', () => {
    const run = restore(['--restore-from', 'newest', '--ip', '192.0.2.1']);
    expect(run.status, run.stderr).toBe(0);
    expect(cli()).toMatchObject({ status: 0, stderr: '', user: 'postgres' });
    expect(calls().at(-1)).toEqual({
      args: ['exec', '-i', 'fire-watch-postgres-1', 'psql', ...AWKWARD],
      stdin: 'dump bytes',
    });
    expect(cli().argv).toEqual([expect.stringMatching(/^--database=fw_restore_\d{12}$/)]);
    expect(run.stdout).toContain('RESTORED AND VERIFIED');
    // Downloads land in the run's own directory, which is gone afterwards.
    expect(cli().workdir.startsWith(root)).toBe(true);
    expect(existsSync(join(cli().workdir, '..'))).toBe(false);
  });

  it('passes a key, a database name and --main-only through', () => {
    const run = restore([
      ...['--restore-from', KEY, '--ip', '192.0.2.1'],
      ...['--restore-database', 'fw_restore_1224', '--main-only'],
    ]);
    expect(run.status, run.stderr).toBe(0);
    expect(cli().argv).toEqual(['--database=fw_restore_1224', `--key=${KEY}`, '--main-only']);
  });

  it('keeps the exit code of the CLI and says not to promote', () => {
    for (const code of ['1', '2']) {
      const run = restore(['--restore-from', 'newest', '--ip', '192.0.2.1'], {
        FAKE_CLI_EXIT: code,
      });
      expect(run.status).toBe(Number(code));
      expect(run.stderr).toContain('do not promote');
      expect(run.stdout).not.toContain('RESTORED AND VERIFIED');
    }
  });

  it('starts nothing when Postgres does not answer', () => {
    const run = restore(['--restore-from', 'newest', '--ip', '192.0.2.1'], { FAKE_PG_DOWN: '1' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('deploy first');
    expect(existsSync(join(root, 'cli.json'))).toBe(false);
  });

  it('names every problem at once', () => {
    rmSync(join(root, 'server/dist/app/restore-cli.js'));
    const run = restore([
      ...['--restore-from', 'fw-personal/x', '--ip', '192.0.2.1'],
      ...['--force-new', '--verify-only'],
    ]);
    expect(run.status).toBe(2);
    for (const problem of ['neither', 'not built', '--force-new', 'conflicts with --verify-only']) {
      expect(run.stderr).toContain(problem);
    }
    const stray = restore(['--verify-only', '--ip', '192.0.2.1', '--main-only']);
    expect(stray.status).toBe(2);
    expect(stray.stderr).toContain('--main-only');
  });

  it('plans without contacting anything', () => {
    const run = restore(['--restore-from', 'newest', '--ip', '192.0.2.1', '--dry-run']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('restore-cli.js --database=fw_restore_');
    expect(calls()).toEqual([]);
  });
});
