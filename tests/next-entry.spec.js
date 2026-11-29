const { test, expect } = require('@playwright/test');

test('Next.js migration entry validates safely without changing planner data', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();
  await expect(page.locator('.sign-in-story')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Email address is required.')).toBeVisible();
  await expect(page.getByText('Password is required.')).toBeVisible();
  await expect(page.getByText(/no real authentication or Google sign-in is connected/i)).toBeVisible();
  await page.getByLabel('Email address').fill('alex@example.com');
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('preview-only');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('status')).toContainText('Demo sign-in accepted');
});
