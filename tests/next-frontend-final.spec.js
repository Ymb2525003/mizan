const { test, expect } = require('./fixtures');
const fs = require('fs');
const path = require('path');

test('unknown ?view= opens the nearest area and replaces the bad address', async ({ page }) => {
  await page.goto('/dashboard?view=screen');
  await expect(page).toHaveURL(/\/dashboard\?view=screen-time$/);
  await expect(page.getByRole('button', { name: 'Screen time' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await page.goto('/dashboard?view=expenses');
  await expect(page).toHaveURL(/\/dashboard\?view=finance$/);
  await page.goto('/dashboard?view=nonsense');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
});

test('settings page hydrates without a mismatch', async ({ page }) => {
  const errors = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/dashboard?view=settings');
  const currency = page.getByRole('combobox', { name: 'Currency' });
  await expect(currency).toHaveValue('MYR');
  await expect(currency.locator('option[value="MYR"]')).toHaveText(/MYR · Malaysian Ringgit/);
  await expect(page.locator('option[value="SLE"]')).toHaveCount(1);
  await expect(page.locator('option[value="SLL"]')).toHaveCount(1);
  expect(errors.filter(text => /hydrat|did not match|server rendered/i.test(text))).toEqual([]);
});

test('dialogs are modal, named, trap focus, close on Escape and return focus', async ({ page }) => {
  await page.goto('/dashboard?view=tasks');
  const opener = page.getByRole('button', { name: 'New task', exact: true });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Add task' });
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('phone All areas sheet is a focus-trapped modal that returns focus to More', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  const more = page
    .getByRole('navigation', { name: 'Mobile planner navigation' })
    .getByRole('button', { name: 'More' });
  await more.click();
  const sheet = page.getByRole('dialog', { name: 'All areas' });
  await expect(sheet).toHaveAttribute('aria-modal', 'true');
  expect(
    await sheet.evaluate(
      element => element instanceof HTMLDialogElement && element.matches(':modal')
    )
  ).toBe(true);
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press('Tab');
    expect(await sheet.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(more).toBeFocused();
});

// The expense ledger stacks into rows on phones instead of scrolling (BUG-054).
for (const [view, region] of [['habits', '.habit-scroll']]) {
  test(`${view} table scrolls inside its own box at 390px with a visible cue`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard?view=' + view);
    const box = page.locator(region).first();
    await expect(box).toBeVisible();
    expect(await box.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
    expect(await box.evaluate(element => getComputedStyle(element, '::before').content)).toContain(
      'Swipe sideways'
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390
    );
  });
}

test('dead editor files are gone', () => {
  for (const file of ['task-editor.tsx', 'calendar-editor.tsx', 'habit-editor.tsx']) {
    expect(fs.existsSync(path.join(__dirname, '..', 'app', 'dashboard', '_components', file))).toBe(
      false
    );
  }
});
