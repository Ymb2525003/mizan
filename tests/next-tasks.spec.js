const { test, expect } = require('./fixtures');

test('tasks persist, can be edited, completed and deleted without touching legacy data', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.goto('/dashboard?view=tasks');
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Task title').fill('Prepare report');
  await dialog.getByLabel('Task date').fill('2030-01-15');
  await dialog.getByLabel('Task time').fill('14:30');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('15 Jan · 2:30 PM · 30m')).toBeVisible();
  await expect(
    page.locator('.plan-row').filter({ hasText: 'Prepare report' }).getByText('Uncategorized')
  ).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit Prepare report' }).click();
  await dialog.getByLabel('Task title').fill('Revised report');
  await dialog.getByLabel('Task category').selectOption('Work');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Mark Revised report complete' }).click();
  const row = page.locator('.plan-row').filter({ hasText: 'Revised report' });
  await expect(row.getByRole('button', { name: 'Mark Revised report incomplete' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(row.getByText('Work', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Revised report' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Revised report', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Revised report' }).click();
  await dialog.getByRole('button', { name: 'Delete task' }).click();
  await expect(page.getByText('Revised report', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('invalid stored tasks are not overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.plan.v1', '{broken'));
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).toBe('{broken');
});

test('structurally invalid stored tasks are not overwritten', async ({ page }) => {
  const invalid = JSON.stringify({
    v: 1,
    tasks: [
      {
        id: 'bad',
        title: 'Wrong done flag',
        date: '2026-12-01',
        time: '',
        tag: 'Work',
        description: '',
        done: 'no',
      },
    ],
    events: [],
    habits: [],
    avoidance: [],
  });
  await page.addInitScript(value => localStorage.setItem('mizan.preview.plan.v1', value), invalid);
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).toBe(invalid);
});

test('tasks quick-add shows an inline error instead of the browser bubble', async ({ page }) => {
  await page.goto('/dashboard?view=tasks');
  const input = page.getByRole('textbox', { name: 'Add a task' });
  await page.getByRole('button', { name: 'Save quick task' }).click();
  await expect(page.locator('.field-error')).toHaveText('Enter a task title.');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toBeFocused();
  await input.fill('#work');
  await expect(page.locator('.field-error')).toHaveCount(0);
  await input.press('Enter');
  await expect(page.locator('.field-error')).toHaveText('Enter a task title.');
  await input.fill('Call bank');
  await input.press('Enter');
  await expect(page.locator('.field-error')).toHaveCount(0);
  await expect(page.getByText('Call bank', { exact: true })).toBeVisible();
});

test('tasks quick-add marks the field when the title is only a hashtag', async ({ page }) => {
  await page.goto('/dashboard?view=tasks');
  const input = page.getByRole('textbox', { name: 'Add a task' });
  await input.fill('#work');
  await input.press('Enter');
  await expect(page.locator('.field-error')).toHaveText('Enter a task title.');
  await expect(page.locator('.field-error')).toHaveRole('alert');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toBeFocused();
  expect(await input.evaluate(element => element.form.noValidate)).toBe(true);
});

test('an empty task list explains tasks and hides the filters until the first task', async ({
  page,
}) => {
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByText('Tasks keep track of what you need to do and when.')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Task status' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Life area' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add first task' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add task' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Task title').fill('First task');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('First task', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Task status' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Life area' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add first task' })).toHaveCount(0);
});
