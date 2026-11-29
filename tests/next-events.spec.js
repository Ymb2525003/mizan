const { test, expect } = require('@playwright/test');

test('events persist, can be edited and deleted without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await page.getByLabel('Event title').fill('Planning session');
  await page.getByLabel('Event date').fill('2026-12-02');
  await page.getByLabel('Start time (optional)').fill('09:15');
  await page.getByRole('button', { name: 'Add event', exact: true }).click();
  await expect(page.getByText(/2026-12-02 09:15/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'December 2026' })).toBeVisible();
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('heading', { name: 'January 2027' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit Planning session' }).click();
  await page.getByLabel('Event title').fill('Revised planning');
  await page.getByRole('button', { name: 'Save event' }).click();
  await page.getByRole('button', { name: 'Delete Revised planning' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('Revised planning', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('invalid stored events are not overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.events.v1', '{broken'));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Event data could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add event' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.events.v1'))).toBe('{broken');
});
