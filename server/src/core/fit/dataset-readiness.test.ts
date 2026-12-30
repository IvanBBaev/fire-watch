import { describe, expect, it } from 'vitest';

import { datasetStatus, readiness } from './dataset-readiness.js';

const doc = (ds1: string, ds3: string | null, ds4 = '') => `# Datasets

### DS-1 — FIRMS archive

| Field | Value |
| ----- | ----- |
| Product | VIIRS_SNPP_SP |
${ds1}

### DS-3 — EFFIS labels

| Field | Value |
| ----- | ----- |
${ds3 ?? '| Product | EFFIS BA |'}

## Next section

| Last \`--check\` (offline) | 2026-01-01 |

### DS-4 — GEO
${ds4}
`;

const CHECKED = '| Last `--check` (`backfill-cli.js --check`, offline) | 2026-10-01, sha 1234 |';
const DASH = '| Last `--check` (`backfill-cli.js --check`, offline) | — |';

describe('dataset readiness (23 E1)', () => {
  it('is ready only when DS-1 and DS-3 both carry a dated check row', () => {
    const r = readiness(doc(CHECKED, CHECKED));
    expect(r.ready).toBe(true);
    expect(r.geoReady).toBe(false);
    expect(r.datasets.map((d) => [d.id, d.checkedOn, d.problem])).toEqual([
      ['DS-1', '2026-10-01', null],
      ['DS-3', '2026-10-01', null],
      ['DS-4', null, 'no_check_row'],
    ]);
  });

  it('says whether the row is missing or only undated', () => {
    const r = readiness(doc(DASH, null));
    expect(r.ready).toBe(false);
    expect(r.datasets[0]).toMatchObject({
      id: 'DS-1',
      title: 'FIRMS archive',
      problem: 'no_check_date',
    });
    // DS-3's section ends at the `##` heading: the dated row below it is not DS-3's.
    expect(r.datasets[1]).toMatchObject({ id: 'DS-3', problem: 'no_check_row' });
  });

  it('reports a missing entry', () => {
    expect(datasetStatus('# nothing here', 'DS-1')).toEqual({
      id: 'DS-1',
      title: null,
      checkedOn: null,
      problem: 'no_entry',
    });
  });

  it('gates the GEO sweep on DS-4 alone', () => {
    const r = readiness(doc(DASH, null, `\n| Field | Value |\n| - | - |\n${CHECKED}`));
    expect(r.ready).toBe(false);
    expect(r.geoReady).toBe(true);
  });
});

describe('calendar dates in offline verification rows', () => {
  it.each(['2026-02-29', '2024-02-30', '2026-04-31', '2026-13-01', '2026-10-00'])(
    'keeps %s from clearing either input requirement',
    (date) => {
      const bad = CHECKED.replace('2026-10-01', date);
      const status = readiness(doc(bad, CHECKED, bad));
      expect(status.ready).toBe(false);
      expect(status.geoReady).toBe(false);
      expect(status.datasets[0]).toMatchObject({ problem: 'no_check_date', checkedOn: null });
      expect(readiness(doc(CHECKED, bad)).ready).toBe(false);
    },
  );

  it('accepts a leap day followed by the offline verification note', () => {
    const row = CHECKED.replace('2026-10-01', '2024-02-29');
    const status = readiness(doc(row, CHECKED, row));
    expect(status.ready).toBe(true);
    expect(status.geoReady).toBe(true);
    expect(status.datasets[0]?.checkedOn).toBe('2024-02-29');
  });
});

describe('dataset section boundaries', () => {
  it('ignores archived registers and individual check rows in comment blocks', () => {
    const retired = ['  <!-- retired', doc(CHECKED, CHECKED, CHECKED), '~~~', '    -->'].join('\n');
    const current = doc('<!--\n' + CHECKED + '\n-->', CHECKED);
    const report = readiness(retired + '\n' + current);
    expect(report.ready).toBe(false);
    expect(report.geoReady).toBe(false);
    expect(report.datasets[0]?.problem).toBe('no_check_row');
    expect(report.datasets[1]?.checkedOn).toBe('2026-10-01');
    expect(readiness(doc('<!--\n' + CHECKED, CHECKED)).ready).toBe(false);
  });

  it('keeps consecutive archived blocks and comments after text out of the register', () => {
    const openings = [
      'Notes <!-- archived',
      '<!-- note --> <!-- archived',
      '<!-- old\n--> <!-- archived',
    ];
    for (const opening of openings) {
      const archived = [opening, CHECKED, '-->'].join('\n');
      const report = readiness(doc(archived, CHECKED, archived));
      expect(report.ready).toBe(false);
      expect(report.geoReady).toBe(false);
      expect(report.datasets[1]?.checkedOn).toBe('2026-10-01');
    }
    expect(readiness(doc(CHECKED + ' <!-- note -->', CHECKED)).ready).toBe(true);
  });

  it('distinguishes literal comment markers in code spans from archived evidence', () => {
    for (const note of ['Use `<!--` here.', 'A ``literal ` and <!--`` example.']) {
      const current = [note, CHECKED].join('\n');
      const visible = readiness(doc(current, CHECKED, current));
      expect(visible).toMatchObject({ ready: true, geoReady: true });
      const archived = [note + ' <!-- retired', CHECKED, '-->'].join('\n');
      const hidden = readiness(doc(archived, CHECKED, archived));
      expect(hidden).toMatchObject({ ready: false, geoReady: false });
    }
  });

  it('keeps unmatched backticks from hiding the start or end of an archive', () => {
    const archived = ['Unclosed `` <!-- archived', CHECKED, '`-->`'].join('\n');
    const report = readiness(doc(archived, CHECKED));
    expect(report.datasets[0]?.problem).toBe('no_check_row');
    expect(report.datasets[1]?.checkedOn).toBe('2026-10-01');
  });

  it('keeps examples inside fences separate from active comments', () => {
    const example = ['~~~', '<!--', '~~~', '<!-- nothing archived -->', CHECKED].join('\n');
    expect(readiness(doc(example, CHECKED)).ready).toBe(true);
  });

  it('does not borrow a date after a heading with leading spaces', () => {
    const input = doc('', CHECKED).replace('### DS-3', '   ### DS-3').replaceAll('\n', '\r\n');
    expect(datasetStatus(input, 'DS-1').problem).toBe('no_check_row');
    expect(datasetStatus(input, 'DS-3').checkedOn).toBe('2026-10-01');
    expect(readiness(input).ready).toBe(false);
  });

  it.each(['```', '~~~'])('keeps fenced %s examples out of the evidence', (marker) => {
    const example = [marker + 'markdown', doc(CHECKED, CHECKED, CHECKED), marker].join('\n');
    expect(datasetStatus(example, 'DS-1').problem).toBe('no_entry');
    const actual = readiness(example + '\n' + doc(DASH, CHECKED));
    expect(actual.ready).toBe(false);
    expect(actual.geoReady).toBe(false);
    expect(actual.datasets[1]?.checkedOn).toBe('2026-10-01');
  });

  it('ignores indented code, short closing markers and an unfinished example', () => {
    const sample = ['    ' + CHECKED, '````', '```', '~~~', CHECKED, '````'].join('\n');
    expect(datasetStatus(doc(sample, CHECKED), 'DS-1').problem).toBe('no_check_row');
    expect(readiness(doc(sample + '\n' + CHECKED, CHECKED)).ready).toBe(true);
    expect(readiness(doc('~~~\n' + CHECKED, CHECKED)).ready).toBe(false);
  });
});
