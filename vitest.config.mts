import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Unit, integration and offline eval tests. Everything runs in Node by default;
// component tests opt into jsdom with a `@vitest-environment jsdom` docblock.
// No test touches the network, the real database or the Anthropic API: those
// are mocked at the module boundary (see tests/helpers).
export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    // Playwright specs live in e2e/ and run against a real server instead.
    exclude: ['e2e/**', 'node_modules/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // Boundaries that tests mock (Prisma client, Auth.js config) and the
      // NextAuth handler re-export have no logic of their own to cover.
      exclude: ['src/lib/db.ts', 'src/auth.ts', 'src/app/api/auth/**'],
      reporter: ['text-summary', 'html', 'lcov'],
      // Gated on the logic layers, where a regression is a data leak or a
      // broken guardrail. Pages and most components are covered by the
      // Playwright suite (npm run test:e2e) instead.
      thresholds: {
        'src/lib/**': { lines: 90, statements: 90, functions: 90, branches: 70 },
        'src/app/api/**': { lines: 90, statements: 90, functions: 90, branches: 75 },
      },
    },
    // PDF rendering (fitCvPdf) does several real renders per test.
    testTimeout: 30_000,
    env: {
      // Satisfies the Anthropic provider's key check; every model is mocked.
      ANTHROPIC_API_KEY: 'test-key',
    },
  },
});
