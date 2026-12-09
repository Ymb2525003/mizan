const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

// Signed-out visitor.
test.use({ storageState: { cookies: [], origins: [] } });

test('sign-in passes automated accessibility checks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();

  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  await test.info().attach('axe-report', {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json'
  });
  expect(report.violations).toEqual([]);
});
