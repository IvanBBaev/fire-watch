// R5-PROD-5. Rewrites the generated summary in docs/TASKS.md from the release ledger below it.
//   node scripts/release-progress.mjs            check that the summary matches its sources
//   node scripts/release-progress.mjs --write    refresh it, reading the last CI run on main
//   node scripts/release-progress.mjs --write --keep-ci    refresh it without calling GitHub
// The check is offline: it keeps the recorded CI line and never compares it with GitHub.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { backlog } from './release-backlog.mjs';

const TASKS = new URL('../docs/TASKS.md', import.meta.url);
const RUNS =
  'https://api.github.com/repos/IvanBBaev/fire-watch/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=1';
const BEGIN = '<!-- release-summary:begin -->';
const END = '<!-- release-summary:end -->';
const HEADER = '| ID | Item | Source | Status | Est h | Proven on host | Accepted |';
const STATUSES = ['done', 'open', 'blocked-external', 'blocked-owner'];
// Evidence is a date plus where it is recorded. A dash means that none is recorded.
const EVIDENCE = /^\d{4}-\d{2}-\d{2} \S.*$/u;

export function ledger(tasks) {
  const lines = tasks.split('\n');
  const start = lines.indexOf(HEADER);
  if (start < 0) throw new Error('Missing release ledger');
  const rows = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith('|')) break;
    const cells = line
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());
    const [id, , , rawStatus, rawHours, host, accepted] = cells;
    const status = rawStatus?.replaceAll('`', '');
    const hours = Number(rawHours);
    if (cells.length !== 7) throw new Error(`${id}: expected 7 cells, found ${cells.length}`);
    if (rows.some((row) => row.id === id)) throw new Error(`${id}: duplicate row`);
    if (!STATUSES.includes(status)) throw new Error(`${id}: unknown status ${status}`);
    if (!rawHours || !Number.isFinite(hours) || hours <= 0) throw new Error(`${id}: invalid hours`);
    for (const cell of [host, accepted]) {
      if (cell !== '—' && !EVIDENCE.test(cell))
        throw new Error(`${id}: evidence needs a date and a record, or a dash`);
    }
    rows.push({ id, status, hours, host: host !== '—', accepted: accepted !== '—' });
  }
  if (!rows.length) throw new Error('Empty release ledger');
  return rows;
}

/** Tick counts for release rows. V2 and V3 rows are off-release. */
export function ticks(tasks) {
  const marks = [...tasks.matchAll(/^- \[([ x~])\] \*\*(?!V[23]-)/gmu)].map(([, mark]) => mark);
  const count = (mark) => marks.filter((entry) => entry === mark).length;
  return { total: marks.length, done: count('x'), landed: count('~'), open: count(' ') };
}

export function summary(tasks, counts, ci) {
  const rows = ledger(tasks);
  const sum = (keep) => rows.filter(keep).reduce((total, row) => total + row.hours, 0);
  const total = sum(() => true);
  const share = (hours) =>
    `**${((100 * hours) / total).toFixed(1)} %** (${hours.toFixed(1)} of ${total.toFixed(1)} h)`;
  const left = (status) => `${sum((row) => row.status === status).toFixed(1)} h ${status}`;
  const { total: all, done, landed, open } = ticks(tasks);
  const { v2, v3, founderSection } = counts;
  return [
    '| Signal | Value |',
    '|---|---|',
    `| Built | ${share(sum((row) => row.status === 'done'))} |`,
    `| Proven on host | ${share(sum((row) => row.host))} |`,
    `| Founder-accepted | ${share(sum((row) => row.accepted))} |`,
    `| Not built | ${left('open')}, ${left('blocked-external')}, ${left('blocked-owner')} |`,
    `| Release tasks | ${all}: ${done} done, ${landed} landed but unproven, ${open} not landed |`,
    `| Off-release hours | V2 ${v2.offReleaseHours} h (${v2.built} built), V3 ${v3.offReleaseHours} h (${v3.built} built) |`,
    `| Backlog | ${founderSection.unstruck} unstruck founder entries, ${counts.pendingCopyKeys} pending copy keys, ${counts.fitDecisions} fit decisions |`,
    `| Main CI | ${ci} |`,
  ].join('\n');
}

export function replaceSummary(tasks, body) {
  const start = tasks.indexOf(BEGIN);
  const end = tasks.indexOf(END);
  if (start < 0 || end < start) throw new Error('Missing release summary markers');
  return `${tasks.slice(0, start + BEGIN.length)}\n\n${body}\n\n${tasks.slice(end)}`;
}

export function recordedCi(tasks) {
  const line = /^\| Main CI +\| (.+?) +\|$/mu.exec(tasks);
  if (!line) throw new Error('Missing Main CI line');
  return line[1];
}

export function ciLine(run) {
  if (!run) throw new Error('No completed CI run on main');
  return `[${run.id}](${run.html_url}) ${run.conclusion} at \`${run.head_sha.slice(0, 7)}\` (${run.updated_at.slice(0, 10)})`;
}

async function latestCi() {
  const response = await fetch(RUNS, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'release-progress' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return ciLine((await response.json()).workflow_runs[0]);
}

// Prettier pads table cells, so compare the content and not the spacing.
const compact = (text) => text.replaceAll(/ {2,}/gu, ' ').replaceAll(/-{3,}/gu, '---');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes('--write');
  const tasks = readFileSync(TASKS, 'utf8');
  const next = replaceSummary(
    tasks,
    summary(
      tasks,
      backlog(),
      write && !process.argv.includes('--keep-ci') ? await latestCi() : recordedCi(tasks),
    ),
  );
  if (write) writeFileSync(TASKS, next);
  else if (compact(next) !== compact(tasks)) {
    console.error('Release summary is stale. Run: node scripts/release-progress.mjs --write');
    process.exitCode = 1;
  }
}
