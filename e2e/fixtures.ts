// Playwright fixtures. Sign-in is done the way Auth.js itself does it with
// database sessions: a User row, a Session row, and the session token in the
// `authjs.session-token` cookie. No Google round trip and no test-only code in
// the app: the real auth() call validates the session against the database.
import { randomBytes, randomUUID } from 'node:crypto';
import { test as base, type BrowserContext } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { assertLocalDatabase, BASE_URL, E2E_DATABASE_URL, MOCK_ANTHROPIC_PORT } from './env';

assertLocalDatabase(E2E_DATABASE_URL);
export const db = new PrismaClient({ datasourceUrl: E2E_DATABASE_URL });

export interface TestUser {
  id: string;
  name: string;
  email: string;
}

// Creates a fresh user with a live session. Each test gets its own users, so
// specs can run in parallel without sharing state.
export async function createUser(label = 'user'): Promise<TestUser & { token: string }> {
  const suffix = randomUUID().slice(0, 8);
  const user = await db.user.create({
    data: { name: `E2E ${label} ${suffix}`, email: `e2e-${label}-${suffix}@example.com` },
  });
  const token = randomBytes(32).toString('hex');
  await db.session.create({
    data: {
      sessionToken: token,
      userId: user.id,
      expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  return { id: user.id, name: user.name!, email: user.email!, token };
}

export async function signIn(context: BrowserContext, token: string): Promise<void> {
  await context.addCookies([
    {
      name: 'authjs.session-token',
      value: token,
      url: BASE_URL,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
}

// The last request the app sent to the fake Anthropic API.
export async function lastModelRequest(): Promise<{ model: string; messages: unknown[] }> {
  const res = await fetch(`http://127.0.0.1:${MOCK_ANTHROPIC_PORT}/__last`);
  return res.json();
}

export const test = base.extend<{ user: TestUser }>({
  // A signed-in user for the default browser context.
  user: async ({ context }, use) => {
    const { token, ...user } = await createUser();
    await signIn(context, token);
    await use(user);
  },
});

export { expect } from '@playwright/test';
