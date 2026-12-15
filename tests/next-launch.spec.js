const { test, expect } = require('./fixtures');
const { AxeBuilder } = require('@axe-core/playwright');

// Launch fixes: branded 404, phone-landscape navigation (BUG-042), expense card layout (BUG-041).

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('an unknown address shows the Mizan 404 page with a way back', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response.status()).toBe(404);
    await expect(page).toHaveTitle('Page not found · Mizan');
    await expect(page.locator('h1')).toHaveText('This page doesn’t exist.');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Open Mizan' })).toBeFocused();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations
    ).toEqual([]);
    await page.getByRole('link', { name: 'Open Mizan' }).click();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  });
});

test('a phone held sideways gets the phone tab bar instead of the side menu', async ({
  page: desktop,
  context,
  browser,
}) => {
  // A short desktop window keeps the side menu; only touch screens switch.
  await desktop.setViewportSize({ width: 1000, height: 480 });
  await desktop.goto('/dashboard?view=tasks');
  await expect(desktop.locator('.dashboard-sidebar')).toBeVisible();
  const phone = await browser.newContext({
    storageState: await context.storageState(),
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await phone.newPage();
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByRole('navigation', { name: 'Mobile planner navigation' })).toBeVisible();
  await expect(page.locator('.dashboard-sidebar')).toBeHidden();
  const main = await page.locator('.dashboard-content').boundingBox();
  expect(main.x).toBe(0);
  expect(main.width).toBeGreaterThan(800);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  // A tablet held sideways keeps the side menu.
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('.dashboard-sidebar')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Mobile planner navigation' })).toBeHidden();
  await phone.close();
});

test('every expense category card keeps its name and buttons on one line', async ({ page }) => {
  for (const width of [1024, 1180, 1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/dashboard?view=finance');
    const cards = page.locator('.finance-category');
    await expect(cards.first()).toBeVisible();
    for (const card of await cards.all()) {
      const name = await card.locator('.finance-category-filter').boundingBox();
      const edit = await card.getByRole('button', { name: /^Edit/ }).boundingBox();
      expect(
        Math.abs(name.y + name.height / 2 - (edit.y + edit.height / 2)),
        `card at ${width}px`
      ).toBeLessThan(6);
    }
  }
});
