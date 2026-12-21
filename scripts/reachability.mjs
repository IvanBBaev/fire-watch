// The CI boundaries step supplies dependency-cruiser's TypeScript graph.
// A disconnected group can import itself or have tests without being an orphan.
import { readFileSync } from 'node:fs';
import policy from './server-modules.cjs';

const { entries, support, exceptions } = policy;

const { modules } = JSON.parse(readFileSync(0, 'utf8'));
const graph = new Map(
  modules
    .filter(({ source }) => source.startsWith('server/src/') && !support.test(source))
    .map(({ source, dependencies }) => [source, dependencies.map((edge) => edge.resolved)]),
);
for (const name of ['api', 'worker']) {
  if (!graph.has(`server/src/app/${name}.ts`)) throw new Error(`Missing production root: ${name}`);
}
const roots = [...graph.keys()].filter((file) => entries.test(file));
const pending = [...roots];
const reached = new Set();
while (pending.length) {
  const file = pending.pop();
  if (reached.has(file) || !graph.has(file)) continue;
  reached.add(file);
  pending.push(...graph.get(file));
}

const missing = [...graph.keys()].filter((file) => !reached.has(file) && !exceptions.has(file));
const stale = [...exceptions].filter((file) => !graph.has(file) || reached.has(file));
for (const file of missing.sort()) console.error(`Unreachable server module: ${file}`);
for (const file of stale.sort()) console.error(`Remove stale docs/DARK-CODE.md exception: ${file}`);
if (missing.length || stale.length) {
  process.exitCode = 1;
} else {
  console.log(
    `Server reachability: ${reached.size} modules from ${roots.length} entry points, ${exceptions.size} documented exceptions.`,
  );
}
