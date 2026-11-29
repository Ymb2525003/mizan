const { test, expect } = require('@playwright/test');

test('positive and avoidance habits persist, can be edited and deleted without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await page.getByLabel('Habit name').fill('Drink water');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await page.getByLabel('Habit type').selectOption('avoidance');
  await page.getByLabel('Habit name').fill('Late scrolling');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await page.getByRole('button', { name: 'Mark Drink water done today' }).click();
  await expect(page.getByText('Drink water', { exact: true })).toBeVisible();
  await expect(page.getByText('(checked today)')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit Late scrolling' }).click();
  await page.getByLabel('Habit name').fill('No late scrolling');
  await page.getByRole('button', { name: 'Save habit' }).click();
  await page.getByRole('button', { name: 'Delete No late scrolling' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('No late scrolling', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete No late scrolling' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('No late scrolling', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('legacy habit import is repeatable, preserves source data and rejects malformed exports', async ({ page }) => {
  const legacy = JSON.stringify({ v: 2, habits: [{ id: 'good', name: 'Read', tag: 'Soul', days: { '2026-11-27': true } }], badHabits: [{ id: 'bad', name: 'Skipping sleep', tag: 'Health', days: {} }], keep: true });
  await page.addInitScript((value) => localStorage.setItem('lifepulse.os.v2', value), legacy);
  await page.goto('/dashboard');
  await page.getByText('Import legacy habits').click();
  await page.getByLabel('Legacy habit planner JSON').fill(legacy);
  await page.getByRole('button', { name: 'Import habit copies' }).click();
  await expect(page.getByText('Imported 2 habits. Legacy data was not changed.')).toBeVisible();
  await expect(page.getByText('Read', { exact: true })).toBeVisible();
  await expect(page.getByText('Skipping sleep', { exact: true })).toBeVisible();
  await page.getByLabel('Legacy habit planner JSON').fill(legacy);
  await page.getByRole('button', { name: 'Import habit copies' }).click();
  await expect(page.getByText('Imported 0 habits. Legacy data was not changed.')).toBeVisible();
  await page.getByLabel('Legacy habit planner JSON').fill('{"v":2,"habits":[{"id":"bad"}],"badHabits":[]}');
  await page.getByRole('button', { name: 'Import habit copies' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'nothing was imported' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(legacy);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mizan.preview.habits.v1')));
  expect(saved.positive[0].legacy.days['2026-11-27']).toBe(true);
});

test('invalid stored habits are not overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.habits.v1', '{broken'));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Habit data could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add habit' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.habits.v1'))).toBe('{broken');
});
