// Environment for the server under test. Every value is local and synthetic:
// the app talks to the Docker database and the fake Anthropic server, never to
// Neon, Google or the real Claude API. Next.js does not overwrite variables
// that are already set, so these win over .env and .env.local.

export const E2E_PORT = 3100;
export const MOCK_ANTHROPIC_PORT = 4010;
export const BASE_URL = `http://localhost:${E2E_PORT}`;

export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  'postgresql://tailo:tailo@localhost:54329/tailo_e2e';

export const serverEnv: Record<string, string> = {
  DATABASE_URL: E2E_DATABASE_URL,
  ANTHROPIC_API_KEY: 'e2e-fake-key',
  ANTHROPIC_BASE_URL: `http://127.0.0.1:${MOCK_ANTHROPIC_PORT}/v1`,
  AUTH_SECRET: 'e2e-only-secret-not-used-anywhere-else',
  AUTH_GOOGLE_ID: 'e2e-google-id',
  AUTH_GOOGLE_SECRET: 'e2e-google-secret',
  AUTH_TRUST_HOST: 'true',
  AUTH_URL: BASE_URL,
};

// Refuses to run against anything but a local database. Global setup wipes
// every table, so a wrong DATABASE_URL here would destroy real user data.
export function assertLocalDatabase(url: string): void {
  const host = new URL(url).hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(
      `E2E refused to run: database host "${host}" is not local. ` +
        'The e2e suite resets the database and must never touch Neon.',
    );
  }
}
