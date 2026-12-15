const { test, expect } = require('./fixtures');

const original = {
  settings: { currency: 'MYR' },
  finance: {
    salary: 1900,
    allowance: 100,
    cats: [
      { id: 'legacy-food', name: 'Food', color: 'c3' },
      { id: 'legacy-charity', name: 'Charity', color: 'c7' },
    ],
    expenses: [
      {
        id: 'legacy-lunch',
        date: '2026-11-14',
        cat: 'legacy-food',
        title: 'Legacy lunch',
        amount: 12.29,
      },
      {
        id: 'legacy-donation',
        date: '2026-11-10',
        cat: 'legacy-charity',
        title: 'Sadaqah · Collection',
        amount: 15,
      },
    ],
  },
  debts: [
    {
      id: 'legacy-paid',
      name: 'Legacy borrower',
      amount: 500,
      lent: 100,
      date: '2026-10-02',
      note: 'Original note',
      pays: [{ id: 'legacy-payment', date: '2026-11-03', amount: 400 }],
    },
    {
      id: 'legacy-credit',
      name: 'Legacy receivable',
      amount: 0,
      lent: 100,
      date: '2026-10-21',
      pays: [],
    },
  ],
};

async function review(page, value) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Original Mizan JSON').fill(JSON.stringify(value));
  await dialog.getByRole('button', { name: 'Review import' }).click();
  return dialog;
}

test('reviews and imports Expenses without replacing existing categories, records or monthly overrides', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-20T12:00:00'));
  await page.addInitScript(() => {
    if (!localStorage.getItem('mizan.preview.finance.v1')) {
      localStorage.setItem(
        'mizan.preview.finance.v1',
        JSON.stringify({
          categories: [{ id: 'food', name: 'Food', color: 'purple' }],
          expenses: [
            {
              id: 'preview-lunch',
              date: '2026-11-12',
              title: 'Preview lunch',
              categoryId: 'food',
              amount: 50,
              sadaqah: false,
            },
          ],
          income: { '2026-11': 175 },
        })
      );
    }
    localStorage.setItem('lifepulse.os.v2', '{"preserve":true}');
  });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Expenses', exact: true }).click();
  await page.getByRole('button', { name: 'Import legacy expenses' }).click();
  const dialog = await review(page, original);
  await expect(dialog.getByText(/2 expenses.*27.29/)).toBeVisible();
  await dialog.getByLabel(/Skip Sadaqah/).check();
  await expect(dialog.getByText(/1 expense.*12.29/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Import records' }).click();
  const ledger = page.getByRole('table', { name: /Expense ledger/ });
  await expect(
    ledger.getByRole('row', { name: /Legacy lunch.*Food \(legacy\).*12.29/ })
  ).toBeVisible();
  await expect(ledger.getByRole('row', { name: /Preview lunch.*Food.*50.00/ })).toBeVisible();
  await expect(ledger.getByText(/Sadaqah · Collection/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Left from income/ })).toContainText('112.71');
  await page.getByRole('button', { name: 'Previous finance month' }).click();
  await expect(page.getByRole('button', { name: /Left from income/ })).toContainText('2,000.00');
  await page.reload();
  await page.getByRole('button', { name: 'Expenses', exact: true }).click();
  await page.getByRole('button', { name: 'Import legacy expenses' }).click();
  await expect(dialog).toContainText('already been imported');
  const saved = await page.evaluate(() => ({
    raw: localStorage.getItem('lifepulse.os.v2'),
    finance: JSON.parse(localStorage.getItem('mizan.preview.finance.v1')),
  }));
  expect(saved.raw).toBe('{"preserve":true}');
  expect(saved.finance.expenses.map(expense => expense.id)).toEqual([
    'preview-lunch',
    'legacy-lunch',
  ]);
  expect(saved.finance.categories[0]).toEqual({ id: 'food', name: 'Food', color: 'purple' });
});

test('imports historical debt payments with their IDs and settled balance', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Debt', exact: true }).click();
  await page.getByRole('button', { name: 'Import legacy debt' }).click();
  const dialog = await review(page, original);
  await expect(dialog.getByText('2 balances · 1 payment')).toBeVisible();
  await expect(dialog.getByText(/You owe.*0.00.*They owe you.*100.00/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Import records' }).click();
  const settled = page.getByRole('article', { name: 'Legacy borrower · Settled' });
  await expect(settled.getByText('Paid', { exact: true })).toBeVisible();
  await expect(settled.getByText('Original note', { exact: false })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Debt', exact: true }).click();
  await expect(settled).toBeVisible();
  await page.getByRole('button', { name: 'Import legacy debt' }).click();
  await expect(dialog).toContainText('already been imported');
  const debts = await page.evaluate(
    () => JSON.parse(localStorage.getItem('mizan.preview.debt.v1')).debts
  );
  expect(debts[0].id).toBe('legacy-paid');
  expect(debts[0].payments[0]).toEqual({
    id: 'legacy-payment',
    date: '2026-11-03',
    amount: 400,
    direction: 'paid',
    note: '',
  });
});

test('rejects a currency mismatch or broken expense reference without writing storage', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Expenses', exact: true }).click();
  await page.getByRole('button', { name: 'Import legacy expenses' }).click();
  const dialog = await review(page, { ...original, settings: { currency: 'USD' } });
  await expect(dialog.getByRole('alert')).toContainText('same currency');
  const broken = JSON.parse(JSON.stringify(original));
  broken.finance.expenses[0].cat = 'missing';
  await review(page, broken);
  await expect(dialog.getByRole('alert')).toContainText('missing category');
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.finance.v1'))).toBeNull();
});
