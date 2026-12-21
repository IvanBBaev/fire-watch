/* eslint-disable @typescript-eslint/no-require-imports -- Shared with the synchronous CommonJS dependency-cruiser config. */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
/* eslint-enable @typescript-eslint/no-require-imports */

// Share the exact exceptions between dependency-cruiser and the root walk.
// Only rows in the dedicated table count. A prose link cannot excuse a module.
const ledger = readFileSync(join(__dirname, '../docs/DARK-CODE.md'), 'utf8');
const table = ledger
  .replaceAll('\r\n', '\n')
  .split('## Server reachability exceptions\n')[1]
  ?.split('\n## ')[0];
if (table === undefined) throw new Error('Missing server reachability ledger');
const exceptions = new Set(
  Array.from(
    table.matchAll(/^\| `(server\/src\/[\w./-]+\.tsx?)` \| [^|\n]+ \|$/gm),
    (match) => match[1],
  ),
);
const entries = /^server\/src\/(?:app\/(?:api|worker)|.+-cli)\.ts$/;
const support =
  /(?:\.test\.tsx?$|\.d\.ts$|\/__fixtures__\/|-testkit\.ts$|\/adapters\/db\/(?:staff-)?postgis-fixture\.ts$|\/core\/stream\/test-rows\.ts$)/;
module.exports = { entries, support, exceptions };
