import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Each case runs the real installer up to three times, one process per file and check.
const INSTALL_TIMEOUT = 60_000;

const infra = fileURLToPath(new URL('../', import.meta.url));
const payload = join(infra, 'host');
let root: string;
let release: string;
const installed = () => join(root, 'usr/local/sbin/fw-diskguard');
function deploy(source = release) {
  return spawnSync('bash', [join(infra, 'install-host.sh'), source, root], { encoding: 'utf8' });
}
function inventory(dir: string) {
  return readdirSync(dir)
    .filter((name) => name !== 'SHA256SUMS')
    .sort()
    .map(
      (name) =>
        createHash('sha256')
          .update(readFileSync(join(dir, name)))
          .digest('hex') +
        '  ' +
        name +
        '\n',
    )
    .join('');
}

describe('release-managed host payload', { timeout: INSTALL_TIMEOUT }, () => {
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'fw-test-host-'));
    release = join(root, 'release');
    cpSync(payload, release, { recursive: true });
    for (const dir of [
      'etc/fire-watch',
      'etc/systemd/system',
      'usr/local/sbin',
      'srv/fire-watch',
    ]) {
      mkdirSync(join(root, dir), { recursive: true });
    }
  }, INSTALL_TIMEOUT);
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  it('covers every shipped file and parses each shell script without running it', () => {
    expect(readFileSync(join(payload, 'SHA256SUMS'), 'utf8')).toBe(inventory(payload));
    for (const file of [
      'deploy.sh',
      'install-host.sh',
      'provision.sh',
      ...readdirSync(payload)
        .filter((name) => name.startsWith('fw-') && !name.endsWith('.service'))
        .map((name) => 'host/' + name),
    ]) {
      const run = spawnSync('bash', ['-n', join(infra, file)], { encoding: 'utf8' });
      expect(run.status, run.stderr).toBe(0);
    }
  });
  it('accepts a verified upgrade and rollback against the previous installed baseline', () => {
    const first = deploy();
    expect(first.status, first.stderr).toBe(0);
    expect(statSync(installed()).mode & 0o777).toBe(0o750);
    const original = readFileSync(installed(), 'utf8');
    writeFileSync(join(release, 'fw-diskguard'), original + '# updated\n');
    writeFileSync(join(release, 'SHA256SUMS'), inventory(release));
    expect(deploy().status).toBe(0);
    expect(readFileSync(installed(), 'utf8')).toContain('# updated');
    expect(deploy(payload).status).toBe(0);
    expect(readFileSync(installed(), 'utf8')).toBe(original);
  });
  it('refuses damaged or incomplete releases before writing the first file', () => {
    writeFileSync(join(release, 'fw-provision'), 'changed');
    expect(deploy().status).toBe(1);
    writeFileSync(join(release, 'SHA256SUMS'), '');
    expect(deploy().status).toBe(1);
    expect(readdirSync(join(root, 'etc/fire-watch'))).toEqual([]);
  });
  it('refuses to overwrite local drift or unmanaged files', () => {
    expect(deploy().status).toBe(0);
    writeFileSync(installed(), 'drift');
    expect(deploy().status).toBe(1);
    rmSync(join(root, 'etc/fire-watch/host.sha256'));
    expect(deploy().status).toBe(1);
    expect(readFileSync(installed(), 'utf8')).toBe('drift');
  });
});
