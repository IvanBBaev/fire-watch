import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const guard = fileURLToPath(new URL('../host/fw-diskguard', import.meta.url));

// No external commands are reachable in the test shell. All cleanup is simulated.
function simulate(before: string, after: string) {
  return spawnSync(
    '/bin/bash',
    [
      '-c',
      `
    source "$1"
    df() {
      if [[ "$1" == -h ]]; then return 0; fi
      if [[ "$READING" == error ]]; then return 1; fi
      printf 'Use%%\\n %s\\n' "$READING"
    }
    date() { echo now; }
    docker() { echo "docker $*"; }
    journalctl() { echo "journalctl $*"; }
    apt-get() { echo "apt-get $*"; READING="$AFTER"; }
    guard_disk
  `,
      'test-guard',
      guard,
    ],
    { encoding: 'utf8', env: { PATH: '/nonexistent', READING: before, AFTER: after } },
  );
}

describe('host disk guard', () => {
  it('leaves the host alone through the 80 percent boundary', () => {
    const result = simulate('80%', 'error');
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe('');
  });
  it('keeps rollback tags and database volumes when clearing space', () => {
    const result = simulate('81%', '75%');
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout.split('\n').filter((line) => line.startsWith('docker '))).toEqual([
      'docker image prune -f --filter until=168h',
      'docker container prune -f --filter until=168h',
      'docker builder prune -af',
    ]);
    expect(result.stdout).toContain('after prune: 75%');
  });
  it.each(['error', '', 'unknown', '98 GB'])(
    'fails before cleanup for a bad reading %s',
    (reading) => {
      const result = simulate(reading, '5%');
      expect(result.status).toBe(1);
      expect(result.stdout).not.toContain('docker');
    },
  );
  it.each(['90%', '100%', 'error'])(
    'signals the unit when remaining usage is high or unavailable: %s',
    (after) => {
      expect(simulate('95%', after).status).toBe(1);
    },
  );
});
