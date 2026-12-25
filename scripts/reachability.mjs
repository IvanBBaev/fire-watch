// The CI boundaries step supplies dependency-cruiser's TypeScript graph.
// A disconnected group can import itself or have tests without being an orphan.
//
//   ... | node scripts/reachability.mjs            check docs/DARK-CODE.md
//   ... | node scripts/reachability.mjs --write    refresh its generated table first
import { readFileSync, writeFileSync } from 'node:fs';
import ledgerTools from './dark-code-ledger.cjs';
import policy from './server-modules.cjs';

const { gatedModules, overdue, parseLedger, problems, renderGated } = ledgerTools;
const { entries, support } = policy;
let { ledger } = policy;

const { modules } = JSON.parse(readFileSync(0, 'utf8'));
const graph = new Map(
  modules
    .filter(({ source }) => source.startsWith('server/src/') && !support.test(source))
    .map(({ source, dependencies }) => [source, dependencies.map((edge) => edge.resolved)]),
);

if (process.argv.includes('--write')) {
  const path = new URL('../docs/DARK-CODE.md', import.meta.url);
  const table = renderGated(gatedModules(graph, ledger.switches));
  const text = readFileSync(path, 'utf8').replace(ledger.generated, () => table);
  writeFileSync(path, text);
  ledger = parseLedger(text);
}

const found = problems(graph, entries, ledger);
for (const line of found) console.error(line);

// A date must not block an urgent fix, so only the daily run fails on it, and that run
// already reaches the owner (.github/workflows/nightly-failure.yml).
// eslint-disable-next-line no-restricted-syntax -- a CI script with no Clock port; only the date is read
const late = overdue(ledger, new Date().toISOString().slice(0, 10));
const nightly = process.env['GITHUB_EVENT_NAME'] === 'schedule';
for (const row of late) {
  const text = `Kill date ${row.kill} has arrived for ${row.name} (${row.task}): delete it or record why it stays.`;
  console.log(process.env['GITHUB_ACTIONS'] ? `::warning file=docs/DARK-CODE.md::${text}` : text);
}

if (found.length > 0 || (nightly && late.length > 0)) {
  process.exitCode = 1;
} else {
  const gated = gatedModules(graph, ledger.switches).size;
  console.log(
    `Server reachability: ${graph.size} modules, ${ledger.unreachable.length} unreachable and ${gated} switch-gated, all in docs/DARK-CODE.md.`,
  );
}
