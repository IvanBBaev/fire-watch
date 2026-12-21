import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Keep the warning independent of the blocking max-lines rule. ESLint
// resolves multiple configurations of the same rule to a single severity.
const sizeWarning = {
  meta: { type: 'suggestion', schema: [] },
  create(context) {
    return {
      Program(node) {
        const { lines } = context.sourceCode;
        const count = lines.length - (lines.at(-1) === '' ? 1 : 0);
        if (count > 500 && count <= 900) {
          context.report({
            node,
            message: `File has ${count} lines. Consider splitting it at 500.`,
          });
        }
      },
    };
  },
};

// Existing long suites may shrink but cannot grow beyond their current size.
const longSuites = {
  'server/src/core/identity/identity-cycle.test.ts': 1234,
  'web/src/core/feed/polling-feed.test.ts': 1211,
  'server/src/core/replay/fixture-format.test.ts': 1009,
  'web/e2e/a11y.e2e.ts': 941,
  'server/src/adapters/db/pg-clustering-store.test.ts': 923,
  'web/src/core/store/reconciler.property.test.ts': 917,
};

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-types/**',
      '**/coverage/**',
      '**/node_modules/**',
      'data/**',
      'tiles/**',
      'tiles-dem/**',
      // Local AI-harness files and agent worktrees: full repo copies, never this tree's source.
      '.claude/**',
      // Seeded and removed by the boundary test; never real source.
      '**/__boundary-fixture.*.ts',
    ],
  },
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    ignores: [
      'server/src/db/types.generated.ts',
      'web/src/core/i18n/{bg,en,messages,catalog-governance}.ts',
    ],
    plugins: { project: { rules: { 'size-warning': sizeWarning } } },
    rules: { 'project/size-warning': 'warn', 'max-lines': ['error', 900] },
  },
  ...Object.entries(longSuites).map(([file, max]) => ({
    files: [file],
    rules: { 'max-lines': ['error', max] },
  })),
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.node },
      parserOptions: {
        projectService: {
          // Tool configs sit outside every tsconfig on purpose — they are not shipped
          // code and must not widen the build graph — but they still get linted with
          // type information via the default project.
          allowDefaultProject: ['*.config.ts', 'web/vite.config.ts'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          // The clock is a port (ADR-002 D7). Reading the wall clock inside the domain
          // makes lifecycle logic untestable and replays non-reproducible; adapters
          // opt out of this rule explicitly below.
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='now'], NewExpression[callee.name='Date'][arguments.length=0]",
          message:
            'Read time through the Clock port instead of the wall clock (server/src/core/ports/clock.ts).',
        },
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message: 'Randomness breaks replay determinism — take a seeded generator as a parameter.',
        },
      ],
    },
  },
  {
    // Adapters are where the outside world is allowed in, and tests must be able to
    // construct instants directly. The e2e harness is a test process against a real
    // browser and a real clock: its deadlines and its `Date` headers are the wall clock.
    files: [
      '**/src/adapters/**/*.ts',
      '**/*.test.ts',
      '**/*.test.tsx',
      'packages/contracts/src/**/*.ts',
      'web/e2e/**/*.ts',
      // Pages Functions (TASKS V2-D4) are the edge adapter: they own the wall clock.
      'web/functions/**/*.ts',
    ],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['**/*.js', '**/*.cjs', '**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
