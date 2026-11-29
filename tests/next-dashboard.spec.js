const { test, expect } = require('@playwright/test');

test('focused dashboard navigation opens one isolated editor without legacy-data writes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /\w+ \d{1,2} \w{3}/ })).toBeVisible();
  await expect(page.getByText(/no production sign-in or sync/i)).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Planner navigation' });
  await expect(nav.getByRole('button', { name: 'Habits' })).toBeVisible();
  await page.getByRole('button', { name: 'Habits' }).click();
  await expect(page.getByRole('heading', { name: 'Habits', exact: true })).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(JSON.stringify({ preserved: true }));
});

test('Plan tasks and events are shared by Today, Week and Calendar without reading legacy storage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Tasks' }).click();
  await page.getByLabel('Task title').fill('Shared planning task');
  await page.getByLabel('Task date').fill('2026-11-29');
  await page.getByRole('button', { name: 'Add task' }).click();
  await page.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByText('Shared planning task')).toBeVisible();
  await page.getByRole('button', { name: 'Week planner' }).click();
  await expect(page.getByText('Shared planning task')).toBeVisible();
  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.plan-calendar').getByText('Shared planning task')).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(JSON.stringify({ preserved: true }));
});

test('dashboard preview adapts to a phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /\w+ \d{1,2} \w{3}/ })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Planner navigation' })).toBeVisible();
  await expect(page.locator('.mizan-dashboard')).toHaveCSS('display', 'block');
});
