const { test, expect } = require('@playwright/test');

test('projects and milestones persist, can be edited and deleted without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await page.getByLabel('Project name').fill('Ship portfolio');
  await page.getByLabel('Outcome (optional)').fill('A published portfolio site.');
  await page.getByLabel('Due date').fill('2026-12-10');
  await page.getByRole('region', { name: 'Projects' }).getByLabel('Tag').selectOption('Work');
  await page.getByRole('button', { name: 'Add project' }).click();
  await expect(page.getByText('2026-12-10 · Work')).toBeVisible();
  await page.getByLabel('New milestone for Ship portfolio').fill('Publish homepage');
  await page.getByRole('button', { name: 'Add milestone' }).click();
  await page.getByRole('button', { name: 'Mark Publish homepage complete' }).click();
  await expect(page.getByText('1/1 milestones complete')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit Ship portfolio' }).click();
  await page.getByLabel('Project name').fill('Ship revised portfolio');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.getByRole('button', { name: 'Delete milestone Publish homepage' }).click();
  await expect(page.getByText('0/0 milestones complete')).toBeVisible();
  await page.getByRole('button', { name: 'Delete Ship revised portfolio' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('Ship revised portfolio', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Ship revised portfolio' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('Ship revised portfolio', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('invalid stored projects are not overwritten', async ({ page }) => {
  const invalid = JSON.stringify([{ id: 'duplicate', name: 'Invalid date', outcome: '', due: '2026-02-30', tag: 'Work', milestones: [{ id: 'm', title: 'One', done: false }, { id: 'm', title: 'Duplicate', done: false }] }]);
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.projects.v1', value), invalid);
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Project data could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add project' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.projects.v1'))).toBe(invalid);
});

test('projects are usable without horizontal overflow on a phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await page.getByLabel('Project name').fill('Phone project');
  await page.getByLabel('Due date').fill('2026-12-10');
  await page.getByRole('button', { name: 'Add project' }).click();
  await page.getByLabel('New milestone for Phone project').fill('Phone milestone');
  await page.getByRole('button', { name: 'Add milestone' }).click();
  await expect(page.getByText('Phone milestone', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
