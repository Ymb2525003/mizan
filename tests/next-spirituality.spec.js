const { test, expect } = require('@playwright/test');

test('spirituality practices, Quran progress and sadaqah persist without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await page.getByLabel('Practice name').fill('Fajr');
  await page.getByLabel('Practice time (optional)').fill('05:48');
  await page.getByLabel('Counts as a prayer').check();
  await page.getByRole('button', { name: 'Add practice' }).click();
  await page.getByLabel('Complete Fajr').check();
  await expect(page.getByText('1/1 prayers completed today')).toBeVisible();
  await page.getByRole('button', { name: 'One page more' }).click();
  await page.getByLabel('Daily Quran goal (pages)').fill('1');
  await expect(page.getByText('Daily goal reached.')).toBeVisible();
  await page.getByLabel('Amount (optional)').fill('25');
  await page.getByLabel('Where or what (optional)').fill('Community food bank');
  await page.getByRole('button', { name: 'Log good deed' }).click();
  await expect(page.getByText('Community food bank', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Complete Fajr')).toBeChecked();
  await expect(page.getByText('1 pages today')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('malformed isolated spirituality data remains untouched', async ({ page }) => {
  const invalid = JSON.stringify({ practiceDay: '2026-99-99', practices: [], quran: { today: 0, goal: 4, page: 1 }, sadaqah: [] });
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.spirituality.v1', value), invalid);
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Spirituality data could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add practice' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))).toBe(invalid);
});

test('future-dated isolated sadaqah remains untouched', async ({ page }) => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const invalid = JSON.stringify({ practiceDay: date, practices: [], quran: { today: 0, goal: 4, page: 1 }, sadaqah: [{ id: 'future-entry', date, amount: 1, note: '' }] });
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.spirituality.v1', value), invalid);
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Spirituality data could not be read' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))).toBe(invalid);
});

test('a stale spirituality snapshot is not overwritten', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByLabel('Practice name').fill('Stale practice');
  const today = await page.evaluate(() => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; });
  const competing = JSON.stringify({ practiceDay: today, practices: [], quran: { today: 0, goal: 4, page: 1 }, sadaqah: [] });
  await page.evaluate((value) => localStorage.setItem('mizan.preview.spirituality.v1', value), competing);
  await page.getByRole('button', { name: 'Add practice' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Spirituality changed in another tab' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))).toBe(competing);
});

test('spirituality controls fit on a phone and retain confirmed deletion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await page.getByLabel('Practice name').fill('Phone prayer');
  await page.getByRole('button', { name: 'Add practice' }).click();
  await page.getByRole('button', { name: 'Delete Phone prayer' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByLabel('Complete Phone prayer')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('spirituality rejects a missing sadaqah date and deletes an entry only after confirmation', async ({ page }) => {
  await page.goto('/dashboard');
  const sadaqah = page.getByRole('region', { name: 'Sadaqah and good deeds' });
  await page.getByLabel('Amount (optional)').fill('5');
  const date = sadaqah.getByLabel('Date');
  await date.evaluate((element) => element.removeAttribute('required'));
  await date.fill('');
  await page.getByRole('button', { name: 'Log good deed' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Enter a valid amount or note' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))).toBeNull();
  await date.fill(new Date().toISOString().slice(0, 10));
  await page.getByRole('button', { name: 'Log good deed' }).click();
  await page.getByRole('button', { name: 'Delete good deed' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('No sadaqah entries yet.')).toBeVisible();
});
