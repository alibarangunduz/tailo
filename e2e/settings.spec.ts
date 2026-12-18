// The PDF contact header: seeded from the user's own account, editable, and
// persisted per user.
import { test, expect, db } from './fixtures';

test('seeds the header from the account and saves edits', async ({ page, user }) => {
  await page.goto('/settings');
  await expect(page.getByLabel('Name')).toHaveValue(user.name);
  await expect(page.getByLabel('Email')).toHaveValue(user.email);

  await page.getByLabel('Phone').fill('+49 30 0000000');
  await page.getByLabel(/LinkedIn/).fill('linkedin.com/in/e2e-example');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Phone')).toHaveValue('+49 30 0000000');
  await expect(page.getByLabel(/LinkedIn/)).toHaveValue('linkedin.com/in/e2e-example');

  const row = await db.settings.findUniqueOrThrow({ where: { userId: user.id } });
  expect(row.phone).toBe('+49 30 0000000');
});
