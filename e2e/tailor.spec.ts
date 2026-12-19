// The core flow, end to end: paste a CV, describe a job, tailor, see the
// result, find it in history and export the PDF.
import { readFile } from 'node:fs/promises';
import { extractText, getDocumentProxy } from 'unpdf';
import { test, expect, db, lastModelRequest } from './fixtures';
import { JOB, MASTER_CV } from '../tests/fixtures/sample-cv';

test('tailors a pasted CV and saves it to history', async ({ page, user }) => {
  await page.goto('/tailor');
  await expect(page.getByRole('heading', { name: 'Tailor CV' })).toBeVisible();

  const tailorButton = page.getByRole('button', { name: 'Save CV and tailor' });
  await expect(tailorButton).toBeDisabled();

  await page.getByPlaceholder('Paste your master CV here').fill(MASTER_CV);
  await page.getByPlaceholder('Company').fill(JOB.company);
  await page.getByPlaceholder('Job title').fill(JOB.jobTitle);
  await page.getByPlaceholder('Paste the full job description here').fill(JOB.jobDescription);
  await tailorButton.click();

  // Result: the score and tailored CV from the (fake) model are rendered.
  await expect(page.getByText('Match Score')).toBeVisible();
  await expect(page.getByText('82', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tailored CV' })).toBeVisible();
  await expect(page.getByText('Using your saved master CV')).toBeVisible();

  // The CV was saved explicitly by the user's click and is the one the model saw.
  const cvs = await db.masterCV.findMany({ where: { userId: user.id } });
  expect(cvs).toHaveLength(1);
  expect(cvs[0].content).toBe(MASTER_CV);
  const sent = JSON.stringify((await lastModelRequest()).messages);
  expect(sent).toContain('Northwind Payments GmbH');
  expect(sent).toContain(JOB.company);

  // The run is persisted by the route's onFinish and shows in history.
  await expect
    .poll(() => db.tailoredCV.count({ where: { userId: user.id } }))
    .toBe(1);
  await page.goto('/history');
  await expect(page.getByText('1 tailored versions')).toBeVisible();
  await expect(page.getByText(`${JOB.jobTitle} at ${JOB.company}`)).toBeVisible();
});

test('exports a one-page PDF with selectable text', async ({ page, user }) => {
  // fitCvPdf renders the PDF in the browser several times to fit one page,
  // the heaviest step in the suite. It flaked once on a loaded machine.
  test.slow();
  await db.masterCV.create({
    data: { userId: user.id, name: 'Saved CV', content: MASTER_CV },
  });
  await page.goto('/tailor');
  // The most recent saved CV is loaded automatically.
  await expect(page.getByText('Using your saved master CV')).toBeVisible();
  await expect(page.getByPlaceholder('Paste your master CV here')).toHaveValue(MASTER_CV);

  await page.getByPlaceholder('Company').fill(JOB.company);
  await page.getByPlaceholder('Job title').fill(JOB.jobTitle);
  await page.getByPlaceholder('Paste the full job description here').fill(JOB.jobDescription);
  await page.getByRole('button', { name: 'Tailor CV' }).click();
  await expect(page.getByText('Match Score')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const download = await downloadPromise;
  // name_cv_year_company, with the name from the user's own settings header.
  const nameSlug = user.name.toLowerCase().replace(/\s+/g, '_');
  expect(download.suggestedFilename()).toBe(
    `${nameSlug}_cv_${new Date().getFullYear()}_fabrikam_bank.pdf`,
  );

  // ATS check: one page, and the content is real extractable text.
  const pdf = await getDocumentProxy(new Uint8Array(await readFile(await download.path())));
  expect(pdf.numPages).toBe(1);
  const { text } = await extractText(pdf, { mergePages: true });
  expect(text).toContain(user.name);
  expect(text).toContain('Northwind Payments GmbH');
  expect(text).toContain('Senior Software Engineer');
});

test('shows the raw output when the model does not return JSON', async ({ page, user: _signedIn }) => {
  await page.goto('/tailor');
  await page.getByPlaceholder('Paste your master CV here').fill(MASTER_CV);
  await page.getByPlaceholder('Company').fill(JOB.company);
  await page.getByPlaceholder('Job title').fill(JOB.jobTitle);
  await page
    .getByPlaceholder('Paste the full job description here')
    .fill(`${JOB.jobDescription} E2E_MALFORMED`);
  await page.getByRole('button', { name: 'Save CV and tailor' }).click();

  await expect(page.getByText('Could not parse the response.')).toBeVisible();
  await expect(page.getByText('Sorry, this is not JSON.')).toBeVisible();
});
