// Mutation testing: Stryker changes the source in small ways (flips a
// condition, drops a `userId` from a where clause, empties a string) and
// checks that the Vitest suite fails for each change. A surviving mutant is a
// behavior no test pins down. Run with `npm run test:mutation`; CI runs it
// weekly and on demand (it is too slow for every push).
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest.config.mts' },
  // The logic layers, where a missed mutant can be a data leak or a broken
  // guardrail. Pages and components are covered by the Playwright suite.
  mutate: [
    'src/lib/**/*.ts',
    'src/app/api/**/*.ts',
    '!src/lib/db.ts',
    '!src/lib/types.ts',
    '!src/lib/prompts.ts',
    '!src/app/api/auth/**',
  ],
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  // Locally, only re-test mutants in changed code; CI always runs them all.
  incremental: !process.env.CI,
  incrementalFile: 'reports/mutation/stryker-incremental.json',
  coverageAnalysis: 'perTest',
  concurrency: 4,
  timeoutMS: 60_000,
  // Fail the run when the mutation score drops below the agreed floor.
  thresholds: { high: 85, low: 70, break: 75 },
};

export default config;
