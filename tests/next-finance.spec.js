const { test, expect } = require('@playwright/test');

async function openExpenses(page) {
  await page.getByRole('button', { name: /^(Expenses|Money)$/i }).click();
  await expect(page.getByRole('heading', { name: 'Expenses' })).toBeVisible();
}

test('finance categories, ledger filters, month navigation and manual sadaqah copy persist without touching legacy data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}'));
  await page.goto('/dashboard');
  await openExpenses(page);
  await page.getByLabel('Category name').fill('Charity');
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByLabel('Category name').fill('Food');
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByLabel('Description', { exact: true }).fill('Masjid collection');
  await page.getByLabel('Expense category').selectOption({ label: 'Charity' });
  await page.getByLabel('Amount (MYR)').fill('0.29');
  await page.getByLabel('Manual sadaqah copy').check();
  await page.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByRole('table', { name: /Expense ledger/ })).toContainText('Sadaqah · Masjid collection');
  await page.getByLabel('Filter by category').selectOption({ label: 'Charity' });
  await expect(page.getByRole('table', { name: /Expense ledger/ })).toContainText('RM 0.29');
  await page.getByLabel('Previous finance month').click();
  await expect(page.getByText('No expenses match this month and filter.')).toBeVisible();
  await page.getByLabel('Next finance month').click();
  await page.reload();
  await openExpenses(page);
  await expect(page.getByRole('cell', { name: 'Sadaqah · Masjid collection Sadaqah', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe('{"v":2,"keep":"legacy"}');
});

test('finance rejects malformed and stale storage without overwriting it', async ({ page }) => {
  const invalid = JSON.stringify({ categories: [{ id: 'x', name: 'Food', color: 'wrong' }], expenses: [] });
  await page.addInitScript((value) => localStorage.setItem('mizan.preview.finance.v1', value), invalid);
  await page.goto('/dashboard');
  await openExpenses(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Finance data could not be read' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.finance.v1'))).toBe(invalid);
});

test('finance does not overwrite a competing snapshot', async ({ page }) => {
  await page.goto('/dashboard');
  await openExpenses(page);
  await page.getByLabel('Category name').fill('Stale category');
  const competing = JSON.stringify({ categories: [], expenses: [] });
  await page.evaluate((value) => localStorage.setItem('mizan.preview.finance.v1', value), competing);
  await page.getByRole('button', { name: 'Add category' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Finance changed in another tab' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.finance.v1'))).toBe(competing);
});

test('finance reassigns category expenses and fits on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await openExpenses(page);
  for (const name of ['Food', 'Other']) { await page.getByLabel('Category name').fill(name); await page.getByRole('button', { name: 'Add category' }).click(); }
  await page.getByLabel('Description', { exact: true }).fill('Lunch');
  await page.getByLabel('Expense category').selectOption({ label: 'Food' });
  await page.getByLabel('Amount (MYR)').fill('12');
  await page.getByRole('button', { name: 'Add expense' }).click();
  await page.getByRole('button', { name: 'Delete Food' }).click();
  await page.getByLabel('Move its expenses to').selectOption({ label: 'Other' });
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByRole('table', { name: /Expense ledger/ })).toContainText('Other');
  expect(await page.locator('.finance-table-wrap').evaluate((element) => element.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
});
