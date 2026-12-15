const { test, expect } = require('./fixtures');
const AxeBuilder = require('@axe-core/playwright').default;

async function openDebt(page) {
  if (page.viewportSize().width <= 768)
    await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Debt', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Money I owe' })).toBeVisible();
}

async function addDebt(page, name, borrowed, given, saved = true) {
  const form = page.getByRole('form', { name: 'Add balance' });
  await form.getByLabel('Person').fill(name);
  if (borrowed) await form.getByLabel('Borrowed (RM)').fill(borrowed);
  if (given) await form.getByLabel('Lent (RM)').fill(given);
  await form.getByRole('button', { name: '+ Add balance' }).click();
  // Wait for the save to finish (form resets) so the next entry is not typed into a form about to clear.
  if (saved) await expect(form.getByLabel('Person')).toHaveValue('');
}

async function recordPayment(page, person, action, amount, note = '') {
  await page
    .getByRole('article', { name: new RegExp(person) })
    .getByRole('button', { name: action })
    .click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Amount (RM)').fill(amount);
  await form.getByLabel('Note (optional)').fill(note);
  await form.getByRole('button', { name: 'Record payment' }).click();
}

test('debt tracks payables and receivables separately with partial, full and edited payments', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openDebt(page);
  await addDebt(page, 'Borrowed only', '500');
  await addDebt(page, 'Lent only', '', '500');
  await addDebt(page, 'Both amounts', '500', '100');
  const both = page.getByRole('article', { name: /Both amounts/ });
  await expect(both.getByText(/400.00/)).toBeVisible();
  const lent = page.getByRole('article', { name: /Lent only/ });
  await expect(lent.getByText(/-RM\s*500.00/)).toBeVisible();
  await expect(lent.getByRole('progressbar')).toHaveAttribute('value', '0');
  const borrowed = page.getByRole('article', { name: /Borrowed only/ });
  await recordPayment(page, 'Borrowed only', 'Pay back', '200', 'Transfer');
  await expect(borrowed.getByText(/RM\s*300.00/)).toBeVisible();
  await recordPayment(page, 'Lent only', 'Receive payment', '150');
  await expect(lent.getByText(/-RM\s*350.00/)).toBeVisible();

  const dialog = page.getByRole('dialog');
  await both.getByRole('button', { name: 'Delete', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirm delete' }).click();
  const totals = page.getByRole('region', { name: 'Debt totals' });
  await expect(totals.locator('.finance-stat').filter({ hasText: /^You owe/ })).toContainText(
    '300.00'
  );
  await expect(totals.locator('.finance-stat').filter({ hasText: /^They owe you/ })).toContainText(
    '350.00'
  );

  await recordPayment(page, 'Borrowed only', 'Pay back', '301');
  await expect(dialog.getByRole('alert')).toContainText('exceeds');
  await dialog.getByLabel('Amount (RM)').fill('300');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(borrowed.getByText('Settled', { exact: true })).toBeVisible();
  await expect(borrowed.getByRole('progressbar')).toHaveAttribute('value', '100');
  await expect(borrowed.getByText('Paid · Transfer')).toBeVisible();

  await page.reload();
  await openDebt(page);
  await expect(borrowed.getByText('Settled', { exact: true })).toBeVisible();
  await borrowed.getByRole('button', { name: /Edit payment of RM\s*300/ }).click();
  await dialog.getByLabel('Amount (RM)').fill('250.01');
  await dialog.getByRole('button', { name: 'Save payment' }).click();
  await expect(borrowed.getByText(/RM\s*49.99/)).toBeVisible();
  await borrowed.getByRole('button', { name: /Delete payment of RM\s*250/ }).click();
  await dialog.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(borrowed.getByText(/RM\s*300.00/)).toBeVisible();
  await borrowed.getByRole('button', { name: 'Edit', exact: true }).click();
  await dialog.getByLabel('Person').fill('Renamed');
  await dialog.getByLabel('Borrowed (RM)').fill('600');
  await dialog.getByRole('button', { name: 'Save balance' }).click();
  const renamed = page.getByRole('article', { name: /Renamed/ });
  await expect(renamed.getByText(/RM\s*400.00/)).toBeVisible();
  await expect(renamed.getByText('Paid · Transfer')).toBeVisible();
});

test('preserves an existing debt record on a stale write', async ({ page }) => {
  await page.goto('/dashboard');
  await openDebt(page);
  await expect(page.getByText('No balances yet.', { exact: false })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('mizan.preview.debt.v1', '[]'));
  await addDebt(page, 'Stale change', '100', undefined, false);
  await expect(page.locator('#debt').getByRole('alert')).toContainText(
    'Debt changed in another tab'
  );
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.debt.v1'))).toBe('[]');
});

test('malformed dated payment history remains untouched', async ({ page }) => {
  const raw = JSON.stringify([
    {
      id: 'existing',
      person: 'Example',
      borrowed: 100,
      given: 0,
      date: '2026-11-10',
      note: '',
      payments: [{ id: 'payment', date: '2026-02-31', direction: 'paid', amount: 50, note: '' }],
    },
  ]);
  await page.addInitScript(value => localStorage.setItem('mizan.preview.debt.v1', value), raw);
  await page.goto('/dashboard');
  await openDebt(page);
  await expect(page.locator('#debt').getByRole('alert')).toContainText(
    'Debt data could not be read'
  );
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.debt.v1'))).toBe(raw);
});

for (const theme of ['light', 'dark']) {
  test('Debt is accessible at desktop and phone widths in ' + theme, async ({ page }, testInfo) => {
    await page.addInitScript(value => localStorage.setItem('mizan.preview.theme.v1', value), theme);
    await page.goto('/dashboard');
    await openDebt(page);
    await addDebt(page, 'Received payment', '', '500');
    await recordPayment(page, 'Received payment', 'Receive payment', '150');
    await addDebt(page, 'Borrowed balance', '45');
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width === 1440 || width === 390) {
        expect(
          (
            await new AxeBuilder({ page })
              .include('#debt')
              .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
              .analyze()
          ).violations
        ).toEqual([]);
        await page.screenshot({
          path: testInfo.outputPath('debt-' + theme + '-' + width + '.png'),
          fullPage: true,
        });
      }
    }
  });
}
