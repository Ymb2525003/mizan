const { test, expect } = require('@playwright/test');
const { encode } = require('next-auth/jwt');

const cookieName = 'next-auth.session-token';

async function addSession(context, baseURL, { maxAge = 3600 } = {}) {
  const value = await encode({
    secret: process.env.MIZAN_TEST_SESSION_SECRET,
    token: { sub: 'google-account-fixture', name: 'Mizan Test User' },
    maxAge,
  });
  await context.addCookies([{ name: cookieName, value, url: baseURL, httpOnly: true }]);
}

test('requires a session even when the preview flag is present', async ({ page }) => {
  await page.goto('/dashboard?view=expenses');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open planner preview' })).toHaveCount(0);
  await expect(page.getByLabel('Email address')).toHaveCount(0);
  const providers = await (await page.request.get('/api/auth/providers')).json();
  expect(Object.keys(providers)).toEqual(['google']);
});

test('shows a recoverable sign-in error', async ({ page }) => {
  await page.goto('/?error=AccessDenied');
  const error = page.getByText('Google sign-in could not be completed. Try again.', { exact: true });
  await expect(error).toBeVisible();
  await expect(error).toHaveAttribute('role', 'alert');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
});

test('rejects an expired session', async ({ page, context, baseURL }) => {
  await addSession(context, baseURL, { maxAge: -120 });
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/');
});

test('requires CSRF protection to sign out', async ({ page, context, baseURL }) => {
  await addSession(context, baseURL);
  const response = await page.request.post('/api/auth/signout', { form: {}, maxRedirects: 0 });
  expect(response.status()).toBe(302);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Your Mizan account' })).toBeVisible();
});

test('shows the signed-in account, keeps preview records private, and signs out', async ({ page, context, baseURL }) => {
  await addSession(context, baseURL);
  await page.goto('/');
  await expect(page).toHaveURL('/dashboard');
  await page.evaluate(() => localStorage.setItem('mizan.preview.plan.v1', 'existing preview data'));
  await page.reload();
  await expect(page.getByText('Signed in as Mizan Test User.')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Planner navigation' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  expect((await context.cookies()).some(cookie => cookie.name === cookieName)).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).toBe('existing preview data');
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/');
});
