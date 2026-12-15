const { test, expect } = require('./fixtures');

async function openSpirituality(page) {
  await page.getByRole('button', { name: /^(Spirituality|Spirit)$/i }).click();
  await expect(page.getByRole('heading', { name: 'Spiritual rhythm' })).toBeVisible();
}

async function practiceDialog(page) {
  await page.getByRole('button', { name: /Add practice/ }).click();
  return page.getByRole('dialog', { name: 'Add practice' });
}

test('spirituality practices, Quran progress and sadaqah persist without touching legacy data', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.clock.setFixedTime(new Date(2026, 11, 2, 5));
  await page.goto('/dashboard');
  await openSpirituality(page);
  await expect(page.getByText('Prayer times unavailable')).toBeVisible();
  const practice = await practiceDialog(page);
  await practice.getByLabel('Practice name').fill('Fajr');
  await practice.getByLabel('Practice time (optional)').fill('05:48');
  await practice.getByLabel('Worship category').selectOption('Physical Worship');
  await practice.getByLabel('Counts as a prayer').check();
  await practice.getByRole('button', { name: 'Add practice', exact: true }).click();
  await expect(page.getByText('Fajr · 5:48 AM')).toBeVisible();
  await expect(page.getByText('In 48m')).toBeVisible();
  await page.getByLabel('Complete Fajr').check();
  await expect(page.getByText('1/1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'One page more' }).click();
  for (let index = 0; index < 3; index++)
    await page.getByRole('button', { name: 'Goal −1' }).click();
  await expect(page.getByText('Daily goal reached')).toBeVisible();
  await expect(page.getByText('Page 2 of 604')).toBeVisible();
  await page.getByLabel('Amount (optional)').fill('25');
  await page.getByLabel('Where or what (optional)').fill('Community food bank');
  await page.getByRole('button', { name: /Log good deed/ }).click();
  await expect(page.getByText('Community food bank', { exact: true })).toBeVisible();
  await page.reload();
  await openSpirituality(page);
  await expect(page.getByLabel('Complete Fajr')).toBeChecked();
  await expect(page.getByLabel('Quran pages today')).toHaveText('1');
  await page.clock.setFixedTime(new Date(2026, 11, 3, 9));
  await page.reload();
  await openSpirituality(page);
  await expect(page.getByLabel('Complete Fajr')).not.toBeChecked();
  await expect(page.getByText('Rest well')).toBeVisible();
  await expect(page.getByLabel('Quran pages today')).toHaveText('0');
  await expect(page.getByText('Page 2 of 604')).toBeVisible();
  await page.getByRole('button', { name: 'Goal +1' }).click();
  const data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mizan.preview.spirituality.v1'))
  );
  expect(data.practiceHistory['2026-12-02']).toEqual([data.practices[0].id]);
  expect(data.quran.history['2026-12-02']).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('malformed isolated spirituality data remains untouched', async ({ page }) => {
  const invalid = JSON.stringify({
    practiceDay: '2026-99-99',
    practices: [],
    quran: { today: 0, goal: 4, page: 1 },
    sadaqah: [],
  });
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.spirituality.v1', value),
    invalid
  );
  await page.goto('/dashboard');
  await openSpirituality(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Spirituality data could not be read' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /Add practice/ })).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))).toBe(
    invalid
  );
});

test('future-dated isolated sadaqah remains untouched', async ({ page }) => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const invalid = JSON.stringify({
    practiceDay: date,
    practices: [],
    quran: { today: 0, goal: 4, page: 1 },
    sadaqah: [{ id: 'future-entry', date, amount: 1, note: '' }],
  });
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.spirituality.v1', value),
    invalid
  );
  await page.goto('/dashboard');
  await openSpirituality(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Spirituality data could not be read' })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))).toBe(
    invalid
  );
});

test('a stale spirituality snapshot is not overwritten', async ({ page }) => {
  await page.goto('/dashboard');
  await openSpirituality(page);
  const practice = await practiceDialog(page);
  await practice.getByLabel('Practice name').fill('Stale practice');
  const today = await page.evaluate(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  const competing = JSON.stringify({
    practiceDay: today,
    practices: [],
    quran: { today: 0, goal: 4, page: 1 },
    sadaqah: [],
  });
  await page.evaluate(
    value => localStorage.setItem('mizan.preview.spirituality.v1', value),
    competing
  );
  await practice.getByRole('button', { name: 'Add practice', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Spirituality changed in another tab' })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))).toBe(
    competing
  );
});

test('spirituality controls fit on a phone and retain confirmed deletion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await openSpirituality(page);
  const practice = await practiceDialog(page);
  await practice.getByLabel('Practice name').fill('Phone prayer');
  await practice.getByRole('button', { name: 'Add practice', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Phone prayer' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByLabel('Complete Phone prayer')).toBeVisible();
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  }
});

test('spirituality rejects a missing sadaqah date and deletes an entry only after confirmation', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openSpirituality(page);
  const sadaqah = page.getByRole('region', { name: 'Sadaqah this week' });
  await page.getByLabel('Amount (optional)').fill('5');
  const date = sadaqah.getByLabel('Date for good deed');
  const current = await date.inputValue();
  await date.fill('');
  await page.getByRole('button', { name: /Log good deed/ }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Choose a date for the good deed' })
  ).toBeVisible();
  // Nothing was logged (an empty record may already exist, ENV-010).
  expect(
    JSON.parse(
      (await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))) ??
        '{"sadaqah":[]}'
    ).sadaqah
  ).toEqual([]);
  const tomorrow = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 1);
    return day.toLocaleDateString('en-CA');
  });
  await date.fill(tomorrow);
  await page.getByRole('button', { name: /Log good deed/ }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Choose a date for the good deed' })
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem('mizan.preview.spirituality.v1'))
  ).toBeNull();
  await date.fill(current);
  await page.getByRole('button', { name: /Log good deed/ }).click();
  await page.getByRole('button', { name: 'Delete good deed' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('No good deeds logged for this week.')).toBeVisible();
});

test('sadaqah opts into Expenses once and stays linked through edits and deletion', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.setFixedTime(new Date(2026, 11, 2, 19));
  await page.addInitScript(() => {
    localStorage.setItem('mizan.preview.theme.v1', 'light');
    localStorage.setItem(
      'mizan.preview.settings.v1',
      JSON.stringify({ name: 'Preview', greeting: 'Preview', location: 'Johor', currency: 'MYR' })
    );
  });
  await page.goto('/dashboard');
  await openSpirituality(page);
  await page.getByRole('button', { name: 'Prayer settings' }).click();
  await page.getByLabel('JAKIM zone (optional)').fill('JHR02');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/Spirituality · JAKIM zone JHR02 · Johor/i)).toBeVisible();
  const weekly = page.getByRole('region', { name: 'Sadaqah this week' });
  await weekly.getByLabel('Amount (optional)').fill('78');
  await weekly.getByLabel('Where or what (optional)').fill('Food pantry');
  await weekly.getByRole('switch', { name: 'Also record in finance ledger' }).check();
  await weekly.getByRole('button', { name: /Log good deed/ }).click();
  await weekly.getByLabel('Where or what (optional)').fill('Volunteer shift');
  await weekly.getByRole('button', { name: /Log good deed/ }).click();
  await expect(weekly.getByText('2 good deeds')).toBeVisible();
  await weekly.getByRole('button', { name: 'Previous week' }).click();
  await expect(weekly.getByText('Completed week')).toBeVisible();
  await expect(weekly.getByText('Food pantry', { exact: true })).toHaveCount(0);
  await weekly.getByRole('button', { name: 'Next week' }).click();
  await expect(weekly.getByText('Food pantry', { exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath('spirituality-light-desktop.png'),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: testInfo.outputPath('spirituality-light-phone.png'),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  const expenses = page.getByRole('button', { name: 'Expenses', exact: true });
  const ledger = page.getByRole('table', { name: /Expense ledger/ });
  await expenses.click();
  await expect(ledger.getByRole('row', { name: /Food pantry/ })).toHaveCount(1);
  await expect(ledger.getByText('Volunteer shift')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Monthly statistics' })).toContainText('78.00');
  await ledger.getByRole('button', { name: 'Manage in Spirituality' }).click();
  await weekly.getByRole('button', { name: 'Edit Food pantry' }).click();
  await weekly.getByLabel('Amount (optional)').fill('80.50');
  await weekly.getByRole('button', { name: 'Save good deed' }).click();
  await expenses.click();
  await expect(ledger.getByRole('row', { name: /Food pantry/ })).toContainText('80.50');
  await page.reload();
  await expenses.click();
  await expect(ledger.getByRole('row', { name: /Food pantry/ })).toHaveCount(1);
  await ledger.getByRole('button', { name: 'Manage in Spirituality' }).click();
  await weekly.getByRole('button', { name: 'Delete Food pantry' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm delete' }).click();
  await expenses.click();
  await expect(ledger.getByRole('row', { name: /Food pantry/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.finance.v1'))).toBeNull();
});

test('empty Add practice names the missing field inline instead of the browser bubble', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openSpirituality(page);
  const practice = await practiceDialog(page);
  await practice.getByRole('button', { name: 'Add practice', exact: true }).click();
  const name = practice.getByLabel('Practice name');
  await expect(practice.getByRole('alert')).toHaveText('Enter a practice name');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toBeFocused();
  expect(await name.evaluate(element => element.form.noValidate)).toBe(true);
  await name.fill('Dhikr');
  await expect(practice.getByRole('alert')).toHaveCount(0);
});

test('the good deed button sits under a good deed heading, not under Add practice', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openSpirituality(page);
  const sadaqah = page.getByRole('region', { name: 'Sadaqah this week' });
  const form = sadaqah.getByRole('form', { name: 'Log a good deed' });
  await expect(form.getByRole('heading', { name: 'Log a good deed' })).toBeVisible();
  await expect(form.getByRole('button', { name: /Log good deed/ })).toBeVisible();
  await expect(sadaqah.getByText(/Add practice/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Add practice/ })).toHaveCount(0);
});
