const fs = require('fs');
const { MongoClient } = require('mongodb');
const { AxeBuilder } = require('@axe-core/playwright');
const { test, expect } = require('./fixtures');

// Milestone 009: "Forgot password?" emails a one-time link. In tests the server writes emails to
// the mail_outbox collection (MIZAN_MAIL_OUTBOX=database), so they are read from there.
test.use({ storageState: { cookies: [], origins: [] } });
const uniqueEmail = label =>
  `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@mizan.test`;
const oldPassword = 'first-password-123';
const newPassword = 'second-password-456';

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
const outbox = () =>
  client.db(process.env.MONGODB_DB_TEST || 'mizan_test').collection('mail_outbox');

async function latestMail(to) {
  let mail = null;
  await expect
    .poll(
      async () => (mail = await outbox().find({ to }).sort({ createdAt: -1 }).limit(1).next()),
      { timeout: 10_000 }
    )
    .not.toBeNull();
  return mail;
}
const resetLink = mail => mail.text.match(/https?:\/\/\S+\/reset-password\/\S+/)[0];

async function createAccount(request, baseURL, email, name = 'Reset Tester') {
  const response = await request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL },
    data: { name, email, password: oldPassword },
  });
  expect(response.ok()).toBeTruthy();
}
async function askForLink(page, email) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a new password.' })).toBeVisible();
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText(
    `If an account uses ${email}, a reset link is on its way.`
  );
}
async function signIn(page, email, password) {
  await page.goto('/');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('forgot password: email link, new password, old one stops working, other devices signed out', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const email = uniqueEmail('reset');
  await createAccount(request, baseURL, email);
  // Another device that is signed in before the reset.
  const otherDevice = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const other = await otherDevice.newPage();
  await signIn(other, email, oldPassword);
  await expect(other).toHaveURL(/\/dashboard$/);

  await askForLink(page, email);
  const mail = await latestMail(email);
  expect(mail.subject).toBe('Reset your Mizan password');
  await page.goto(resetLink(mail));
  await expect(page).toHaveURL(/\/reset-password\?token=/);
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(report.violations).toEqual([]);

  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByText('New password is required.')).toBeVisible();
  await page.getByLabel('New password').fill('short');
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByText('Password must be at least 8 characters.')).toBeVisible();
  await page.getByLabel('New password').fill(newPassword);
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByRole('status')).toContainText('Your password is changed.');

  // The other device was signed out by the reset.
  await other.goto('/dashboard');
  await expect(other).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  await otherDevice.close();

  await signIn(page, email, oldPassword);
  await expect(page.locator('.form-error')).toHaveText('Email or password is incorrect.');
  await signIn(page, email, newPassword);
  await expect(page).toHaveURL(/\/dashboard$/);

  // The link works only once.
  await page.context().clearCookies();
  await page.goto(resetLink(mail));
  await expect(page).toHaveURL(/\/reset-password\?error=INVALID_TOKEN/);
  await expect(page.locator('.form-error')).toContainText(
    'This link has expired or was already used.'
  );
  await expect(page.getByLabel('New password')).toHaveCount(0);
});

test('an unknown email gets the same answer and no email is sent', async ({ page }) => {
  const email = uniqueEmail('nobody');
  await askForLink(page, email);
  await page.waitForTimeout(500);
  expect(await outbox().countDocuments({ to: email })).toBe(0);
  // Back to sign in.
  await page.getByRole('button', { name: 'Back to sign in' }).click();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

test('a made-up or missing token cannot change a password', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(page.locator('.form-error')).toContainText(
    'This link has expired or was already used.'
  );
  await expect(page.getByLabel('New password')).toHaveCount(0);

  await page.goto('/reset-password?token=not-a-real-token');
  await page.getByLabel('New password').fill(newPassword);
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.locator('.form-error')).toContainText(
    'This link has expired or was already used.'
  );
});

test('the reset email escapes the name and checks the form first', async ({
  page,
  request,
  baseURL,
}) => {
  const email = uniqueEmail('escape');
  await createAccount(request, baseURL, email, '<b>Bold</b> & Co');
  await page.goto('/');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Email address is required.')).toBeVisible();
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  const mail = await latestMail(email);
  expect(mail.html).toContain('Hi &lt;b&gt;Bold&lt;/b&gt; &amp; Co,');
  expect(mail.html).not.toContain('<b>Bold</b>');
});
