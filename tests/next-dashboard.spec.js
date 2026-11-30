const { test, expect } = require('@playwright/test');

test('focused dashboard navigation opens one isolated editor without legacy-data writes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /\w+ \d{1,2} \w{3}/ })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Planner navigation' });
  await expect(nav.getByRole('button', { name: 'Habits' })).toBeVisible();
  await page.getByRole('button', { name: 'Habits' }).click();
  await expect(page.getByRole('heading', { name: 'Habits', exact: true })).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(JSON.stringify({ preserved: true }));
});

test('dark week cards and isolated settings stay usable across reload', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Week planner' }).click();
  await expect(page.locator('.week-day')).toHaveCount(7);
  await expect(page.getByRole('heading', { name: /Monday/ })).toBeVisible();
  const monday = page.locator('.week-day').first();
  await monday.getByRole('button', { name: /Hide tasks for/ }).click();
  await expect(monday.getByRole('button', { name: /Show tasks for/ })).toBeVisible();
  await monday.getByRole('button', { name: /Add task on/ }).click();
  await expect(page.getByLabel('Task title')).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  const theme = page.getByRole('switch', { name: 'Toggle dark mode' });
  await expect(theme).toHaveAttribute('aria-checked', 'true');
  await theme.click();
  await expect(theme).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('textbox', { name: 'Full name' }).fill('Amina');
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('textbox', { name: 'Full name' })).toHaveValue('Amina');
  await expect(page.getByRole('switch', { name: 'Toggle dark mode' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(JSON.stringify({ preserved: true }));
});

test('Plan tasks and events are shared by Today, Week and Calendar without reading legacy storage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Tasks' }).click();
  await page.getByLabel('Task title').fill('Shared planning task');
  const today = await page.evaluate(() => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; });
  await page.getByLabel('Task date').fill(today);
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
  await expect(page.getByRole('navigation', { name: 'Mobile planner navigation' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Mobile planner navigation' }).getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('dialog', { name: 'All areas' })).toBeVisible();
  await page.getByRole('dialog', { name: 'All areas' }).getByRole('button', { name: 'Week planner' }).click();
  await expect(page.locator('.week-day')).toHaveCount(7);
  await expect(page.locator('.mizan-dashboard')).toHaveCSS('display', 'block');
});

test('malformed Plan data stays untouched and cannot be replaced through the editor', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.plan.v1', '{broken'));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Plan data could not be read' })).toBeVisible();
  await page.getByRole('button', { name: 'Tasks' }).click();
  await expect(page.getByLabel('Task title')).toHaveCount(0);
  await expect(page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).resolves.toBe('{broken');
});
