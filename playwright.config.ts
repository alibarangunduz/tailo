import { defineConfig, devices } from '@playwright/test';
import { BASE_URL, E2E_PORT, MOCK_ANTHROPIC_PORT, serverEnv } from './e2e/env';

// End-to-end tests: a production build of the app, a throwaway PostgreSQL
// (compose.e2e.yml) and a fake Anthropic API. See "Testing" in AGENTS.md.
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npx tsx e2e/mock-anthropic.ts',
      url: `http://127.0.0.1:${MOCK_ANTHROPIC_PORT}/__health`,
      reuseExistingServer: !process.env.CI,
    },
    {
      // A production build, so the suite tests what Vercel would serve.
      // E2E_SKIP_BUILD=1 reuses an existing build (CI builds in its own step).
      command: process.env.E2E_SKIP_BUILD
        ? `npx next start -p ${E2E_PORT}`
        : `npx next build && npx next start -p ${E2E_PORT}`,
      url: BASE_URL,
      env: serverEnv,
      timeout: 240_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
