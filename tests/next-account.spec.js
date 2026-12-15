const fs = require('fs');
const { MongoClient } = require('mongodb');
const { AxeBuilder } = require('@axe-core/playwright');
const { test, expect, markWelcomeSeen } = require('./fixtures');

// GAP-002: Settings → Account offers "Change password" and "Delete account".
test.use({ storageState: { cookies: [], origins: [] } });
const password = 'first-password-123';
const newPassword = 'second-password-456';
const uniqueEmail = label =>
  `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@mizan.test`;

function mongoUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  const line =
    fs.existsSync('.env.local') &&
    fs
      .readFileSync('.env.local', 'utf8')
      .split(/\r?\n/)
      .find(row => row.startsWith('MONGODB_URI='));
  if (!line) throw new Error('MONGODB_URI is not set (shell or .env.local).');
  return line.slice('MONGODB_URI='.length).trim();
}
let client;
test.beforeAll(async () => {
  client = await new MongoClient(mongoUri()).connect();
});
test.afterAll(async () => {
  await client?.close();
});
const db = () => client.db(process.env.MONGODB_DB_TEST || 'mizan_test');

async function signUp(context, baseURL, email) {
  const response = await context.request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL },
    data: { name: 'Account Tester', email, password },
  });
  expect(response.ok()).toBe(true);
  await markWelcomeSeen(context.request, baseURL);
  return (await response.json()).user.id;
}
const signIn = (request, baseURL, email, secret) =>
  request.post('/api/auth/sign-in/email', {
    headers: { origin: baseURL },
    data: { email, password: secret },
  });
const session = async request =>
  (await (await request.get('/api/auth/get-session')).json())?.user ?? null;

async function openSettings(page) {
  await page.goto('/dashboard?view=settings');
  await expect(page.getByRole('heading', { name: 'Make it yours' })).toBeVisible();
}

test('change password checks the current one, signs out other devices and keeps this one', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const email = uniqueEmail('change');
  await signUp(context, baseURL, email);
  const other = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  expect((await signIn(other.request, baseURL, email, password)).ok()).toBe(true);

  await openSettings(page);
  await page.getByRole('button', { name: 'Change password' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change password' });
  await expect(dialog.getByLabel('Current password')).toBeFocused();
  await dialog.getByRole('button', { name: 'Change password' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Enter current password');
  await expect(dialog.getByLabel('Current password')).toBeFocused();
  await dialog.getByLabel('Current password').fill('not-the-password');
  await dialog.getByLabel('New password').fill('short');
  await dialog.getByRole('button', { name: 'Change password' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    'Use 8 or more characters for the new password'
  );
  await dialog.getByLabel('New password').fill(newPassword);
  await dialog.getByRole('button', { name: 'Change password' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('That password is not correct.');
  expect(
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
      .then(report => report.violations)
  ).toEqual([]);

  await dialog.getByLabel('Current password').fill(password);
  await dialog.getByRole('button', { name: 'Change password' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Password changed. Other devices were signed out.' })
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);

  expect(await session(page.request)).not.toBeNull(); // this device stays signed in
  expect(await session(other.request)).toBeNull(); // the other device is signed out
  expect((await signIn(other.request, baseURL, email, password)).status()).toBe(401);
  expect((await signIn(other.request, baseURL, email, newPassword)).ok()).toBe(true);
  await other.close();
});

test('delete account needs the password and removes the account and its planner data', async ({
  page,
  context,
  baseURL,
}) => {
  const email = uniqueEmail('delete');
  const userId = await signUp(context, baseURL, email);
  const save = await context.request.put('/api/planner', {
    headers: { origin: baseURL },
    data: { key: 'mizan.preview.plan.v1', value: '{"tasks":[]}', baseVersion: 0 },
  });
  expect(save.status()).toBe(200);
  // The plan and the welcome record (marked seen when the account was made).
  expect(await db().collection('planner_sections').countDocuments({ userId })).toBe(2);

  // The server refuses a delete without the password, even with a fresh sign-in.
  expect(
    (
      await context.request.post('/api/auth/delete-user', {
        headers: { origin: baseURL },
        data: {},
      })
    ).status()
  ).toBe(400);
  expect(
    (
      await context.request.post('/api/auth/delete-user', {
        headers: { origin: baseURL },
        data: { password: '' },
      })
    ).status()
  ).toBe(400);

  await openSettings(page);
  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Enter your password to delete your account');
  await dialog.getByLabel('Password').fill('not-the-password');
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('That password is not correct.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await session(page.request)).not.toBeNull();

  await page.getByRole('button', { name: 'Delete account' }).click();
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();

  expect(await session(page.request)).toBeNull();
  expect((await signIn(page.request, baseURL, email, password)).status()).toBe(401);
  expect(await db().collection('user').countDocuments({ email })).toBe(0);
  expect(await db().collection('account').countDocuments({ userId })).toBe(0);
  expect(await db().collection('session').countDocuments({ userId })).toBe(0);
  expect(await db().collection('planner_sections').countDocuments({ userId })).toBe(0);
  // Only the theme and an empty "no account" sync record remain in this browser.
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter(
        key =>
          key.startsWith('mizan.') && !['mizan.preview.theme.v1', 'mizan.sync.v1'].includes(key)
      )
    )
  ).toEqual([]);
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('mizan.sync.v1')))).toEqual({
    userId: '',
    sections: {},
  });
});
