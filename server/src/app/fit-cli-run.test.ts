import { mkdirSync } from 'node:fs';
import { link, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { detectionUid } from '@fire-watch/contracts/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  FIT_OUTPUT_LOCK,
  withFitLedgerLock,
  withFitOutputLock,
} from '../adapters/fit/fit-input-dir.js';
import { CANDIDATE_FILE } from '../core/fit/fit-report.js';
import { EMPTY_LEDGER } from '../core/fit/test-season.js';
import { ConfigError } from './config.js';
import {
  LEDGER_FILE,
  loadFitInputs,
  parseFitArgs,
  REPORT_JSON,
  REPORT_MD,
  runFitCli,
} from './fit-cli-run.js';
import { createProcessLog } from './logging.js';

const VIIRS_HEADER =
  'country_id,latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,' +
  'instrument,confidence,version,bright_ti5,frp,daynight';

const SEASONS = [2020, 2021, 2022, 2023, 2024, 2025];

/** Fire A (30 ha) near 23.00° E and fire B (100 ha) near 23.13° E, ≈10.6 km apart. */
const FIRES = [
  { id: 'a', lon: 23.0, areaHa: 30 },
  { id: 'b', lon: 23.13, areaHa: 100 },
];

function viirsRow(year: number, lat: number, lon: number, hhmm: string): string {
  return [
    'BGR',
    lat.toFixed(6),
    lon.toFixed(6),
    '330.5',
    '0.39',
    '0.36',
    `${String(year)}-07-10`,
    hhmm,
    'N',
    'VIIRS',
    'n',
    '2',
    '295.1',
    '12.5',
    'D',
  ].join(',');
}

function perimeter(year: number, fire: (typeof FIRES)[number]) {
  const d = 0.01;
  return {
    type: 'Feature',
    properties: {
      id: fire.id,
      FIREDATE: `${String(year)}-07-10 00:00:00`,
      FINALDATE: `${String(year)}-07-11`,
      AREA_HA: fire.areaHa,
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [fire.lon - d, 42.7 - d],
          [fire.lon + d, 42.7 - d],
          [fire.lon + d, 42.7 + d],
          [fire.lon - d, 42.7 + d],
          [fire.lon - d, 42.7 - d],
        ],
      ],
    },
  };
}

async function writeInput(root: string): Promise<void> {
  for (const year of SEASONS) {
    const rows = FIRES.flatMap((f) => [
      viirsRow(year, 42.7, f.lon, '1200'),
      viirsRow(year, 42.7005, f.lon + 0.0005, '1205'),
      viirsRow(year, 42.6995, f.lon + 0.001, '1210'),
    ]);
    const dir = join(root, 'firms', 'VIIRS_SNPP_SP', String(year));
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'chunk.csv'), `${[VIIRS_HEADER, ...rows].join('\n')}\n`);
    await mkdir(join(root, 'effis'), { recursive: true });
    await writeFile(
      join(root, 'effis', `modis.ba.poly.${String(year)}.geojson`),
      JSON.stringify({
        type: 'FeatureCollection',
        features: FIRES.map((f) => perimeter(year, f)),
      }),
    );
  }
  // A product the backfill plan never wrote is counted and ignored.
  await mkdir(join(root, 'firms', 'NOT_A_PRODUCT', '2021'), { recursive: true });
  await writeFile(join(root, 'firms', 'NOT_A_PRODUCT', '2021', 'x.csv'), `${VIIRS_HEADER}\n`);
  await mkdir(join(root, 'geo'), { recursive: true });
  await writeFile(
    join(root, 'geo', 'detections.json'),
    JSON.stringify(
      FIRES.map((f) => ({
        source: 'lsasaf:seviri:frp-pixel',
        acqTsIso: '2025-07-10T13:00:00Z',
        lat: 42.7,
        lon: f.lon + 0.002,
      })),
    ),
  );
}

function harness(cwd: string) {
  const out: string[] = [];
  const err: string[] = [];
  const log = createProcessLog({
    env: {},
    writeOut: (text) => out.push(text),
    writeErr: (text) => err.push(text),
  });
  return {
    out,
    err,
    deps: { log, nowIso: () => '2026-10-11T00:00:00.000Z', detectionUid, cwd },
  };
}

function summary(out: readonly string[]): Record<string, unknown> {
  const line = out.find((l) => l.includes('clustering_fit'));
  if (line === undefined) throw new Error('no summary line');
  return (JSON.parse(line) as { clustering_fit: Record<string, unknown> }).clustering_fit;
}

let root: string;
let input: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'fire-watch-fit-'));
  input = join(root, 'input');
  await writeInput(input);
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

it('includes malformed EFFIS feature slots in the offline intake report', async () => {
  const source = join(root, 'malformed-features');
  await mkdir(join(source, 'effis'), { recursive: true });
  await writeFile(
    join(source, 'effis', 'modis.ba.poly.2024.geojson'),
    JSON.stringify({ type: 'FeatureCollection', features: [null, [], {}, false] }),
  );

  const { intake } = await loadFitInputs(source, detectionUid);

  expect(intake).toMatchObject({ ds3_files: 1, ds3_perimeters: 0, ds3_rejected_no_id: 4 });
});

describe('fit CLI arguments', () => {
  it('resolves paths and puts a synthetic ledger next to the outputs', () => {
    const args = parseFitArgs(['--input=in', '--out=/abs/out', '--synthetic'], '/work');
    expect(args).toMatchObject({
      inputDir: '/work/in',
      outDir: '/abs/out',
      synthetic: true,
      touchTestSeason: false,
      ledgerPath: `/abs/out/${LEDGER_FILE}`,
    });
    expect(parseFitArgs(['--input=in', '--out=o'], '/w').ledgerPath).toBe(`/w/in/${LEDGER_FILE}`);
    expect(parseFitArgs(['--input=in', '--out=o', '--ledger=l.json'], '/w').ledgerPath).toBe(
      '/w/l.json',
    );
  });

  it('keeps the ledger separate from every report and its temporary file', () => {
    const argv = ['--input=in', '--out=out', '--synthetic'];
    for (const output of [REPORT_JSON, REPORT_MD, CANDIDATE_FILE]) {
      for (const path of [`out/${output}`, `/w/out/tmp/../${output}.partial`]) {
        expect(() => parseFitArgs([...argv, `--ledger=${path}`], '/w')).toThrow(
          /ledger conflicts with output/,
        );
      }
    }
    for (const path of [
      `out/${REPORT_JSON.toUpperCase()}`,
      `out/${REPORT_MD}/state.json`,
      `out/${FIT_OUTPUT_LOCK}/state.json`,
      'out/.fit',
      'out',
    ]) {
      expect(() => parseFitArgs([...argv, `--ledger=${path}`], '/w')).toThrow(ConfigError);
    }
    const elsewhere = parseFitArgs([...argv, `--ledger=outside/${REPORT_JSON}`], '/w');
    expect(elsewhere.ledgerPath).toBe(`/w/outside/${REPORT_JSON}`);
  });

  it('rejects unknown, empty and missing arguments', () => {
    expect(() => parseFitArgs(['--input=a', '--out=b', '--fast'], '/')).toThrow(ConfigError);
    expect(() => parseFitArgs(['--input=', '--out=b'], '/')).toThrow(ConfigError);
    expect(() => parseFitArgs(['--out=b'], '/')).toThrow(ConfigError);
    expect(() => parseFitArgs(['--input=a'], '/')).toThrow(ConfigError);
  });
});

describe('fit CLI — refusals (23 E1)', () => {
  it('recognises linked output parents above missing directories', async () => {
    const target = join(root, 'physical-output');
    const alias = join(root, 'output-alias');
    await mkdir(target);
    await symlink(target, alias, 'dir');
    await writeFile(join(target, REPORT_JSON), 'previous report');
    for (const child of ['', 'new/nested']) {
      const { deps, err } = harness(root);
      const argv = [
        `--input=${input}`,
        `--out=${join(alias, child)}`,
        `--ledger=${join(target, child, REPORT_JSON)}`,
        '--synthetic',
        '--touch-test-season',
      ];
      await expect(runFitCli(argv, deps)).rejects.toThrow(/ledger conflicts with output/);
      expect(err.some((line) => line.includes('fit_progress'))).toBe(false);
    }
    expect(await readFile(join(target, REPORT_JSON), 'utf8')).toBe('previous report');
    await expect(stat(join(target, 'new'))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses linked ledger files, including dangling links, before evaluating', async () => {
    const directory = join(root, 'linked-ledger');
    const target = join(root, 'real-ledger.json');
    await mkdir(directory);
    await symlink(target, join(directory, LEDGER_FILE));
    for (const exists of [false, true]) {
      if (exists) await writeFile(target, 'previous ledger');
      const { deps, err } = harness(root);
      const argv = [`--input=${input}`, `--out=${directory}`, '--synthetic', '--touch-test-season'];
      await expect(runFitCli(argv, deps)).rejects.toThrow(/ledger.*symbolic link/);
      expect(err.some((line) => line.includes('fit_progress'))).toBe(false);
    }
    expect(await readFile(target, 'utf8')).toBe('previous ledger');
    await expect(stat(join(directory, REPORT_JSON))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('does not split a shared test season into two ledgers on rename', async () => {
    const directory = join(root, 'shared-ledger');
    const ledger = join(directory, LEDGER_FILE);
    const alias = join(root, 'alias.json');
    const original = JSON.stringify(EMPTY_LEDGER);
    await mkdir(directory);
    await writeFile(ledger, original);
    await link(ledger, alias);
    const { deps, err } = harness(root);
    const argv = [`--input=${input}`, `--out=${directory}`, '--synthetic', '--touch-test-season'];
    await expect(runFitCli(argv, deps)).rejects.toThrow(/ledger.*single link/);
    expect(err.some((line) => line.includes('fit_progress'))).toBe(false);
    expect(await readFile(alias, 'utf8')).toBe(original);
    expect(await readFile(ledger, 'utf8')).toBe(original);
    expect((await stat(ledger)).nlink).toBe(2);
  });

  it('rejects a ledger directory before attempting to read it', async () => {
    const directory = join(root, 'directory-ledger');
    await mkdir(join(directory, LEDGER_FILE), { recursive: true });
    const { deps } = harness(root);
    const argv = [`--input=${input}`, `--out=${directory}`, '--synthetic'];
    await expect(runFitCli(argv, deps)).rejects.toThrow(/ledger.*regular file/);
    await expect(stat(join(directory, FIT_OUTPUT_LOCK))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses an adjacent check row before opening the input directory', async () => {
    const { deps, out } = harness(root);
    await writeFile(
      join(root, 'adjacent.md'),
      ['### DS-1 — Detections', '   ### DS-3 — Labels', '| Last `--check` | 2024-02-29 |'].join(
        '\r\n',
      ),
    );
    const run = runFitCli(['--input=unread', '--out=refused', '--datasets=adjacent.md'], deps);
    await expect(run).rejects.toThrow(ConfigError);
    await expect(run).rejects.toThrow(/DS-1: no_check_row/);
    expect(out).toEqual([]);
  });

  it('identifies an older candidate when a new synthetic fit selects nothing', async () => {
    const source = join(root, 'empty-fixture');
    const directory = join(root, 'previous-output');
    const candidate = join(directory, CANDIDATE_FILE);
    await mkdir(source);
    await mkdir(directory, { recursive: true });
    await writeFile(candidate, 'previous contents');
    const { deps, out, err } = harness(root);
    const argv = [`--input=${source}`, `--out=${directory}`, '--synthetic'];
    expect(await runFitCli(argv, deps)).toBe(0);
    expect(summary(out)['candidate']).toBeNull();
    expect(err.filter((line) => line.includes('previous_candidate'))).toHaveLength(1);
    expect(err.join('')).not.toContain('previous contents');
    await expect(readFile(candidate, 'utf8')).resolves.toBe('previous contents');
    const report = JSON.parse(await readFile(join(directory, REPORT_JSON), 'utf8')) as {
      candidate: { written: boolean };
    };
    expect(report.candidate.written).toBe(false);
    await expect(readFile(join(directory, REPORT_MD), 'utf8')).resolves.toContain(
      'Ignore any candidate file left by a previous run',
    );
  });

  it('refuses an absent input root or a file before creating any synthetic output', async () => {
    const file = join(root, 'not-an-input-directory');
    await writeFile(file, 'fixture');
    for (const source of [join(root, 'absent-source'), file, join(file, 'child')]) {
      const { deps, out } = harness(root);
      const output = join(root, 'invalid-source-output');
      const run = runFitCli([`--input=${source}`, `--out=${output}`, '--synthetic'], deps);
      await expect(run).rejects.toBeInstanceOf(ConfigError);
      await expect(run).rejects.toThrow('--input must name an existing directory');
      await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
      expect(out).toEqual([]);
    }
  });

  it('refuses a real run while DS-1 and DS-3 have no dated --check row', async () => {
    const { deps, out } = harness(root);
    await writeFile(
      join(root, 'register.md'),
      '### DS-1 — Detections\n| Last `--check` | — |\n### DS-3 — Labels\n',
    );
    const run = runFitCli(
      [`--input=${input}`, `--out=${join(root, 'refused')}`, '--datasets=register.md'],
      deps,
    );
    await expect(run).rejects.toThrow(ConfigError);
    await expect(run).rejects.toThrow(/DS-1: no_check_date, DS-3: no_check_row/);
    expect(out).toEqual([]);
  });
});

describe('fit CLI — end-to-end synthetic fit', () => {
  it('keeps the previous files and the new touch if a report cannot be staged', async () => {
    const directory = join(root, 'blocked-markdown');
    const blocked = join(directory, `${REPORT_MD}.partial`);
    await mkdir(blocked, { recursive: true });
    const files = [REPORT_JSON, REPORT_MD, CANDIDATE_FILE];
    for (const file of files) await writeFile(join(directory, file), 'previous contents');
    const argv = [`--input=${input}`, `--out=${directory}`, '--synthetic', '--touch-test-season'];
    const { deps, out } = harness(root);
    await expect(runFitCli(argv, deps)).rejects.toMatchObject({ path: blocked });
    for (const file of files) {
      await expect(readFile(join(directory, file), 'utf8')).resolves.toBe('previous contents');
    }
    expect((await stat(blocked)).isDirectory()).toBe(true);
    await expect(stat(join(directory, `${CANDIDATE_FILE}.partial`))).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect(out).toEqual([]);
    await expect(runFitCli(argv, deps)).rejects.toThrow(/test season again/);
  });

  it('never follows a candidate staging link into the ledger', async () => {
    const directory = join(root, 'staging-link');
    await mkdir(directory);
    const ledger = join(directory, LEDGER_FILE);
    const partial = join(directory, `${CANDIDATE_FILE}.partial`);
    await symlink(ledger, partial);
    const { deps } = harness(root);
    const run = runFitCli([`--input=${input}`, `--out=${directory}`, '--synthetic'], deps);
    await expect(run).rejects.toMatchObject({ path: partial });
    await expect(stat(ledger)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('keeps the previous reports when writing the selected candidate fails', async () => {
    const directory = join(root, 'blocked-candidate');
    const candidate = join(directory, CANDIDATE_FILE);
    const blocked = `${candidate}.partial`;
    await mkdir(blocked, { recursive: true });
    const files = [REPORT_JSON, REPORT_MD, CANDIDATE_FILE];
    for (const file of files) await writeFile(join(directory, file), 'previous contents');
    const { deps, out } = harness(root);
    const run = runFitCli([`--input=${input}`, `--out=${directory}`, '--synthetic'], deps);
    await expect(run).rejects.toMatchObject({ path: blocked });
    for (const file of files) {
      await expect(readFile(join(directory, file), 'utf8')).resolves.toBe('previous contents');
    }
    await expect(stat(join(directory, FIT_OUTPUT_LOCK))).rejects.toMatchObject({ code: 'ENOENT' });
    expect(out).toEqual([]);
  });

  it('sweeps the grid, picks the plateau centre and writes the report and candidate', async () => {
    const outDir = join(root, 'out');
    const { deps, out, err } = harness(root);
    expect(await runFitCli([`--input=${input}`, `--out=${outDir}`, '--synthetic'], deps)).toBe(0);

    expect(summary(out)).toEqual({
      mode: 'synthetic',
      cells: 105,
      // All cells pass and are stable. The 7 × 5 × 3 box centres on [3, 2, 1].
      selected: 'modis_footprint/v1.125/t48/w72',
      fit_pass: true,
      calibrate_pass: true,
      test_touched: false,
      eps_geo: true,
      candidate: CANDIDATE_FILE,
      out: outDir,
    });
    expect(err.some((l) => l.includes('starting'))).toBe(true);

    const report = JSON.parse(await readFile(join(outDir, REPORT_JSON), 'utf8')) as Record<
      string,
      unknown
    >;
    expect(report).toMatchObject({
      mode: 'synthetic',
      configs: { grid: { version: 'clustering_fit_grid_v2' } },
      result: {
        selected: { cell: { index: [3, 2, 1] }, params: { activeWindowHours: 72, tLinkHours: 48 } },
      },
      intake: {
        ds1_files: 6,
        ds1_files_unknown_product: 1,
        ds1_rows: 36,
        ds3_files: 6,
        ds3_perimeters: 12,
        ds4_rows: 2,
      },
    });
    const markdown = await readFile(join(outDir, REPORT_MD), 'utf8');
    expect(markdown).toContain('modis_footprint/v1.125/t48/w72');
    expect(markdown).toContain('synthetic');
    expect(markdown).toContain('| 10_50_ha | pooled | 4 |');
    expect(markdown).toContain('Bottom gate: 30_100_ha');
    expect(report).toMatchObject({ result: { power: { bottomStratumId: '30_100_ha' } } });
    const powerIndex = err.findIndex((line) => line.includes('pre_fit_power'));
    expect(powerIndex).toBeGreaterThanOrEqual(0);
    expect(err[powerIndex]).toContain('halfWidth');
    expect(powerIndex).toBeLessThan(err.findIndex((line) => line.includes('"grid"')));

    const candidate = JSON.parse(await readFile(join(outDir, CANDIDATE_FILE), 'utf8')) as Record<
      string,
      unknown
    >;
    expect(candidate).toMatchObject({ active: false, version: 'clustering_params_v2' });
    // The test season was not requested, so no ledger was written.
    await expect(readFile(join(outDir, LEDGER_FILE), 'utf8')).rejects.toThrow();
  });

  it('reserves the reports before evaluating even if the fits use different ledgers', async () => {
    const outDir = join(root, 'shared-reports');
    const ledger = join(root, 'other-ledger.json');
    const argv = [`--input=${input}`, `--out=${outDir}`, `--ledger=${ledger}`, '--synthetic'];
    await withFitOutputLock(outDir, async () => {
      await writeFile(join(outDir, REPORT_JSON), 'earlier report');
      for (const flags of [[], ['--touch-test-season']]) {
        await expect(runFitCli([...argv, ...flags], harness(root).deps)).rejects.toThrow(
          /output directory is locked/,
        );
        expect(await readFile(join(outDir, REPORT_JSON), 'utf8')).toBe('earlier report');
        await expect(stat(ledger)).rejects.toMatchObject({ code: 'ENOENT' });
        await expect(stat(`${ledger}.lock`)).rejects.toMatchObject({ code: 'ENOENT' });
      }
      expect((await stat(join(outDir, FIT_OUTPUT_LOCK))).isDirectory()).toBe(true);
    });
    await expect(stat(join(outDir, FIT_OUTPUT_LOCK))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses a second writer without unlocking the running fit or writing reports', async () => {
    const outDir = join(root, 'locked-fit');
    const ledger = join(root, 'shared', LEDGER_FILE);
    const argv = [
      `--input=${input}`,
      `--out=${outDir}`,
      `--ledger=${ledger}`,
      '--synthetic',
      '--touch-test-season',
    ];
    await withFitLedgerLock(ledger, async () => {
      await expect(runFitCli(argv, harness(root).deps)).rejects.toThrow(/ledger is locked/);
      expect((await stat(`${ledger}.lock`)).isDirectory()).toBe(true);
      await expect(stat(ledger)).rejects.toMatchObject({ code: 'ENOENT' });
      await expect(stat(join(outDir, REPORT_JSON))).rejects.toMatchObject({ code: 'ENOENT' });
    });
    await expect(stat(`${ledger}.lock`)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses an existing null ledger and preserves the file and any previous report', async () => {
    const outDir = join(root, 'null-ledger');
    await mkdir(outDir);
    const ledger = join(outDir, LEDGER_FILE);
    const report = join(outDir, REPORT_JSON);
    await writeFile(ledger, 'null\n');
    await writeFile(report, '{}\n');
    const { deps } = harness(root);
    const argv = [`--input=${input}`, `--out=${outDir}`, '--synthetic', '--touch-test-season'];
    await expect(runFitCli(argv, deps)).rejects.toThrow(/test-season ledger/);
    await expect(stat(`${ledger}.lock`)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readFile(ledger, 'utf8')).toBe('null\n');
    expect(await readFile(report, 'utf8')).toBe('{}\n');
    await expect(readFile(join(outDir, CANDIDATE_FILE))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('preserves an earlier ledger draft and refuses before evaluating', async () => {
    const directory = join(root, 'pending-ledger');
    await mkdir(directory);
    const ledger = join(directory, LEDGER_FILE);
    const draft = `${ledger}.partial`;
    await writeFile(draft, 'previous draft');
    const argv = [`--input=${input}`, `--out=${directory}`, '--synthetic', '--touch-test-season'];
    const { deps, err } = harness(root);
    await expect(runFitCli(argv, deps)).rejects.toThrow(/ledger staging path is occupied/);
    expect(err.some((line) => line.includes('fit_progress'))).toBe(false);
    expect(await readFile(draft, 'utf8')).toBe('previous draft');
    for (const path of [ledger, `${ledger}.lock`, join(directory, FIT_OUTPUT_LOCK)]) {
      await expect(stat(path)).rejects.toMatchObject({ code: 'ENOENT' });
    }
  });

  it('does not follow a dangling ledger staging link or invoke the evaluator', async () => {
    const ledger = join(root, 'linked-draft.json');
    const target = join(root, 'missing-draft');
    await symlink(target, `${ledger}.partial`);
    let started = false;
    await expect(
      withFitLedgerLock(ledger, () => {
        started = true;
        return Promise.resolve();
      }),
    ).rejects.toThrow(/ledger staging path is occupied/);
    expect(started).toBe(false);
    await expect(stat(target)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(stat(`${ledger}.lock`)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('retains the ledger lock after an evaluation whose touch could not be recorded', async () => {
    const directory = join(root, 'unrecorded-touch');
    const ledger = join(directory, LEDGER_FILE);
    const argv = [`--input=${input}`, `--out=${directory}`, '--synthetic', '--touch-test-season'];
    const first = harness(root);
    // The report timestamp is requested after evaluation, just before writing.
    const nowIso = (): string => {
      mkdirSync(`${ledger}.partial`);
      return first.deps.nowIso();
    };
    const result = runFitCli(argv, { ...first.deps, nowIso });
    await expect(result).rejects.toThrow(/ledger lock retained/);
    expect(first.err.some((line) => line.includes('"stage":"test"'))).toBe(true);
    expect((await stat(`${ledger}.lock`)).isDirectory()).toBe(true);
    await expect(stat(join(directory, FIT_OUTPUT_LOCK))).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(stat(join(directory, REPORT_JSON))).rejects.toMatchObject({ code: 'ENOENT' });
    const retry = harness(root);
    await expect(runFitCli(argv, retry.deps)).rejects.toThrow(/ledger is locked/);
    expect(retry.err.some((line) => line.includes('fit_progress'))).toBe(false);
  });

  it('touches the test season once, records it, and refuses a second touch', async () => {
    const outDir = join(root, 'touched');
    const argv = [`--input=${input}`, `--out=${outDir}`, '--synthetic', '--touch-test-season'];
    const first = harness(root);
    expect(await runFitCli(argv, first.deps)).toBe(0);
    expect(summary(first.out)['test_touched']).toBe(true);
    const ledger = JSON.parse(await readFile(join(outDir, LEDGER_FILE), 'utf8')) as {
      touches: { selectedCellId: string; touchedAt: string }[];
    };
    expect(ledger.touches).toEqual([
      expect.objectContaining({
        selectedCellId: 'modis_footprint/v1.125/t48/w72',
        touchedAt: '2026-10-11T00:00:00.000Z',
      }),
    ]);

    const second = harness(root);
    await expect(runFitCli(argv, second.deps)).rejects.toThrow(/test season again/);
  });
});
