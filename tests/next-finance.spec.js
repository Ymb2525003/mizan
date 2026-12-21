const { test, expect } = require('./fixtures');
const AxeBuilder = require('@axe-core/playwright').default;

async function openExpenses(page) {
  await page.getByRole('button', { name: /^(Expenses|Money)$/ }).click();
  await expect(page.locator('#finance-heading')).toBeVisible();
}

async function addCategory(page, name) {
  await page.getByRole('button', { name: '+ Add category' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Category name').fill(name);
  await dialog.getByRole('radio', { name: 'teal' }).check();
  await dialog.getByRole('button', { name: 'Save category' }).click();
  return dialog;
}

async function addExpense(page, title, category, amount) {
  const form = page.getByRole('form', { name: 'Add expense' });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await form.getByLabel('Description').fill(title);
  await form.getByLabel('Expense category').selectOption({ label: category });
  await form.getByLabel('Amount (RM)').fill(amount);
  await form.getByRole('button', { name: '+ Add expense' }).click();
  await expect(form.getByLabel('Description')).toHaveValue('');
}

test('restores monthly totals, income, calendar navigation and transaction edits', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2027-01-15T12:00:00'));
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.goto('/dashboard');
  await openExpenses(page);
  await expect(page.getByRole('heading', { name: 'January 2027', exact: true })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Add expense' }).getByLabel('Date')).toHaveValue(
    '2027-01-15'
  );
  await page.getByRole('button', { name: /Left from income/ }).click();
  await page.getByRole('dialog').getByLabel('Income (RM)').fill('100');
  await page.getByRole('button', { name: 'Save income' }).click();
  await addExpense(page, 'Lunch', 'Food', '45.29');
  await expect(page.getByRole('button', { name: /Left from income/ })).toContainText('54.71');
  await expect(page.getByText('over 15 days')).toBeVisible();
  await expect(page.getByText('3.02')).toBeVisible();
  const ledger = page.getByRole('table', { name: /Expense ledger/ });
  await expect(ledger.getByRole('row', { name: /Lunch/ })).toHaveCount(1);

  await page.getByRole('button', { name: 'Previous finance month' }).click();
  await expect(page.getByRole('heading', { name: 'December 2026', exact: true })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Add expense' }).getByLabel('Date')).toHaveValue(
    '2026-12-01'
  );
  await addExpense(page, 'Bus', 'Transport', '20');
  await expect(page.getByText('over 31 days')).toBeVisible();
  await page.getByRole('button', { name: 'This month' }).click();
  await expect(page.getByText('+126%', { exact: true })).toBeVisible();
  await page.getByLabel('Search expenses').fill('bus');
  await expect(ledger.getByText('No expenses match this filter.')).toBeVisible();
  await expect(page.getByText('1 expense logged')).toBeVisible();
  await page.getByLabel('Search expenses').clear();

  await ledger.getByRole('button', { name: 'Edit Lunch' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Date').fill('2026-12-04');
  await dialog.getByLabel('Expense category').selectOption({ label: 'Transport' });
  await dialog.getByRole('button', { name: 'Save expense' }).click();
  await expect(ledger.getByRole('row', { name: /Lunch.*Transport/ })).toBeVisible();
  await ledger.getByRole('button', { name: 'Delete Bus' }).click();
  await dialog.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(ledger.getByText('Bus', { exact: true })).toHaveCount(0);

  await page.reload();
  await openExpenses(page);
  await expect(page.getByRole('button', { name: /Left from income/ })).toContainText('100.00');
  await page.getByRole('button', { name: 'Previous finance month' }).click();
  await expect(ledger.getByRole('row', { name: /Lunch.*Transport/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('finance rejects malformed and stale storage without overwriting it', async ({ page }) => {
  const invalid = JSON.stringify({
    categories: [{ id: 'x', name: 'Food', color: 'wrong' }],
    expenses: [],
  });
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.finance.v1', value),
    invalid
  );
  await page.goto('/dashboard');
  await openExpenses(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Finance data could not be read' })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.finance.v1'))).toBe(invalid);
});

test('preserves existing manual charity entries and custom categories', async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date().toLocaleDateString('en-CA');
    localStorage.setItem(
      'mizan.preview.finance.v1',
      JSON.stringify({
        categories: [{ id: 'custom', name: 'Donations', color: 'teal' }],
        expenses: [
          {
            id: 'copy',
            date,
            title: 'Sadaqah · Collection',
            categoryId: 'custom',
            amount: 0.29,
            sadaqah: true,
          },
        ],
      })
    );
  });
  await page.goto('/dashboard');
  await openExpenses(page);
  await expect(
    page.getByRole('table').getByRole('row', { name: /Sadaqah · Collection.*Donations.*0.29/ })
  ).toHaveCount(1);
  await expect(page.getByLabel('Expense category').locator('option')).toHaveCount(1);
});

test('finance does not overwrite a competing snapshot', async ({ page }) => {
  await page.goto('/dashboard');
  await openExpenses(page);
  await page.getByRole('button', { name: '+ Add category' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Category name').fill('Stale category');
  const competing = JSON.stringify({ categories: [], expenses: [] });
  await page.evaluate(value => localStorage.setItem('mizan.preview.finance.v1', value), competing);
  await dialog.getByRole('button', { name: 'Save category' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Finance changed in another tab');
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.finance.v1'))).toBe(
    competing
  );
});

test('a rapid repeated submit adds one transaction', async ({ page }) => {
  await page.goto('/dashboard');
  await openExpenses(page);
  const form = page.getByRole('form', { name: 'Add expense' });
  await form.getByLabel('Description').fill('One transaction');
  await form.getByLabel('Amount (RM)').fill('18');
  await form.evaluate(element => {
    element.requestSubmit();
    element.requestSubmit();
  });
  await expect(page.getByRole('table').getByRole('row', { name: /One transaction/ })).toHaveCount(
    1
  );
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('mizan.preview.finance.v1')).expenses.length
    )
  ).toBe(1);
});

test('category cards filter, preserve historical expenses on removal, and fit on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await openExpenses(page);
  await addCategory(page, 'Other');
  await addExpense(page, 'Lunch', 'Food', '12');
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Edit Food', exact: true }).click();
  await dialog.getByLabel('Category name').fill('Groceries');
  await dialog.getByRole('button', { name: 'Save category' }).click();
  await page.getByRole('button', { name: 'Groceries', exact: true }).click();
  await expect(page.getByLabel('Filter by category').locator('option:checked')).toHaveText(
    'Groceries'
  );
  await expect(page.getByText('1 item · 100% of month')).toBeVisible();
  await page.getByRole('button', { name: 'Delete Groceries' }).click();
  await dialog.getByLabel('Move its expenses to').selectOption({ label: 'Other' });
  await dialog.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(
    page.getByRole('table', { name: /Expense ledger/ }).getByRole('row', { name: /Lunch.*Other/ })
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

for (const theme of ['light', 'dark']) {
  test(
    'Expenses stays within the viewport and passes accessibility checks in ' + theme,
    async ({ page }, testInfo) => {
      await page.addInitScript(
        value => localStorage.setItem('mizan.preview.theme.v1', value),
        theme
      );
      await page.goto('/dashboard');
      await openExpenses(page);
      await addExpense(page, 'Groceries', 'Food', '18.50');
      for (const width of [1440, 1024, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        if (width === 1440 || width === 390) {
          expect(
            (
              await new AxeBuilder({ page })
                .include('#finance')
                .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
                .analyze()
            ).violations
          ).toEqual([]);
          await page.screenshot({
            path: testInfo.outputPath('expenses-' + theme + '-' + width + '.png'),
            fullPage: true,
          });
        }
      }
    }
  );
}

test('empty Add expense shows an inline error instead of the browser bubble', async ({ page }) => {
  await page.goto('/dashboard?view=finance');
  const form = page.getByRole('form', { name: 'Add expense' });
  await form.getByRole('button', { name: '+ Add expense' }).click();
  const description = form.getByLabel('Description');
  await expect(form.getByRole('alert')).toHaveText('Enter a description');
  await expect(description).toHaveAttribute('aria-invalid', 'true');
  await expect(description).toBeFocused();
  await description.fill('Lunch');
  await expect(form.getByRole('alert')).toHaveCount(0);
});

test('newest expense is on top and Edit is visible on a phone without swiping (BUG-054)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
  await page.goto('/dashboard');
  await openExpenses(page);
  // Logged in this order on the same day: the last one logged is listed first.
  await addExpense(page, 'Grocery', 'Food', '20');
  await addExpense(page, 'Shawrma', 'Food', '12');
  await addExpense(page, 'Apple tv', 'Personal', '15');
  const ledger = page.getByRole('table', { name: /Expense ledger/ });
  const titles = ledger.locator('tbody tr td:nth-child(2)');
  await expect(titles).toHaveText(['Apple tv', 'Shawrma', 'Grocery']);

  // Every Edit button is inside the screen and the page does not scroll sideways.
  for (const name of ['Apple tv', 'Shawrma', 'Grocery']) {
    const box = await page.getByRole('button', { name: 'Edit ' + name }).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole('button', { name: 'Edit Grocery' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Description').fill('Groceries');
  await dialog.getByLabel(/Amount/).fill('22.50');
  await dialog.getByRole('button', { name: 'Save expense' }).click();
  await expect(dialog).toHaveCount(0);
  // Editing keeps the entry in place, and its new amount is shown.
  await expect(titles).toHaveText(['Apple tv', 'Shawrma', 'Groceries']);
  await expect(ledger.getByRole('row', { name: /Groceries/ })).toContainText('22.50');

  // An earlier date still sorts below today's entries.
  const form = page.getByRole('form', { name: 'Add expense' });
  await form.getByLabel('Date').fill('2026-12-10');
  await addExpense(page, 'Taxi', 'Transport', '8');
  await expect(titles).toHaveText(['Apple tv', 'Shawrma', 'Groceries', 'Taxi']);
});

test('Balance carries over like a bank: set it, borrow, spend, pay back, next month', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2027-01-15T12:00:00'));
  await page.goto('/dashboard');
  await openExpenses(page);
  const balance = page.getByRole('button', { name: /^Balance/ });
  const left = page.getByRole('button', { name: /Left from income/ });
  await expect(balance).toContainText('—');
  await expect(balance).toContainText('Tap to set what your bank shows');

  await balance.click();
  const dialog = page.getByRole('dialog', { name: 'Set my balance' });
  await dialog.getByRole('button', { name: 'Save balance' }).click();
  await expect(dialog.getByText('Enter the balance your bank shows')).toBeVisible();
  await dialog.getByLabel('Balance today (RM)').fill('40');
  await dialog.getByRole('button', { name: 'Save balance' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(balance).toContainText('RM 40.00');
  await expect(balance).toContainText('Set to RM 40.00 on 15 Jan');

  // Borrowing on the Debt page adds to the Balance; Left from income is untouched.
  await page.getByRole('button', { name: 'Debt', exact: true }).click();
  const debtForm = page.getByRole('form', { name: 'Add balance' });
  await debtForm.getByLabel('Person').fill('QA Test Ali');
  await debtForm.getByLabel('Borrowed (RM)').fill('20');
  await debtForm.getByRole('button', { name: '+ Add balance' }).click();
  await expect(debtForm.getByLabel('Person')).toHaveValue('');
  await openExpenses(page);
  await expect(balance).toContainText('RM 60.00');
  await expect(balance).toContainText('+RM 20.00 since');
  await expect(balance).toContainText('you still owe RM 20.00');
  await expect(left).toContainText('—');

  await addExpense(page, 'Lunch', 'Food', '30');
  await expect(balance).toContainText('RM 30.00');

  await page.getByRole('button', { name: 'Debt', exact: true }).click();
  await page
    .getByRole('article', { name: /QA Test Ali/ })
    .getByRole('button', { name: 'Pay back' })
    .click();
  const payment = page.getByRole('dialog');
  await payment.getByLabel('Amount (RM)').fill('20');
  await payment.getByRole('button', { name: 'Record payment' }).click();
  await expect(payment).toHaveCount(0);
  await openExpenses(page);
  await expect(balance).toContainText('RM 10.00');
  await expect(balance).not.toContainText('you still owe');

  // Next month starts from this month's end and adds its own income.
  await page.getByRole('button', { name: 'Next finance month' }).click();
  await expect(page.getByRole('heading', { name: 'February 2027', exact: true })).toBeVisible();
  await expect(balance).toContainText('RM 10.00 from January');
  // The reload below checks what was saved, so wait until this last change reaches the account.
  const financeSaved = page.waitForResponse(
    response =>
      response.request().method() === 'PUT' &&
      response.url().endsWith('/api/planner') &&
      response.ok() &&
      String(JSON.parse(response.request().postData() || '{}').value).includes('"2027-02":1000')
  );
  await left.click();
  await page.getByRole('dialog').getByLabel('Income (RM)').fill('1000');
  await page.getByRole('button', { name: 'Save income' }).click();
  await expect(balance).toContainText('RM 1,010.00');
  await expect(balance).toContainText('+RM 1,000.00 this month');

  // Months before the day it was set have no balance.
  await page.getByRole('button', { name: 'Previous finance month' }).click();
  await page.getByRole('button', { name: 'Previous finance month' }).click();
  await expect(page.getByRole('heading', { name: 'December 2026', exact: true })).toBeVisible();
  await expect(balance).toContainText('—');
  await expect(balance).toContainText('Starts 15 Jan');

  await financeSaved;
  await page.reload();
  await openExpenses(page);
  await expect(balance).toContainText('RM 10.00');

  // Stop carrying over goes back to this month only.
  await balance.click();
  await expect(dialog.getByLabel('Balance today (RM)')).toHaveValue('10');
  await dialog.getByRole('button', { name: 'Stop carrying over' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(balance).toContainText('tap to set your balance');
});
