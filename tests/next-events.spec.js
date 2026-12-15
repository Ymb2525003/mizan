const { test, expect } = require('./fixtures');

const iso = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monthLabel = d =>
  new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(d);

test('events persist, can be edited and deleted without touching legacy data', async ({ page }) => {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.goto('/dashboard?view=calendar');
  await page.getByRole('button', { name: 'Add event', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Event title').fill('Planning session');
  await dialog.getByLabel('Event date').fill(iso(now));
  await dialog.getByLabel('Event time').fill('09:15');
  await dialog.getByRole('button', { name: 'Save' }).click();
  const detail = page.locator('.calendar-detail');
  await expect(detail.getByRole('button', { name: '09:15 Planning session' })).toBeVisible();
  await expect(page.getByRole('heading', { name: monthLabel(now) })).toBeVisible();
  await expect(
    page.locator('.plan-calendar .plan-chip', { hasText: 'Planning session' })
  ).toHaveAttribute('title', 'Planning session');
  await expect(
    page.getByRole('button', { name: /events and 0 tasks: Planning session$/ })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Next Month' }).click();
  await expect(page.getByRole('heading', { name: monthLabel(nextMonth) })).toBeVisible();
  await page.reload();
  await detail.getByRole('button', { name: '09:15 Planning session' }).click();
  await dialog.getByLabel('Event title').fill('Revised planning');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Delete Revised planning' }).click();
  await dialog.getByRole('button', { name: 'Delete event' }).click();
  await expect(page.getByText('Revised planning', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('invalid stored events are not overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.plan.v1', '{broken'));
  await page.goto('/dashboard?view=calendar');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Plan data could not be read' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add event' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).toBe('{broken');
});
