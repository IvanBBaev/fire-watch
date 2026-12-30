/**
 * "D7 does not start until its input has an entry" (review 23 E1) as a check the fit CLI
 * runs, not a sentence it hopes was read (TASKS D7).
 *
 * The input is the text of `docs/data/DATASETS.md`. An entry is a `### DS-n — …` section;
 * it is *checked* when its table has a row whose field begins with ``Last `--check` `` and
 * whose value begins with a `YYYY-MM-DD` date — the date its manifest was last verified
 * offline. A dash, a blank, or no such row at all is "not checked", and the reason says
 * which, so the operator knows whether to run `--check` or to write the row first.
 *
 * DS-1 (detections) and DS-3 (labels) gate the run. DS-4 (GEO, 2025) gates only the ε_geo
 * sweep. `--synthetic` skips the whole check and the report says it did.
 */

export type DatasetId = 'DS-1' | 'DS-3' | 'DS-4';

export interface DatasetStatus {
  readonly id: DatasetId;
  readonly title: string | null;
  /** `YYYY-MM-DD`, or `null` when not checked. */
  readonly checkedOn: string | null;
  /** Why it is not checked; `null` when it is. */
  readonly problem: 'no_entry' | 'no_check_row' | 'no_check_date' | null;
}

export const REQUIRED_DATASETS: readonly DatasetId[] = ['DS-1', 'DS-3'];

const HEADING_RE = /^###\s+(DS-\d+)\s*(?:[—–-]\s*(.*))?$/;
const DATE_RE = /^(\d{4}-\d{2}-\d{2})\b/;

/** Parsing alone can move a day such as 30 February into the following month. */
function checkDate(value: string): string | null {
  const date = DATE_RE.exec(value)?.[1];
  if (!date) return null;
  const midnight = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(midnight.getTime())) return null;
  return midnight.toISOString().slice(0, 10) === date ? date : null;
}

/** Only top-level register rows count. Examples may contain a complete sample register. */
function registerLines(markdown: string): string[] {
  const lines: string[] = [];
  let fence: string | undefined;
  let comment = false;
  for (const raw of markdown.split(/\r?\n/)) {
    if (!comment && /^(?: {4}| {0,3}\t)/.test(raw)) continue;
    const line = raw.trim();
    const marker = /^(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence !== undefined) {
      if (marker === line && marker.startsWith(fence)) fence = undefined;
      continue;
    }
    if (!comment && marker !== undefined) {
      fence = marker;
      continue;
    }
    if (!comment && !line.includes('<!--')) {
      lines.push(line);
      continue;
    }

    // Only matched backtick runs form a code span. An unmatched run must
    // not hide a real comment opener. Index possible closers in one pass.
    const lastRun = new Map<number, number>();
    for (const run of line.matchAll(/`+/g)) lastRun.set(run[0].length, run.index);
    let ticks = 0;
    let end = comment ? 0 : line.length;
    for (const match of line.matchAll(/`+|<!--|-->/g)) {
      const token = match[0];
      if (comment) {
        if (token === '-->') comment = false;
      } else if (token.startsWith('`')) {
        const width = token.length;
        if (ticks === width) ticks = 0;
        else if (!ticks && (lastRun.get(width) ?? -1) > match.index) ticks = width;
      } else if (!ticks && token === '<!--') {
        end = Math.min(end, match.index);
        comment = true;
      }
    }
    // Never join fragments across a comment to manufacture a register row.
    if (end > 0) lines.push(line.slice(0, end).trimEnd());
  }
  return lines;
}

export function datasetStatus(markdown: string, id: DatasetId): DatasetStatus {
  return statusFromLines(registerLines(markdown), id);
}

function statusFromLines(lines: readonly string[], id: DatasetId): DatasetStatus {
  let title: string | null = null;
  for (const line of lines) {
    if (title === null) {
      const match = HEADING_RE.exec(line);
      if (match?.[1] === id) title = (match[2] ?? '').trim();
      continue;
    }
    if (/^#{1,3}(?:\s|$)/.test(line)) break;
    const cells = line.split('|').map((c) => c.trim());
    // `| field | value |` → ['', field, value, '']
    if (cells.length < 4 || cells[0] !== '') continue;
    if (!(cells[1] as string).startsWith('Last `--check`')) continue;
    const date = checkDate(cells[2] as string);
    return date === null
      ? { id, title, checkedOn: null, problem: 'no_check_date' }
      : { id, title, checkedOn: date, problem: null };
  }
  return { id, title, checkedOn: null, problem: title === null ? 'no_entry' : 'no_check_row' };
}

export interface Readiness {
  readonly datasets: readonly DatasetStatus[];
  /** DS-1 and DS-3 both checked. */
  readonly ready: boolean;
  /** DS-4 checked: the ε_geo sweep may run on real data. */
  readonly geoReady: boolean;
}

export function readiness(markdown: string): Readiness {
  const lines = registerLines(markdown);
  const datasets = (['DS-1', 'DS-3', 'DS-4'] as const).map((id) => statusFromLines(lines, id));
  const checked = (id: DatasetId): boolean =>
    datasets.some((d) => d.id === id && d.checkedOn !== null);
  return {
    datasets,
    ready: REQUIRED_DATASETS.every(checked),
    geoReady: checked('DS-4'),
  };
}
