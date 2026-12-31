// Managing master CVs on /tailor: uploading a PDF, saving, and never losing or
// misreporting unsaved work.
import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect, db } from './fixtures';
import { JOB, MASTER_CV } from '../tests/fixtures/sample-cv';

const cvText = (page: Page) => page.getByPlaceholder('Paste your master CV here');
const cvName = (page: Page) => page.getByPlaceholder('CV name');
const fileInput = (page: Page) => page.locator('input[type=file]');
const picker = (page: Page) => page.locator('select');
const corruptPdf = {
  name: 'bad.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('not a pdf'),
};

async function fillJob(page: Page) {
  await page.getByPlaceholder('Company').fill(JOB.company);
  await page.getByPlaceholder('Job title').fill(JOB.jobTitle);
  await page.getByPlaceholder('Paste the full job description here').fill(JOB.jobDescription);
}

// Opens /tailor with two saved CVs; the most recent one ("Second") is loaded.
async function openWithTwoCVs(page: Page, userId: string) {
  const first = await db.masterCV.create({
    data: { userId, name: 'First', content: 'First CV text', updatedAt: new Date(2026, 0, 1) },
  });
  const second = await db.masterCV.create({
    data: { userId, name: 'Second', content: 'Second CV text' },
  });
  await page.goto('/tailor');
  await expect(cvText(page)).toHaveValue('Second CV text');
  return { first, second };
}

test('a corrupt PDF shows an error and the upload can be retried', async ({
  page,
  user: _signedIn,
}) => {
  await page.goto('/tailor');
  await fileInput(page).setInputFiles(corruptPdf);
  await expect(page.getByText('could not read this PDF')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload PDF' })).toBeEnabled();
});

test('a failed upload request shows an error and can be retried', async ({
  page,
  user: _signedIn,
}) => {
  await page.goto('/tailor');
  await page.route('**/api/master-cv/upload', (route) => route.abort());
  await fileInput(page).setInputFiles(corruptPdf);
  await expect(page.getByText('Upload failed.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload PDF' })).toBeEnabled();
});

test('projects are shown and copied, and the exported PDF uploads with its lines', async ({
  page,
  context,
  user: _signedIn,
}) => {
  test.slow(); // renders a PDF in the browser
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/tailor');
  await cvText(page).fill(MASTER_CV);
  await fillJob(page);
  await page.getByRole('button', { name: 'Save CV and tailor' }).click();

  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await expect(page.getByText('Open source double-entry ledger library.')).toBeVisible();
  await page.getByRole('button', { name: 'Copy text' }).click();
  await expect(page.getByRole('button', { name: 'Copied!' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(
    'PROJECTS\nLedgerlite (TypeScript): Open source double-entry ledger library.',
  );

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const buffer = await readFile(await (await downloadPromise).path());
  await fileInput(page).setInputFiles({ name: 'mine.pdf', mimeType: 'application/pdf', buffer });
  await expect(cvName(page)).toHaveValue('mine');
  await expect(cvText(page)).toHaveValue(/\nExperience\n/);
});

test('a rejected save shows the error, not "Saved!"', async ({ page, user }) => {
  const { second } = await openWithTwoCVs(page, user.id);
  await cvName(page).fill('');
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByText('CV name is required.')).toBeVisible();
  // "Saved!" reverts to "Update" after 2 seconds, so a longer wait would miss it.
  await expect(page.getByRole('button', { name: /^(Update|Saved!)$/ })).toHaveText('Update', {
    timeout: 1_000,
  });
  expect((await db.masterCV.findUniqueOrThrow({ where: { id: second.id } })).name).toBe('Second');

  await cvName(page).fill('Second, fixed');
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();
});

test('a new CV name is saved when tailoring', async ({ page, user }) => {
  const { second } = await openWithTwoCVs(page, user.id);
  await cvName(page).fill('Renamed');
  await fillJob(page);
  await page.getByRole('button', { name: 'Save CV and tailor' }).click();
  await expect(page.getByText('Match Score')).toBeVisible();
  const saved = await db.masterCV.findUniqueOrThrow({ where: { id: second.id } });
  expect(saved.name).toBe('Renamed');
  expect(saved.content).toBe('Second CV text');
});

test('asks before unsaved edits are discarded', async ({ page, user }) => {
  const { first, second } = await openWithTwoCVs(page, user.id);
  let accept = false;
  let asked = 0;
  page.on('dialog', (dialog) => {
    asked += 1;
    return accept ? dialog.accept() : dialog.dismiss();
  });

  await cvText(page).fill('Unsaved edit');
  for (const action of [
    () => picker(page).selectOption(first.id),
    () => picker(page).selectOption(''),
    () => fileInput(page).setInputFiles(corruptPdf),
  ]) {
    const before = asked;
    await action();
    await expect.poll(() => asked).toBe(before + 1);
    await expect(cvText(page)).toHaveValue('Unsaved edit');
    await expect(picker(page)).toHaveValue(second.id);
  }
  // The declined upload was never sent.
  await expect(page.getByText('could not read this PDF')).toHaveCount(0);

  accept = true;
  await picker(page).selectOption(first.id);
  await expect(cvText(page)).toHaveValue('First CV text');

  // Nothing unsaved: switching does not ask.
  const before = asked;
  await picker(page).selectOption(second.id);
  await expect(cvText(page)).toHaveValue('Second CV text');
  expect(asked).toBe(before);
});
