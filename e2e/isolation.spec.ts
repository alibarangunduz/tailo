// Multi-tenant isolation through the real server: one user can never see or
// change another user's records, and foreign ids return 404 (not 403) so
// existence is not leaked.
import { test, expect, db, createUser, signIn } from './fixtures';
import { MASTER_CV } from '../tests/fixtures/sample-cv';

test("another user's master CV is invisible and untouchable", async ({ page, user, browser }) => {
  const mine = await db.masterCV.create({
    data: { userId: user.id, name: 'Mine', content: MASTER_CV },
  });

  const other = await createUser('other');
  const otherContext = await browser.newContext();
  await signIn(otherContext, other.token);
  const api = otherContext.request;

  const list = await api.get('/api/master-cv');
  expect(list.status()).toBe(200);
  expect(await list.json()).toEqual([]);

  expect((await api.get(`/api/master-cv/${mine.id}`)).status()).toBe(404);
  expect((await api.delete(`/api/master-cv/${mine.id}`)).status()).toBe(404);
  const put = await api.put('/api/master-cv', {
    data: { id: mine.id, name: 'Hijacked', content: 'x'.repeat(200) },
  });
  expect(put.status()).toBe(404);

  const tailor = await api.post('/api/tailor', {
    data: { masterCVId: mine.id, jobDescription: 'Role', company: 'Co', jobTitle: 'Dev' },
  });
  expect(tailor.status()).toBe(404);

  // The owner's record is unchanged, and the owner still sees it.
  const after = await db.masterCV.findUniqueOrThrow({ where: { id: mine.id } });
  expect(after.name).toBe('Mine');
  await page.goto('/tailor');
  await expect(page.getByPlaceholder('Paste your master CV here')).toHaveValue(MASTER_CV);

  await otherContext.close();
});

test("another user's history is not listed", async ({ page, user: _signedIn }) => {
  const other = await createUser('other');
  const cv = await db.masterCV.create({
    data: { userId: other.id, name: 'Theirs', content: MASTER_CV },
  });
  await db.tailoredCV.create({
    data: {
      userId: other.id,
      masterCVId: cv.id,
      jobTitle: 'Secret Role',
      company: 'Other Co',
      jobDescription: 'x',
      tailoredContent: '{}',
      matchScore: 50,
      gapAnalysis: '[]',
      strengthAnalysis: '[]',
    },
  });

  await page.goto('/history');
  await expect(page.getByText('No tailored CVs yet.')).toBeVisible();
  await expect(page.getByText('Secret Role')).toHaveCount(0);
});
