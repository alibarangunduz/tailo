// Signed-out visitors are sent to sign-in and the data API refuses them. These
// are the server-side checks AGENTS.md calls load-bearing, exercised through
// a real production server instead of mocked route handlers.
import { test, expect } from '@playwright/test';
import { BASE_URL } from './env';

test.describe('signed out', () => {
  for (const path of ['/tailor', '/history', '/settings']) {
    test(`${path} redirects to sign-in with a callback`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/signin\\?callbackUrl=${encodeURIComponent(path)}`));
      await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    });
  }

  for (const path of ['/api/master-cv', '/api/settings', '/api/history']) {
    test(`GET ${path} is 401`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(401);
    });
  }

  test('POST /api/tailor is 401', async ({ request }) => {
    const res = await request.post('/api/tailor', { data: {} });
    expect(res.status()).toBe(401);
  });

  test('a forged session cookie is rejected', async ({ page, context }) => {
    await context.addCookies([
      {
        name: 'authjs.session-token',
        value: 'not-a-real-session',
        url: BASE_URL,
      },
    ]);
    await page.goto('/tailor');
    await expect(page).toHaveURL(/\/signin/);
  });

  test('a failed sign-in request can be retried', async ({ page }) => {
    await page.goto('/signin');
    await page.route('**/api/auth/signin/google**', (route) => route.abort());
    const failed = page.waitForEvent('requestfailed');
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await failed;
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
  });
});
