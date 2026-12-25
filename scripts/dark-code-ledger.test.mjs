import { describe, expect, it } from 'vitest';
import tools from './dark-code-ledger.cjs';

const { BEGIN, END, gatedModules, overdue, parseLedger, problems, renderGated } = tools;
const at = (name) => `server/src/${name}.ts`;
const entries = /^server\/src\/(?:app\/(?:api|worker)|.+-cli)\.ts$/;

const graph = (extra = {}) =>
  new Map(
    Object.entries({
      'app/api': ['app/auth', 'core/shared'],
      'app/worker': ['core/shared'],
      'app/auth': ['core/sign-in', 'core/shared', 'app/hooks'],
      'app/hooks': ['core/sign-in', 'core/hook'],
      'app/tool-cli': ['core/tool'],
      'core/shared': [],
      'core/sign-in': [],
      'core/hook': [],
      'core/tool': [],
      'core/dark': [],
      ...extra,
    }).map(([file, imports]) => [at(file), imports.map(at)]),
  );

const markdown = ({
  kill = '2027-06-01',
  darkKill = '2027-03-01',
  reviews = 'None yet.',
  generated = `${BEGIN}\n${END}`,
  dark = 'core/dark',
} = {}) =>
  `# Ledger

## Switches

| Switch | TASKS row | Kill date | Gate modules |
| --- | --- | --- | --- |
| \`AUTH\` | I1 | ${kill} | \`${at('app/auth')}\` |
| \`HOOKS\` | G2 | 2027-10-31 | \`${at('app/hooks')}\` |

## Modules behind a switch

${generated}

## Server reachability exceptions

| Module | Switch | TASKS row | Kill date | Reason |
| --- | --- | --- | --- | --- |
| \`${at(dark)}\` | none | H4 | ${darkKill} | Not wired. |

## Operator commands

| Command | TASKS row | Use |
| --- | --- | --- |
| \`${at('app/tool-cli')}\` | C1 | By hand |

## Reviews

${reviews}
`;

/** The ledger as `--write` leaves it. */
const current = (g = graph()) => {
  const generated = renderGated(gatedModules(g, parseLedger(markdown()).switches));
  return parseLedger(markdown({ generated }));
};

describe('dark code ledger', () => {
  it('names every switch that leads to a module, and the latest of their dates', () => {
    const rows = gatedModules(graph(), current().switches);
    expect([...rows.keys()]).toEqual(
      ['app/auth', 'app/hooks', 'core/hook', 'core/sign-in'].map(at),
    );
    expect(current().generated).toContain(
      `| \`${at('core/sign-in')}\` | \`AUTH\`, \`HOOKS\` | I1, G2 | 2027-10-31 |`,
    );
  });

  it('accepts a ledger that matches the graph', () => {
    expect(problems(graph(), entries, current())).toEqual([]);
  });

  it('reports new dark modules, commands and switch-gated modules', () => {
    expect(problems(graph({ 'core/lost': [] }), entries, current())).toEqual([
      `Unreachable server module: ${at('core/lost')}`,
    ]);
    expect(problems(graph({ 'app/new-cli': [] }), entries, current())).toEqual([
      `Unlisted command: ${at('app/new-cli')}`,
    ]);
    const grown = graph({ 'core/hook': ['core/extra'], 'core/extra': [] });
    expect(problems(grown, entries, current())).toEqual([
      expect.stringContaining('switch-gated table is out of date'),
    ]);
  });

  it('reports a row whose module was wired', () => {
    const wired = graph({ 'core/shared': ['core/dark'] });
    expect(problems(wired, entries, current())).toEqual([
      `Remove stale docs/DARK-CODE.md exception: ${at('core/dark')}`,
    ]);
  });

  it('refuses a row without a real kill date', () => {
    for (const kill of ['later', '2027-02-30', 'none (test support)', '']) {
      expect(() => parseLedger(markdown({ kill }))).toThrow();
    }
  });

  it('keeps "test support" to the modules named in the script', () => {
    const darkKill = 'none (test support)';
    expect(() => parseLedger(markdown({ darkKill }))).toThrow('is not a kill date');
    expect(() => parseLedger(markdown({ darkKill, dark: 'core/replay/double-run' }))).not.toThrow();
  });

  it('accepts a later date only with its own review, at most six months before it', () => {
    const moved = (on, until, name = at('core/dark')) =>
      markdown({
        darkKill: '2028-02-29',
        reviews: `- ${on}: \`${name}\` stays until ${until}. The host is late.`,
      });
    expect(() => parseLedger(moved('2027-08-31', '2028-02-29'))).not.toThrow();
    expect(() => parseLedger(markdown({ darkKill: '2028-02-29' }))).toThrow('no review');
    expect(() => parseLedger(moved('2027-08-28', '2028-02-29'))).toThrow('no review');
    expect(() => parseLedger(moved('2027-08-31', '2028-01-31'))).toThrow('no review');
    expect(() => parseLedger(moved('2027-08-31', '2028-02-29', 'AUTH'))).toThrow('no review');
  });

  it('lists a row from its kill date on', () => {
    expect(overdue(current(), '2027-02-28')).toEqual([]);
    expect(overdue(current(), '2027-03-01')).toEqual([
      { name: at('core/dark'), task: 'H4', kill: '2027-03-01' },
    ]);
  });
});
