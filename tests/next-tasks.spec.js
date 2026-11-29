const { test, expect } = require('@playwright/test');

test('tasks persist, can be edited, completed and deleted without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  const tasks = page.getByRole('region', { name: 'Tasks' });
  await tasks.getByLabel('Title', { exact: true }).fill('Prepare report');
  await tasks.getByLabel('Date', { exact: true }).fill('2026-12-01');
  await tasks.getByLabel('Time (optional)', { exact: true }).fill('14:30');
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByText(/2026-12-01 14:30 · Uncategorized/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit Prepare report' }).click();
  await tasks.getByLabel('Title', { exact: true }).fill('Revised report');
  await tasks.getByLabel('Category').selectOption('Work');
  await page.getByRole('button', { name: 'Save task' }).click();
  await page.getByRole('button', { name: 'Mark Revised report complete' }).click();
  await expect(page.getByText(/Work \(completed\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Delete Revised report' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('Revised report', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Revised report' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('Revised report', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('invalid stored tasks are not overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.tasks.v1', '{broken'));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add task' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.tasks.v1'))).toBe('{broken');
});

test('structurally invalid stored tasks are not overwritten', async ({ page }) => {
  const invalid = JSON.stringify([{ id: 'duplicate', title: 'Invalid date', date: '2026-02-30', time: '25:00', tag: 'Work', description: '', done: false }, { id: 'duplicate', title: 'Duplicate', date: '2026-12-01', time: '', tag: 'Work', description: '', done: false }]);
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.tasks.v1', value), invalid);
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add task' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.tasks.v1'))).toBe(invalid);
});

test('legacy task import is repeatable, preserves legacy data and rejects malformed exports', async ({ page }) => {
  const legacy = JSON.stringify({ v: 2, tasks: [{ id: 'old', title: 'Legacy task', date: '2026-12-01', start: 14.5, tag: 'Work', done: true, dur: 45 }], other: { keep: true } });
  await page.addInitScript((value) => localStorage.setItem('lifepulse.os.v2', value), legacy);
  await page.goto('/dashboard');
  await page.getByText('Import legacy tasks').click();
  await page.getByLabel('Legacy planner JSON', { exact: true }).fill(legacy);
  await page.getByRole('button', { name: 'Import task copies' }).click();
  await expect(page.getByText('Imported 1 tasks. Legacy data was not changed.')).toBeVisible();
  await expect(page.getByText(/2026-12-01 14:30 · Work/)).toBeVisible();
  await page.getByLabel('Legacy planner JSON', { exact: true }).fill(legacy);
  await page.getByRole('button', { name: 'Import task copies' }).click();
  await expect(page.getByText('Imported 0 tasks. Legacy data was not changed.')).toBeVisible();
  await page.getByLabel('Legacy planner JSON', { exact: true }).fill('{"v":2,"tasks":[{"id":"bad"}]}');
  await page.getByRole('button', { name: 'Import task copies' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'nothing was imported' })).toBeVisible();
  await page.getByLabel('Legacy planner JSON', { exact: true }).fill('{"v":2,"tasks":[{"id":"bad-date","title":"Impossible date","date":"2026-02-30"}]}');
  await page.getByRole('button', { name: 'Import task copies' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'nothing was imported' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(legacy);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mizan.preview.tasks.v1')));
  expect(saved).toHaveLength(1);
  expect(saved[0].legacy.dur).toBe(45);
});
