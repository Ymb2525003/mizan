const { test, expect, WELCOME_SEEN } = require('./fixtures');

// Milestone 006: planner data is saved to the signed-in account in MongoDB.
const PLAN_KEY = 'mizan.preview.plan.v1';
const SETTINGS_KEY = 'mizan.preview.settings.v1';
const isSave = response =>
  response.url().endsWith('/api/planner') && response.request().method() === 'PUT';

async function addQuickTask(page, title) {
  await page.goto('/dashboard?view=tasks');
  const saved = page.waitForResponse(
    response => isSave(response) && response.request().postDataJSON().key === PLAN_KEY
  );
  const input = page.getByRole('textbox', { name: 'Add a task' });
  await input.fill(title);
  await input.press('Enter');
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  expect((await saved).status()).toBe(200);
}

async function accountSections(request) {
  const response = await request.get('/api/planner');
  expect(response.status()).toBe(200);
  return (await response.json()).sections;
}

test('a task saved on one device opens on another device of the same account', async ({
  page,
  context,
  browser,
}) => {
  await addQuickTask(page, 'Pay rent from laptop');
  // A second browser with the same sign-in but no planner data of its own (another device).
  const otherDevice = await browser.newContext({
    storageState: { cookies: await context.cookies(), origins: [] },
  });
  const phone = await otherDevice.newPage();
  await phone.goto('/dashboard?view=tasks');
  await expect(phone.getByText('Pay rent from laptop', { exact: true })).toBeVisible();
  await expect(phone.locator('.sync-notice')).toHaveCount(0);
  await otherDevice.close();
});

test("accounts never see each other's planner data, also in the same browser", async ({
  page,
  context,
  baseURL,
}) => {
  await addQuickTask(page, 'Private task of account A');
  // Sign out: the browser copy of account A is removed once it is saved.
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  expect(await page.evaluate(key => localStorage.getItem(key), PLAN_KEY)).toBeNull();

  const response = await context.request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL },
    data: {
      name: 'Account B',
      email: `b-${Date.now()}-${Math.random().toString(36).slice(2)}@mizan.test`,
      password: 'playwright-password-123',
    },
  });
  expect(response.ok()).toBeTruthy();
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByText('Tasks keep track of what you need to do and when.')).toBeVisible();
  await expect(page.getByText('Private task of account A')).toHaveCount(0);
  expect(JSON.stringify(await accountSections(context.request))).not.toContain(
    'Private task of account A'
  );
});

test("switching accounts without sign-out still clears the other account's copy", async ({
  page,
  context,
  baseURL,
}) => {
  await addQuickTask(page, 'Left behind by account A');
  // A new sign-in replaces the cookie directly (for example after the session expired).
  await context.request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL },
    data: {
      name: 'Account C',
      email: `c-${Date.now()}-${Math.random().toString(36).slice(2)}@mizan.test`,
      password: 'playwright-password-123',
    },
  });
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByText('Tasks keep track of what you need to do and when.')).toBeVisible();
  await expect(page.getByText('Left behind by account A')).toHaveCount(0);
});

test('after sign-out, a planner written back by another open tab is not imported into the next account', async ({
  page,
  baseURL,
}) => {
  await addQuickTask(page, 'Belongs to the first account');
  const stale = await page.evaluate(key => localStorage.getItem(key), PLAN_KEY);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  // Another tab still open on the old planner saves its copy back into this browser.
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [PLAN_KEY, stale]);
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Name').fill('Second Person');
  await page.getByLabel('Email address').fill(`second-${Date.now()}@mizan.test`);
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('second-password-123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByRole('textbox', { name: 'Add a task' })).toBeVisible();
  await expect(page.getByText('Belongs to the first account')).toHaveCount(0);
  expect(JSON.stringify(await accountSections(page.request))).not.toContain(
    'Belongs to the first account'
  );
});

test('existing browser data is imported into the account once', async ({ page, context }) => {
  const settings = JSON.stringify({
    name: 'Yas',
    greeting: 'Yas',
    location: 'Kuala Lumpur',
    currency: 'MYR',
    weekStart: 'monday',
  });
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem('mizan.sync.v1')) localStorage.setItem(key, value);
    },
    [SETTINGS_KEY, settings]
  );
  const saved = page.waitForResponse(
    response => isSave(response) && response.request().postDataJSON().key === SETTINGS_KEY
  );
  await page.goto('/dashboard');
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Moved 1 planner section from this browser into your account.' })
  ).toBeVisible();
  expect((await saved).status()).toBe(200);
  expect((await accountSections(context.request))[SETTINGS_KEY].value).toBe(settings);
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('.sync-notice')).toHaveCount(0);
  // Second visit: nothing more to import.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.sync-notice')).toHaveCount(0);
});

test('when the account already has data, a different browser copy is kept as a backup', async ({
  page,
  context,
  baseURL,
}) => {
  const account = JSON.stringify({
    name: 'From account',
    greeting: '',
    location: '',
    currency: 'USD',
    weekStart: 'monday',
  });
  const browserCopy = JSON.stringify({
    name: 'From old browser',
    greeting: '',
    location: '',
    currency: 'USD',
    weekStart: 'monday',
  });
  const put = await context.request.put('/api/planner', {
    headers: { origin: baseURL },
    data: { key: SETTINGS_KEY, value: account, baseVersion: 0 },
  });
  expect(put.status()).toBe(200);
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem('mizan.sync.v1')) localStorage.setItem(key, value);
    },
    [SETTINGS_KEY, browserCopy]
  );
  await page.goto('/dashboard?view=settings');
  await expect(
    page.getByRole('status').filter({ hasText: 'the browser copy was kept' })
  ).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), SETTINGS_KEY)).toBe(account);
  const backup = JSON.parse(
    await page.evaluate(() => localStorage.getItem('mizan.sync.backup.v1'))
  );
  expect(backup[0].stores[SETTINGS_KEY]).toBe(browserCopy);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download browser copy' }).click();
  expect((await download).suggestedFilename()).toMatch(/^mizan-browser-copy-/);
  expect((await accountSections(context.request))[SETTINGS_KEY].value).toBe(account);
});

test('a change made while offline is sent on the next visit', async ({ page, context }) => {
  await addQuickTask(page, 'Saved while online');
  await page.route('**/api/planner', route => route.abort());
  const input = page.getByRole('textbox', { name: 'Add a task' });
  await input.fill('Written while offline');
  await input.press('Enter');
  await expect(
    page.getByRole('status').filter({ hasText: 'Not saved to your account yet' })
  ).toBeVisible();
  expect(JSON.stringify(await accountSections(context.request))).not.toContain(
    'Written while offline'
  );
  await page.unroute('**/api/planner');
  await page.reload();
  // What the person sees: the change is still there, no warning, and the account receives it.
  // (On a slow server a save cut off by the reload can arrive first; that is also correct, ENV-010.)
  await expect(page.getByText('Written while offline', { exact: true })).toBeVisible();
  await expect
    .poll(async () => JSON.stringify(await accountSections(context.request)))
    .toContain('Written while offline');
  await expect(page.locator('.sync-notice')).toHaveCount(0);
});

// BUG-038: the server stores a save but the browser never hears back (reload, dropped connection).
async function loseTheAnswerToOneSave(page, request, lost, after) {
  await addQuickTask(page, 'Saved before the drop');
  let first = true;
  await page.route('**/api/planner', async route => {
    if (route.request().method() !== 'PUT') return route.continue();
    if (first) {
      first = false;
      await route.fetch();
    } // reaches the server, the answer is lost
    return route.abort();
  });
  const input = page.getByRole('textbox', { name: 'Add a task' });
  await input.fill(lost);
  await input.press('Enter');
  await expect.poll(async () => JSON.stringify(await accountSections(request))).toContain(lost);
  await expect(
    page.getByRole('status').filter({ hasText: 'Not saved to your account yet' })
  ).toBeVisible();
  await input.fill(after);
  await input.press('Enter');
  await expect(page.getByText(after, { exact: true })).toBeVisible();
  await page.unroute('**/api/planner');
}

test('a reload after a save whose answer was lost keeps every change', async ({
  page,
  context,
}) => {
  await loseTheAnswerToOneSave(
    page,
    context.request,
    'Stored but unanswered',
    'Written after the drop'
  );
  await page.reload();
  for (const title of ['Saved before the drop', 'Stored but unanswered', 'Written after the drop'])
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(page.locator('.sync-notice')).toHaveCount(0);
  await expect
    .poll(async () => JSON.stringify(await accountSections(context.request)))
    .toContain('Written after the drop');
  expect(await page.evaluate(() => localStorage.getItem('mizan.sync.backup.v1'))).toBeNull();
});

test('a save whose answer was lost is not mistaken for another device', async ({
  page,
  context,
}) => {
  await loseTheAnswerToOneSave(
    page,
    context.request,
    'Stored without answer',
    'Added once back online'
  );
  await expect
    .poll(async () => JSON.stringify(await accountSections(context.request)))
    .toContain('Added once back online');
  await expect(
    page.getByRole('alert').filter({ hasText: 'changed on another device' })
  ).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Not saved' })).toHaveCount(0);
});

test('a newer change from another device is not overwritten', async ({
  page,
  context,
  baseURL,
}) => {
  await addQuickTask(page, 'First version');
  const { version, value } = (await accountSections(context.request))[PLAN_KEY];
  // Another device saves a newer copy.
  const newer = value.replace('First version', 'Edited on phone');
  expect(
    (
      await context.request.put('/api/planner', {
        headers: { origin: baseURL },
        data: { key: PLAN_KEY, value: newer, baseVersion: version },
      })
    ).status()
  ).toBe(200);
  // This tab, still on the old copy, makes its own change.
  const input = page.getByRole('textbox', { name: 'Add a task' });
  await input.fill('Added on laptop');
  await input.press('Enter');
  await expect(
    page.getByRole('alert').filter({ hasText: 'changed on another device' })
  ).toBeVisible();
  expect((await accountSections(context.request))[PLAN_KEY].value).toBe(newer);
  // Reload: the newer account copy wins and the laptop copy is kept as a backup.
  await page.reload();
  await expect(page.getByText('Edited on phone', { exact: true })).toBeVisible();
  const backup = JSON.parse(
    await page.evaluate(() => localStorage.getItem('mizan.sync.backup.v1'))
  );
  expect(backup[0].stores[PLAN_KEY]).toContain('Added on laptop');
});

test('a full account keeps the change in the browser and says so', async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByRole('textbox', { name: 'Add a task' })).toBeVisible();
  // Fill the account to exactly 5 million characters from elsewhere (not loaded into this page).
  const jsonText = length => JSON.stringify('x'.repeat(length - 2));
  for (const [key, length] of [
    ['mizan.preview.events.v1', 2_000_000],
    ['mizan.preview.debt.v1', 2_000_000],
    // The test account already holds the welcome record (tests/fixtures.js).
    ['mizan.preview.reviews.v1', 1_000_000 - WELCOME_SEEN.length],
  ]) {
    const response = await context.request.put('/api/planner', {
      headers: { origin: baseURL },
      data: { key, value: jsonText(length), baseVersion: 0 },
    });
    expect(response.status()).toBe(200);
  }
  const refused = page.waitForResponse(
    response => isSave(response) && response.request().postDataJSON().key === PLAN_KEY
  );
  const input = page.getByRole('textbox', { name: 'Add a task' });
  await input.fill('Task while the account is full');
  await input.press('Enter');
  const answer = await refused;
  expect(answer.status()).toBe(413);
  expect(await answer.json()).toMatchObject({ full: true });
  await expect(page.getByRole('alert').filter({ hasText: 'Your account is full' })).toBeVisible();
  // Kept in this browser, not in the account.
  expect(await page.evaluate(key => localStorage.getItem(key), PLAN_KEY)).toContain(
    'Task while the account is full'
  );
  expect((await accountSections(context.request))[PLAN_KEY]).toBeUndefined();
});

test('the planner data API checks sign-in, site, section and version', async ({
  context,
  baseURL,
  playwright,
}) => {
  const headers = { origin: baseURL };
  expect(
    (
      await context.request.put('/api/planner', {
        headers,
        data: { key: 'mizan.other', value: '{}', baseVersion: 0 },
      })
    ).status()
  ).toBe(400);
  expect(
    (
      await context.request.put('/api/planner', {
        headers,
        data: { key: PLAN_KEY, value: 5, baseVersion: 0 },
      })
    ).status()
  ).toBe(400);
  expect(
    (
      await context.request.put('/api/planner', {
        headers,
        data: { key: PLAN_KEY, value: '{}', baseVersion: -1 },
      })
    ).status()
  ).toBe(400);
  expect(
    (
      await context.request.put('/api/planner', {
        headers: { origin: 'https://evil.example' },
        data: { key: PLAN_KEY, value: '{}', baseVersion: 0 },
      })
    ).status()
  ).toBe(403);
  expect(
    (
      await context.request.put('/api/planner', {
        headers,
        data: { key: PLAN_KEY, value: 'x'.repeat(2_000_001), baseVersion: 0 },
      })
    ).status()
  ).toBe(413);
  expect(
    (
      await context.request.put('/api/planner', {
        headers,
        data: { key: PLAN_KEY, value: '{"a":1}', baseVersion: 0 },
      })
    ).status()
  ).toBe(200);
  const stale = await context.request.put('/api/planner', {
    headers,
    data: { key: PLAN_KEY, value: '{"a":2}', baseVersion: 0 },
  });
  expect(stale.status()).toBe(409);
  expect((await stale.json()).current).toEqual({ value: '{"a":1}', version: 1 });
  const signedOut = await playwright.request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  expect((await signedOut.get('/api/planner')).status()).toBe(401);
  expect(
    (
      await signedOut.put('/api/planner', {
        headers,
        data: { key: PLAN_KEY, value: '{}', baseVersion: 0 },
      })
    ).status()
  ).toBe(401);
  await signedOut.dispose();
});
