const { test, expect } = require('@playwright/test');

test('weekly reviews save, update, and preserve legacy planner storage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await page.getByLabel('Review question').fill('What mattered?');
  await page.getByRole('button', { name: 'Add question' }).click();
  await page.getByLabel('Rating for What mattered?').selectOption('8');
  await page.getByLabel('Note for What mattered?').fill('Protected quiet mornings.');
  await expect(page.getByText('8.0/10')).toBeVisible();
  await page.getByRole('button', { name: 'Complete review' }).click();
  await expect(page.getByText('Weekly review saved.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Note for What mattered?')).toHaveValue('Protected quiet mornings.');
  await page.getByRole('button', { name: 'Edit question' }).click();
  await page.getByLabel('Review question').fill('What truly mattered?');
  await page.getByRole('button', { name: 'Save question' }).click();
  await page.getByRole('button', { name: 'Update review' }).click();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('legacy weekly review import is repeatable and malformed imports preserve both sources', async ({ page }) => {
  const legacy = JSON.stringify({ v: 2, review: { questions: [{ id: 'q1', prompt: 'How was focus?' }], drafts: { '2026-11-24': { q1: { note: 'Good', rating: 7 } } }, done: [{ week: '2026-11-17', at: '2026-11-23', answers: [{ id: 'q1', prompt: 'How was focus?', note: 'Better', rating: 8 }] }] } });
  await page.addInitScript((value) => localStorage.setItem('lifepulse.os.v2', value), legacy);
  await page.goto('/dashboard');
  await page.getByText('Import legacy weekly review').click();
  await page.getByLabel('Legacy review planner JSON').fill(legacy);
  await page.getByRole('button', { name: 'Import review copy' }).click();
  await expect(page.getByRole('heading', { name: 'How was focus?', exact: true })).toBeVisible();
  await expect(page.getByText('Week of 2026-11-17')).toBeVisible();
  await page.getByLabel('Legacy review planner JSON').fill(legacy);
  await page.getByRole('button', { name: 'Import review copy' }).click();
  await expect(page.getByText('Imported 0 review records. Legacy data was not changed.', { exact: true })).toBeVisible();
  await page.getByLabel('Legacy review planner JSON').fill('{"v":2,"review":{"questions":[{"id":"q1"}]}}');
  await page.getByRole('button', { name: 'Import review copy' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'nothing was imported' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(legacy);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mizan.preview.reviews.v1')));
  expect(saved.questions[0].legacy.prompt).toBe('How was focus?');
});

test('invalid stored reviews are not overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.reviews.v1', '{broken'));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Review data could not be read' })).toBeVisible();
  await expect(page.getByLabel('Review question')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.reviews.v1'))).toBe('{broken');
});
