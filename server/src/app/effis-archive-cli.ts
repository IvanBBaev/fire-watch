#!/usr/bin/env node
import { parseArgs } from 'node:util';

import { systemClock } from '../adapters/clock/system-clock.js';
import { checkEffisArchive, fetchEffisArchive } from '../adapters/fit/effis-archive.js';

const {
  values: { root, check },
} = parseArgs({
  options: { root: { type: 'string' }, check: { type: 'boolean', default: false } },
});
if (!root) throw new Error('Usage: pnpm effis:archive --root <fit-input> [--check]');
const result = check
  ? await checkEffisArchive(root)
  : await fetchEffisArchive(
      root,
      (url) => fetch(url, { signal: AbortSignal.timeout(600_000) }),
      systemClock,
    );
process.stdout.write(JSON.stringify(result, null, 2) + '\n');
