const { test, expect } = require('./fixtures');
const { AxeBuilder } = require('@axe-core/playwright');

// Milestone 011: welcome cards for new accounts, the NEW bar for existing ones.
test.use({ welcomeSeen: false });

const WELCOME_KEY = 'mizan.preview.welcome.v1';
const PLAN_KEY = 'mizan.preview.plan.v1';
const titles = [
  'Make room for what matters.',
  'Plan your day in seconds.',
  'Build habits that stick.',
  'Your whole life, in balance.',
  'Same planner on every device.',
];
const isWelcomeSave = response =>
  response.url().endsWith('/api/planner') &&
  response.request().method() === 'PUT' &&
  response.request().postDataJSON().key === WELCOME_KEY;

const welcome = page => page.getByRole('dialog', { name: titles[0] });
const card = (page, n) => page.getByRole('dialog').getByRole('heading', { name: titles[n] });

/** Gives the fresh test account a task, so it counts as an existing account. */
async function addAccountTask(request, baseURL) {
  const plan = {
    v: 1,
    tasks: [
      {
        id: 'qa-1',
        title: 'Existing task',
        date: '2026-12-15',
        time: '',
        tag: 'Work',
        description: '',
        done: false,
      },
    ],
    events: [],
    habits: [],
    avoidance: [],
  };
  const response = await request.put('/api/planner', {
    headers: { origin: baseURL },
    data: { key: PLAN_KEY, value: JSON.stringify(plan), baseVersion: 0 },
  });
  expect(response.ok()).toBeTruthy();
}

test('a new account sees the welcome cards once, on every device', async ({
  page,
  context,
  browser,
}) => {
  await page.goto('/dashboard?view=tasks');
  await expect(welcome(page)).toBeVisible();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('img', { name: 'Step 1 of 5' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Back' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Next' })).toBeFocused();

  // Next and Back.
  for (let n = 1; n < 5; n++) {
    await dialog.getByRole('button', { name: 'Next' }).click();
    await expect(card(page, n)).toBeVisible();
    await expect(dialog.getByRole('img', { name: `Step ${n + 1} of 5` })).toBeVisible();
  }
  await expect(dialog.getByRole('button', { name: 'Next' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(card(page, 3)).toBeVisible();

  // Arrow keys, and Escape is Skip.
  await page.keyboard.press('ArrowLeft');
  await expect(card(page, 2)).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(card(page, 4)).toBeVisible();
  await page.keyboard.press('ArrowRight'); // the last card stays
  await expect(card(page, 4)).toBeVisible();
  const saved = page.waitForResponse(isWelcomeSave);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // The cards end on Today.
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  expect((await saved).status()).toBe(200);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Add task' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Another device of the same account does not show them again either.
  const otherDevice = await browser.newContext({
    storageState: { cookies: await context.cookies(), origins: [] },
  });
  const phone = await otherDevice.newPage();
  await phone.goto('/dashboard');
  await expect(phone.getByRole('button', { name: 'Add task' })).toBeVisible();
  await expect(phone.getByRole('dialog')).toHaveCount(0);
  await otherDevice.close();
});

test('Skip and “Let’s start” close the cards; Replay welcome in Settings shows them again', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/dashboard?view=settings');
  const replay = page.getByRole('button', { name: 'Replay welcome' });
  await replay.click();
  await expect(welcome(page)).toBeVisible();
  for (let n = 1; n < 5; n++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Let’s start' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('#main-content')).toBeFocused();
});

test('on a phone the cards fill the screen and follow a swipe', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  const dialog = page.getByRole('dialog');
  await expect(card(page, 0)).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box.width).toBe(390);
  expect(box.height).toBe(844);
  await expect(dialog.getByRole('button', { name: 'Back' })).toBeHidden();

  const swipe = async (from, to) => {
    await page.mouse.move(from, 300);
    await page.mouse.down();
    await page.mouse.move(to, 305, { steps: 4 });
    await page.mouse.up();
  };
  await swipe(320, 80); // to the left: next card
  await expect(card(page, 1)).toBeVisible();
  await swipe(320, 80);
  await expect(card(page, 2)).toBeVisible();
  await swipe(80, 320); // to the right: back
  await expect(card(page, 1)).toBeVisible();
  // Tap targets are at least 44px.
  for (const name of ['Skip', 'Back', 'Next']) {
    const size = await dialog.getByRole('button', { name }).boundingBox();
    expect(size.height).toBeGreaterThanOrEqual(44);
    expect(size.width).toBeGreaterThanOrEqual(44);
  }
});

test('an existing account sees only the NEW bar; Show me starts the cards, × hides it for good', async ({
  page,
  context,
  baseURL,
}) => {
  await addAccountTask(context.request, baseURL);
  await page.goto('/dashboard');
  const bar = page.getByRole('region', { name: 'New in Mizan' });
  await expect(bar).toContainText('Take a 30-second tour of what Mizan can do.');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await bar.getByRole('button', { name: 'Show me' }).click();
  await expect(welcome(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(bar).toHaveCount(0);
});

test('× on the NEW bar dismisses it on every reload', async ({ page, context, baseURL }) => {
  await addAccountTask(context.request, baseURL);
  await page.goto('/dashboard');
  const bar = page.getByRole('region', { name: 'New in Mizan' });
  const saved = page.waitForResponse(isWelcomeSave);
  await bar.getByRole('button', { name: 'Dismiss' }).click();
  await expect(bar).toHaveCount(0);
  expect((await saved).status()).toBe(200);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Add task' })).toBeVisible();
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const theme of ['light', 'dark'])
  for (const [size, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['phone', { width: 390, height: 844 }],
  ])
    test(`the welcome cards pass axe in ${theme} mode on ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(
        value => localStorage.setItem('mizan.preview.theme.v1', value),
        theme
      );
      await page.goto('/dashboard');
      for (let n = 0; n < 5; n++) {
        await expect(card(page, n)).toBeVisible();
        await page.waitForTimeout(350); // let the slide-in finish before measuring colours
        const report = await new AxeBuilder({ page })
          .include('dialog')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(report.violations, titles[n]).toEqual([]);
        if (n < 4) await page.getByRole('button', { name: 'Next' }).click();
      }
    });

test('the NEW bar passes axe in light and dark mode', async ({ page, context, baseURL }) => {
  await addAccountTask(context.request, baseURL);
  for (const theme of ['light', 'dark']) {
    await page.addInitScript(value => localStorage.setItem('mizan.preview.theme.v1', value), theme);
    await page.goto('/dashboard');
    await expect(page.getByRole('region', { name: 'New in Mizan' })).toBeVisible();
    const report = await new AxeBuilder({ page })
      .include('.welcome-bar')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(report.violations, theme).toEqual([]);
  }
});

test('with reduced motion the cards do not slide', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboard');
  await expect(card(page, 0)).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  const animations = await page
    .locator('.welcome-art, .welcome-text')
    .evaluateAll(items => items.map(item => getComputedStyle(item).animationName));
  expect(animations).toEqual(['none', 'none']);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(
    await page.locator('.welcome-text').evaluate(item => getComputedStyle(item).animationName)
  ).toBe('welcome-in');
});

// Part B: the getting-started checklist on Today.
const checklist = page => page.getByRole('region', { name: 'Get started with Mizan' });
const step = (page, name) => checklist(page).getByRole('listitem').filter({ hasText: name });
async function skipCards(page) {
  await page.goto('/dashboard');
  await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('each checklist step ticks itself after the real action, then the all-set card closes it', async ({
  page,
}) => {
  test.slow(); // goes through five areas of the planner
  await skipCards(page);
  await expect(checklist(page)).toContainText('0 of 5 done');

  // Add your first task: Show me opens the task form.
  await checklist(page).getByRole('button', { name: 'Show me: Add your first task' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Task title').fill('First task');
  await form.getByLabel('Repeat', { exact: true }).selectOption('weekly');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(checklist(page)).toContainText('2 of 5 done');
  await expect(step(page, 'Add your first task')).toContainText('(done)');
  await expect(step(page, 'Make a task repeat')).toContainText('(done)');

  // Check in a habit.
  await checklist(page).getByRole('button', { name: 'Show me: Check in a habit' }).click();
  await expect(page).toHaveURL(/view=habits/);
  const today = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(
    new Date()
  );
  await page.getByLabel('Habit name').fill('Drink water');
  await page.getByRole('button', { name: 'Add habit', exact: true }).click();
  await page.getByLabel(`Completed Drink water on ${today}`).check();

  // Log an expense.
  await page
    .getByRole('button', { name: 'Today', exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await checklist(page).getByRole('button', { name: 'Show me: Log an expense' }).click();
  await expect(page).toHaveURL(/view=finance/);
  const expense = page.getByRole('form', { name: 'Add expense' });
  await expense.getByLabel('Description').fill('Lunch');
  await expense.getByLabel('Expense category').selectOption({ label: 'Food' });
  await expense.getByLabel('Amount (RM)').fill('12');
  await expense.getByRole('button', { name: '+ Add expense' }).click();
  await expect(expense.getByLabel('Description')).toHaveValue('');

  await page
    .getByRole('button', { name: 'Today', exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(checklist(page)).toContainText('4 of 5 done');
  // Try dark mode: Show me opens Settings, where Appearance is first.
  await checklist(page).getByRole('button', { name: 'Show me: Try dark mode' }).click();
  await expect(page).toHaveURL(/view=settings/);
  await page.getByRole('switch', { name: 'Toggle dark mode' }).click();
  await page
    .getByRole('button', { name: 'Today', exact: true })
    .filter({ visible: true })
    .first()
    .click();

  const done = page.getByRole('region', { name: 'You’re all set!' });
  await expect(done).toContainText('You’ve tried the main parts of Mizan. Your planner is ready.');
  await done.getByRole('button', { name: 'Close' }).click();
  await expect(done).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Add task' })).toBeVisible();
  await expect(done).toHaveCount(0);
  await expect(checklist(page)).toHaveCount(0);
});

test('Hide removes the checklist; Settings brings it back with its ticks', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.theme.v1', 'dark'));
  await skipCards(page);
  // Dark mode already on counts as done.
  await expect(checklist(page)).toContainText('1 of 5 done');
  await expect(step(page, 'Try dark mode')).toContainText('(done)');
  const saved = page.waitForResponse(
    response =>
      isWelcomeSave(response) && response.request().postDataJSON().value.includes('hidden')
  );
  await checklist(page).getByRole('button', { name: 'Hide' }).click();
  await expect(checklist(page)).toHaveCount(0);
  await expect(page.getByText('Checklist hidden.')).toBeVisible();
  expect((await saved).status()).toBe(200);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Add task' })).toBeVisible();
  await expect(checklist(page)).toHaveCount(0);
  await expect(page.getByText('Checklist hidden.')).toHaveCount(0);
  // Replaying the welcome does not bring it back by itself.
  await page.goto('/dashboard?view=settings');
  await page.getByRole('button', { name: 'Replay welcome' }).click();
  await expect(welcome(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(checklist(page)).toHaveCount(0);

  await page.goto('/dashboard?view=settings');
  await page.getByRole('button', { name: 'Show getting-started checklist' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(checklist(page)).toContainText('1 of 5 done');
});

test('an existing account gets the checklist only after taking the tour', async ({
  page,
  context,
  baseURL,
}) => {
  await addAccountTask(context.request, baseURL);
  await page.goto('/dashboard');
  const bar = page.getByRole('region', { name: 'New in Mizan' });
  await expect(bar).toBeVisible();
  await expect(checklist(page)).toHaveCount(0);
  await bar.getByRole('button', { name: 'Show me' }).click();
  await expect(welcome(page)).toBeVisible();
  await page.keyboard.press('Escape');
  // The account already has a task: that step is done straight away.
  await expect(checklist(page)).toContainText('1 of 5 done');
  await expect(step(page, 'Add your first task')).toContainText('(done)');
});

for (const theme of ['light', 'dark'])
  for (const [size, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['phone', { width: 390, height: 844 }],
  ])
    test(`the checklist and the all-set card pass axe in ${theme} mode on ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(
        value => localStorage.setItem('mizan.preview.theme.v1', value),
        theme
      );
      await skipCards(page);
      await expect(checklist(page)).toBeVisible();
      const scan = async selector => {
        const report = await new AxeBuilder({ page })
          .include(selector)
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(report.violations).toEqual([]);
      };
      await scan('.getting-started');
      for (const name of await checklist(page)
        .getByRole('button', { name: /^Show me/ })
        .all())
        expect((await name.boundingBox()).height).toBeGreaterThanOrEqual(44);
      // Mark every step done to see the all-set card.
      await page.evaluate(key => {
        const state = JSON.parse(localStorage.getItem(key));
        state.list.done = { task: 1, habit: 1, expense: 1, repeat: 1, dark: 1 };
        localStorage.setItem(key, JSON.stringify(state));
      }, WELCOME_KEY);
      await page.goto('/dashboard?view=tasks');
      await page
        .getByRole('button', { name: 'Today', exact: true })
        .filter({ visible: true })
        .first()
        .click();
      await expect(page.getByRole('region', { name: 'You’re all set!' })).toBeVisible();
      await scan('.getting-started-done');
    });
