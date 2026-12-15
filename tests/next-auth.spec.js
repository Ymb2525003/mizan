const { test, expect } = require('./fixtures');

// Real sign-in (milestone 005). Each test starts signed out and makes its own account.
test.use({ storageState: { cookies: [], origins: [] } });
const uniqueEmail = label =>
  `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@mizan.test`;
const password = 'correct-horse-battery';

async function createAccount(page, email, name = 'Test Person') {
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  // A new account starts with the welcome cards (milestone 011).
  await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click();
}

test('the planner is closed to signed-out visitors', async ({ page, request }) => {
  for (const path of ['/dashboard', '/dashboard?view=settings']) {
    await page.goto(path);
    await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
    await expect(page.getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();
  }
  // Without a cookie the server returns a redirect, not the planner HTML.
  const response = await request.get('/dashboard', { maxRedirects: 0 });
  expect(response.status()).toBeGreaterThanOrEqual(300);
  expect(response.status()).toBeLessThan(400);
  const session = await request.get('/api/auth/get-session');
  expect(await session.json()).toBeNull();
});

test('a forged session cookie does not open the planner', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'better-auth.session_token', value: 'forged.value', url: baseURL },
  ]);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
});

test('create an account, sign out, and sign back in', async ({ page }) => {
  const email = uniqueEmail('new');
  await createAccount(page, email, 'Amina Khan');
  const sidebar = page.locator('.sidebar-bottom');
  await expect(sidebar).toContainText('Amina Khan');
  await expect(sidebar).toContainText(email);
  // Signed in: the start page sends you on to the planner.
  await page.goto('/');
  await expect(page).toHaveURL(/\/dashboard$/);

  await sidebar.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);

  await page.getByLabel('Email address').fill(email);
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('.sidebar-bottom')).toContainText(email);
});

test('wrong password and unknown email are refused with the same message', async ({ page }) => {
  const email = uniqueEmail('wrong');
  await createAccount(page, email);
  await page.context().clearCookies();
  for (const [tryEmail, tryPassword] of [
    [email, 'not-the-password'],
    [uniqueEmail('nobody'), password],
  ]) {
    await page.goto('/');
    await page.getByLabel('Email address').fill(tryEmail);
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill(tryPassword);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.locator('.form-error')).toHaveText('Email or password is incorrect.');
    await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  }
});

test('one account per email, and short passwords are refused', async ({
  page,
  request,
  baseURL,
}) => {
  const email = uniqueEmail('dup');
  await createAccount(page, email);
  await page.context().clearCookies();
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Name').fill('Someone Else');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Password must be at least 8 characters.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('.form-error')).toContainText('already exists');
  // The server enforces the length rule too, not just the form.
  const direct = await request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL },
    data: { name: 'X', email: uniqueEmail('short'), password: 'short' },
  });
  expect(direct.ok()).toBeFalsy();
});

test('requests from another site are refused', async ({ request }) => {
  const response = await request.post('/api/auth/sign-in/email', {
    headers: { origin: 'https://evil.example' },
    data: { email: 'a@b.co', password },
  });
  expect(response.status()).toBe(403);
});

test('a form mistake moves focus to the first field to fix', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('#email')).toBeFocused();
  await page.locator('#email').fill('someone@example.com');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('#password')).toBeFocused();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('#name')).toBeFocused();
});
