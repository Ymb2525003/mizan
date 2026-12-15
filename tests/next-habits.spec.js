const { test, expect } = require('./fixtures');

test('positive and avoidance habits persist, can be edited and deleted without touching legacy data', async ({
  page,
}) => {
  const today = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(
    new Date()
  );
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.goto('/dashboard?view=habits');
  await page.getByLabel('Habit name').fill('Drink water');
  await page.getByRole('button', { name: 'Add habit', exact: true }).click();
  await page.getByLabel('Habit to avoid', { exact: true }).fill('Late scrolling');
  await page.getByRole('button', { name: 'Add habit to avoid', exact: true }).click();
  await page.getByLabel(`Completed Drink water on ${today}`).check();
  await expect(page.getByRole('rowheader', { name: /Drink water/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(`Completed Drink water on ${today}`)).toBeChecked();
  await page.getByRole('button', { name: 'Edit Late scrolling' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Habit', { exact: true }).fill('No late scrolling');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Delete No late scrolling' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('No late scrolling', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete No late scrolling' }).click();
  await dialog.getByRole('button', { name: 'Delete habit' }).click();
  await expect(page.getByText('No late scrolling', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('invalid stored habits are not overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.plan.v1', '{broken'));
  await page.goto('/dashboard?view=habits');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Plan data could not be read' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add habit' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).toBe('{broken');
});
