/* eslint-disable @typescript-eslint/no-require-imports -- Shared with the synchronous CommonJS dependency-cruiser config. */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseLedger } = require('./dark-code-ledger.cjs');
/* eslint-enable @typescript-eslint/no-require-imports */

// Share the exact exceptions between dependency-cruiser and the root walk.
const ledger = parseLedger(readFileSync(join(__dirname, '../docs/DARK-CODE.md'), 'utf8'));
const exceptions = new Set(ledger.unreachable.map((row) => row.module));
const entries = /^server\/src\/(?:app\/(?:api|worker)|.+-cli)\.ts$/;
const support =
  /(?:\.test\.tsx?$|\.d\.ts$|\/__fixtures__\/|-testkit\.ts$|\/adapters\/db\/(?:staff-)?postgis-fixture\.ts$|\/core\/stream\/test-rows\.ts$)/;
module.exports = { entries, support, exceptions, ledger };
