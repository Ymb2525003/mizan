const { test, expect } = require('@playwright/test');

test('screen time app totals, limits and bedtime persist without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await page.getByLabel('App name').fill('Instagram');
  await page.getByRole('button', { name: 'Add app' }).click();
  await page.getByRole('button', { name: 'Five minutes more for Instagram' }).click();
  await page.getByLabel('Daily limit (minutes)').fill('5');
  await page.getByLabel('Daily limit (minutes)').click();
  await page.getByLabel('Daily limit (minutes)').press('Control+A');
  await page.getByLabel('Daily limit (minutes)').pressSequentially('120');
  await expect(page.getByLabel('Daily limit (minutes)')).toHaveValue('120');
  await page.getByLabel('Phone off at').fill('21:45');
  await expect(page.getByLabel('Today’s screen time')).toContainText('5m');
  await page.reload();
  await expect(page.getByText('Instagram', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Today’s screen time')).toContainText('5m');
  await expect(page.getByLabel('Phone off at')).toHaveValue('21:45');
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('screen time rolls a previous day forward without overwriting legacy data', async ({ page }) => {
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  const day = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  const stored = JSON.stringify({ day, limit: 60, bedtime: '22:30', apps: [{ id: 'app', name: 'Shorts', minutes: 25 }], totals: {} });
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.screen-time.v1', value), stored);
  await page.goto('/dashboard');
  await expect(page.getByLabel('Today’s screen time')).toContainText('0m');
  await page.getByRole('button', { name: 'Five minutes more for Shorts' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mizan.preview.screen-time.v1')));
  expect(saved.totals[day]).toBe(25);
  expect(saved.apps[0].minutes).toBe(5);
});

test('malformed screen time data remains untouched', async ({ page }) => {
  const invalid = JSON.stringify({ day: '2026-99-99', limit: 60, bedtime: '22:30', apps: [], totals: {} });
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.screen-time.v1', value), invalid);
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Screen time data could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add app' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.screen-time.v1'))).toBe(invalid);
});

test('future-dated screen time data remains untouched', async ({ page }) => {
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const day = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const invalid = JSON.stringify({ day, limit: 60, bedtime: '22:30', apps: [], totals: { [day]: 5 } });
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.screen-time.v1', value), invalid);
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Screen time data could not be read' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.screen-time.v1'))).toBe(invalid);
});

test('a stale screen time snapshot is not overwritten', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByLabel('App name').fill('Stale app');
  const today = await page.evaluate(() => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; });
  const competing = JSON.stringify({ day: today, limit: 60, bedtime: '22:30', apps: [], totals: {} });
  await page.evaluate((value) => localStorage.setItem('mizan.preview.screen-time.v1', value), competing);
  await page.getByRole('button', { name: 'Add app' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Screen time changed in another tab' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.screen-time.v1'))).toBe(competing);
});

test('screen time controls fit on a phone and delete only after confirmation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await page.getByLabel('App name').fill('Phone app');
  await page.getByRole('button', { name: 'Add app' }).click();
  await page.getByRole('button', { name: 'Delete Phone app' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('Phone app', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Phone app' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('No apps are being tracked yet.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
