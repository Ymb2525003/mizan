const { test, expect } = require('./fixtures');

test.use({ storageState: { cookies: [], origins: [] } });

test('sign-in checks the form before asking the server', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();
  await expect(page.locator('.sign-in-story')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Email address is required.')).toBeVisible();
  await expect(page.getByText('Password is required.')).toBeVisible();
  await page.getByLabel('Email address').fill('not-an-email');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await expect(page.getByText(/saved to your account/i)).toBeVisible();
  // No demo shortcut into the planner is left.
  await expect(page.getByRole('link', { name: /open planner preview/i })).toHaveCount(0);
});

// On phones the sign-in form starts on the first screen: no scrolling to find the email box.
for (const [width, height, inView] of [
  [390, 844, '.sign-in-submit'],
  [375, 667, '#password'],
  [360, 640, '#password'],
]) {
  test(`at ${width}×${height} the sign-in form is visible without scrolling`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto('/');
    for (const selector of ['#email', inView]) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height);
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await context.close();
  });
}
