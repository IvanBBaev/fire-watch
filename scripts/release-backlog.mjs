// Review 26 E-9. Read-only companion to the v1 release ledger.
// Run node scripts/release-backlog.mjs from the repository root.
// Count top-level decision bullets only. A single bullet may group multiple decisions.
// V2 effort comes from the feature catalog for tracked built items. V3 uses the
// work plan's done rows. Neither number is elapsed time or launch credit.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

function section(text, start, end) {
  const offset = text.indexOf(start);
  const stop = text.indexOf(end, offset + start.length);
  if (offset < 0 || stop < 0) throw new Error('Missing section ' + start);
  return text.slice(offset + start.length, stop);
}

function registerSize(source, name) {
  const tree = ts.createSourceFile('register.ts', source, ts.ScriptTarget.Latest);
  for (const statement of tree.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(tree) !== name) continue;
      let value = declaration.initializer;
      while (value && (ts.isAsExpression(value) || ts.isSatisfiesExpression(value)))
        value = value.expression;
      if (value && ts.isArrayLiteralExpression(value) && value.elements.every(ts.isStringLiteral))
        return value.elements.length;
      throw new Error('Expected literal entries in ' + name);
    }
  }
  throw new Error('Missing register ' + name);
}

function rows(text, prefix) {
  const items = new Map();
  for (const line of text.split('\n')) {
    if (!line.startsWith('| ' + prefix)) continue;
    const [id, ...fields] = line
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());
    if (items.has(id)) throw new Error('Duplicate estimate for ' + id);
    items.set(id, fields);
  }
  if (!items.size) throw new Error('Missing estimates for ' + prefix);
  return items;
}

function effort(items, ids, column, suffix) {
  let total = 0;
  for (const id of ids) {
    const raw = items.get(id)?.[column];
    if (!raw?.endsWith(suffix)) throw new Error('Missing effort for ' + id);
    const hours = Number(raw.slice(0, raw.length - suffix.length));
    if (!Number.isFinite(hours) || hours <= 0) throw new Error('Invalid effort for ' + id);
    total += hours;
  }
  return total;
}

export function backlog(
  read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8'),
) {
  const tasks = read('docs/TASKS.md');
  const decisions = section(tasks, '**Pending founder decisions', '## Track A');
  const bullets = decisions.match(/^- .+$/gmu) ?? [];
  if (!bullets.length) throw new Error('Missing founder decision list');
  const v2 = rows(read('docs/V2-FEATURES.md'), 'V2-');
  const v3 = rows(section(read('docs/V3-WORKPLAN.md'), '## 2. Items', '## 3. Rules'), 'V3-');
  const tracked = [...tasks.matchAll(/^- \[([ x~])\] \*\*(V2-[A-Z]\d+) .+$/gmu)];
  const built = tracked
    .filter(([line, status]) => status !== ' ' || line.includes('built, unticked'))
    .map(([, , id]) => id);
  if (!tracked.length || new Set(tracked.map(([, , id]) => id)).size !== tracked.length)
    throw new Error('Missing or duplicate V2 task');
  for (const [, , id] of tracked) {
    if (!v2.has(id)) throw new Error('Missing estimate for ' + id);
  }
  const done = [...v3].filter(([, fields]) => fields[1] === 'done').map(([id]) => id);
  return {
    fitDecisions: registerSize(read('server/src/core/fit/fit-report.ts'), 'FIT_DECISIONS'),
    pendingCopyKeys: registerSize(
      read('web/src/core/i18n/catalog-governance.ts'),
      'PENDING_FOUNDER_REVIEW',
    ),
    founderSection: {
      topLevelEntries: bullets.length,
      unstruck: bullets.filter((line) => !line.startsWith('- ~~')).length,
    },
    // These are estimates for built features, outside the v1 hours denominator.
    v2: {
      catalog: v2.size,
      tracked: tracked.length,
      built: built.length,
      offReleaseHours: effort(v2, built, 3, ' h'),
    },
    v3: { planned: v3.size, built: done.length, offReleaseHours: effort(v3, done, 6, '') },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(backlog(), null, 2));
}
