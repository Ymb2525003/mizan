const { test, expect } = require('@playwright/test');

test('fitness routines, completed sets, weekly goal and workout history persist without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await page.getByLabel('Weekly workout goal').fill('4');
  await page.getByLabel('Routine name').fill('Strength A');
  await page.getByLabel('Exercise').fill('Squat');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByLabel('Squat set 1 weight').fill('42');
  await page.getByLabel('Squat set 1 reps').fill('8');
  await page.getByRole('button', { name: 'Create routine' }).click();
  await page.getByRole('button', { name: 'Start Strength A' }).click();
  await page.getByLabel('Complete set 1').check();
  await page.getByRole('button', { name: 'Add set to Squat' }).click();
  await page.getByLabel('Complete set 2').check();
  await page.getByRole('button', { name: 'Finish and save workout' }).click();
  await expect(page.getByText('1/4 workouts this week')).toBeVisible();
  await expect(page.getByText(/2 completed sets/)).toBeVisible();
  await page.reload();
  await expect(page.getByText('Strength A', { exact: true })).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('malformed isolated fitness data remains untouched', async ({ page }) => {
  const invalid = JSON.stringify({ weeklyGoal: 99, routines: [], sessions: [] });
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.fitness.v1', value), invalid);
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Fitness data could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create routine' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.fitness.v1'))).toBe(invalid);
});

test('a stale fitness snapshot is not overwritten', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByLabel('Routine name').fill('Stale routine');
  await page.getByLabel('Exercise').fill('Press');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const competing = JSON.stringify({ weeklyGoal: 3, routines: [], sessions: [] });
  await page.evaluate((value) => localStorage.setItem('mizan.preview.fitness.v1', value), competing);
  await page.getByRole('button', { name: 'Create routine' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Fitness changed in another tab' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.fitness.v1'))).toBe(competing);
});

test('fitness controls fit on a phone and retain confirmed deletion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await page.getByLabel('Routine name').fill('Phone routine');
  await page.getByLabel('Exercise').fill('Lunge');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('button', { name: 'Create routine' }).click();
  await page.getByRole('button', { name: 'Delete Phone routine' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('Phone routine', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
