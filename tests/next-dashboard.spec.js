const { test, expect } = require('./fixtures');

test('focused dashboard navigation opens one isolated editor without legacy-data writes', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true }))
  );
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /\w+ \d{1,2} \w{3}/ })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Planner navigation' });
  await expect(nav.getByRole('button', { name: 'Habits' })).toBeVisible();
  await page.getByRole('button', { name: 'Habits' }).click();
  await expect(page.getByRole('heading', { name: 'Habit matrix', exact: true })).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(
    JSON.stringify({ preserved: true })
  );
});

test('dark week cards and isolated settings stay usable across reload', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('mizan.preview.theme.v1'))
      localStorage.setItem('mizan.preview.theme.v1', 'dark');
  });
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true }))
  );
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Week planner' }).click();
  await expect(page.locator('.week-day')).toHaveCount(7);
  await expect(page.getByRole('heading', { name: /Monday/ })).toBeVisible();
  const monday = page.locator('.week-day').first();
  await monday.getByRole('button', { name: /Hide tasks for/ }).click();
  await expect(monday.getByRole('button', { name: /Show tasks for/ })).toBeVisible();
  await monday.getByRole('button', { name: /Add task on/ }).click();
  await expect(page.getByLabel('Task title')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(monday.getByRole('button', { name: /Add task on/ })).toBeFocused();
  await page.getByRole('button', { name: 'Settings' }).click();
  const theme = page.getByRole('switch', { name: 'Toggle dark mode' });
  await expect(theme).toHaveAttribute('aria-checked', 'true');
  await theme.click();
  await expect(theme).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('textbox', { name: 'Full name' }).fill('Amina');
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('textbox', { name: 'Full name' })).toHaveValue('Amina');
  await expect(page.getByRole('switch', { name: 'Toggle dark mode' })).toHaveAttribute(
    'aria-checked',
    'false'
  );
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(
    JSON.stringify({ preserved: true })
  );
});

test('Plan tasks and events are shared by Today, Week and Calendar without reading legacy storage', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true }))
  );
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Tasks' }).click();
  await page.getByRole('button', { name: 'New task' }).click();
  await page.getByLabel('Task title').fill('Shared planning task');
  const today = await page.evaluate(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  await page.getByLabel('Task date').fill(today);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByText('Shared planning task')).toBeVisible();
  await page.getByRole('button', { name: 'Week planner' }).click();
  await expect(page.getByText('Shared planning task')).toBeVisible();
  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.plan-calendar').getByText('Shared planning task')).toBeVisible();
  await page.getByRole('button', { name: 'Add event' }).click();
  await page.getByLabel('Event title').fill('Shared planning event');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Planner navigation' })
    .getByRole('button', { name: 'Today' })
    .click();
  await expect(page).toHaveTitle('Today · Mizan');
  await expect(page.getByText('Shared planning event')).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(
    JSON.stringify({ preserved: true })
  );
});

for (const [theme, viewport] of [
  ['dark', { width: 1918, height: 865 }],
  ['light', { width: 390, height: 844 }],
]) {
  test(`Plan controls work across the ${theme} workspace`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.clock.setFixedTime(new Date('2026-12-02T12:00:00'));
    await page.addInitScript(value => localStorage.setItem('mizan.preview.theme.v1', value), theme);
    await page.goto('/dashboard');
    const go = async name => {
      if (viewport.width > 760) {
        await page
          .getByRole('navigation', { name: 'Planner navigation' })
          .getByRole('button', { name: new RegExp(`^${name}(?:\\d+)?$`) })
          .click();
      } else if (['Today', 'Tasks'].includes(name)) {
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('button', { name: new RegExp(`^${name}(?:\\d+)?$`) })
          .click();
      } else {
        await page.getByRole('button', { name: 'More', exact: true }).click();
        await page
          .getByRole('dialog', { name: 'All areas' })
          .getByRole('button', { name, exact: true })
          .click();
      }
    };
    const save = () =>
      page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    const noOverflow = () =>
      expect(
        page.evaluate(() => document.documentElement.scrollWidth)
      ).resolves.toBeLessThanOrEqual(viewport.width);
    await expect(page.locator('.mizan-dashboard')).toHaveAttribute('data-theme', theme);
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() =>
        [...document.fonts].some(font => font.family === 'Manrope' && font.status === 'loaded')
      )
    ).toBe(true);
    await expect(page.locator('.plan-progress')).toHaveCSS(
      'background-color',
      theme === 'dark' ? 'rgb(23, 21, 24)' : 'rgb(255, 255, 255)'
    );

    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByRole('dialog', { name: 'Add task' })).toBeVisible();
    await expect(page.getByLabel('Task date')).toHaveValue('2026-12-02');
    await page.getByLabel('Task title').fill('Design review');
    await page.getByLabel('Task category').selectOption('Work');
    await save();
    await page.getByRole('button', { name: 'Mark Design review complete' }).click();
    await expect(
      page.getByRole('progressbar', { name: "Today's task completion" })
    ).toHaveAttribute('aria-valuenow', '100');
    await noOverflow();

    await go('Week planner');
    const heading = page.getByRole('heading', { level: 1 });
    await page.getByRole('button', { name: 'Previous Week' }).click();
    await expect(heading).toHaveText('23 Nov – 29 Nov');
    await page.getByRole('button', { name: 'Next Week' }).click();
    await expect(heading).toHaveText('30 Nov – 6 Dec');
    await page
      .locator('.week-day.current')
      .getByRole('button', { name: 'Design review', exact: true })
      .click();
    await page.getByLabel('Task title').fill('Final design review');
    await save();
    await expect(page.locator('.week-day.current').getByText('Final design review')).toBeVisible();
    await page
      .locator('.week-day.current')
      .getByRole('button', { name: 'Add task', exact: true })
      .click();
    await expect(page.getByLabel('Task date')).toHaveValue('2026-12-02');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await noOverflow();

    await go('Calendar');
    const calendar = page.getByRole('region', { name: 'Month calendar' });
    await expect(calendar.getByText('Final design review')).toBeVisible();
    await page.getByRole('button', { name: 'Previous Month' }).click();
    await expect(heading).toHaveText('November 2026');
    await page.getByRole('button', { name: 'Next Month' }).click();
    await expect(heading).toHaveText('December 2026');
    await page
      .locator('.calendar-page .plan-actions')
      .getByRole('button', { name: 'Today' })
      .click();
    await page.getByRole('button', { name: 'Add event' }).click();
    await page.getByLabel('Event title').fill('Planning meeting');
    await page.getByLabel('Event time').fill('15:15');
    await save();
    await page
      .locator('.calendar-detail .plan-row-main')
      .filter({ hasText: 'Planning meeting' })
      .click();
    await page.getByLabel('Event title').fill('Weekly planning meeting');
    await save();
    await expect(calendar.getByText('Weekly planning meeting')).toBeVisible();
    await page.getByRole('button', { name: 'Delete Weekly planning meeting' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete event' }).click();
    await expect(calendar.getByText('Weekly planning meeting')).toHaveCount(0);
    await noOverflow();

    await go('Tasks');
    await page.getByRole('textbox', { name: 'Add a task' }).fill('Call bank @3pm 15m #money !');
    await page.getByRole('button', { name: 'Save quick task' }).click();
    await page.getByRole('button', { name: 'Deep focus', exact: true }).click();
    await expect(page.getByText('Call bank', { exact: true })).toBeVisible();
    await expect(page.getByText('Final design review')).toHaveCount(0);
    await page
      .getByRole('group', { name: 'Life area' })
      .getByRole('button', { name: 'Soul' })
      .click();
    await expect(page.getByText('No tasks match.')).toBeVisible();
    await page
      .getByRole('group', { name: 'Life area' })
      .getByRole('button', { name: 'Work' })
      .click();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await page.getByRole('button', { name: 'Delete Final design review' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete task' }).click();
    await expect(page.getByText('Final design review')).toHaveCount(0);
    await noOverflow();

    await go('Habits');
    await expect(page.getByLabel('Habit category').getByRole('option')).toHaveText([
      'Work',
      'Health',
      'Soul',
      'Screen',
      'Personal',
      'Uncategorized',
    ]);
    await page.getByLabel('Habit name').fill('Read');
    await page.getByLabel('Habit category').selectOption('Soul');
    await page.getByRole('button', { name: 'Add habit', exact: true }).click();
    await page.getByLabel('Habit to avoid', { exact: true }).fill('Late scrolling');
    await page.getByLabel('Avoidance category').selectOption('Screen');
    await page.getByRole('button', { name: 'Add habit to avoid' }).click();
    const positive = page.getByRole('region', { name: 'Positive habits', exact: true });
    const avoidance = page.getByRole('region', { name: 'Avoid / leave bad habits', exact: true });
    await expect(positive.getByRole('rowheader')).toContainText('Soul');
    await expect(avoidance.getByRole('rowheader')).toContainText('Screen');
    await expect(positive.getByRole('checkbox')).toHaveCount(7);
    await expect(avoidance.getByRole('checkbox')).toHaveCount(7);
    const read = positive.getByRole('checkbox', { name: 'Completed Read on 2 Dec' });
    const avoid = avoidance.getByRole('checkbox', { name: 'Avoided Late scrolling on 2 Dec' });
    const future = positive.getByRole('checkbox', { name: 'Completed Read on 3 Dec' });
    await expect(
      positive.getByRole('columnheader', { name: /Wednesday.*2 December 2026/ }).locator('time')
    ).toHaveAttribute('datetime', '2026-12-02');
    await expect(positive.locator('.habit-cell.current')).toHaveCSS(
      'border-color',
      theme === 'dark' ? 'rgb(119, 199, 154)' : 'rgb(40, 102, 66)'
    );
    await expect(positive.locator('.habit-cell.future')).toHaveCount(4);
    await read.check();
    await future.check();
    await avoid.check();
    await expect(read).toBeChecked();
    await expect(future).toBeChecked();
    await expect(avoid).toBeChecked();
    await expect(page.getByText('1/1 avoided today')).toBeVisible();
    await page.getByRole('button', { name: 'Edit Read' }).click();
    const editor = page.getByRole('dialog');
    await editor.getByLabel('Habit', { exact: true }).fill('Skip evening news');
    await editor.getByLabel('Category').selectOption('Personal');
    await editor.getByLabel('Habit type').selectOption('avoidance');
    await save();
    await expect(positive.getByRole('rowheader')).toHaveCount(0);
    const moved = avoidance.getByRole('row').filter({ hasText: 'Skip evening news' });
    await expect(moved.getByRole('rowheader')).toContainText('Personal');
    await expect(moved.getByRole('button', { name: 'Edit Skip evening news' })).toBeFocused();
    await expect(
      moved.getByRole('checkbox', { name: 'Avoided Skip evening news on 2 Dec' })
    ).toBeChecked();
    await expect(
      moved.getByRole('checkbox', { name: 'Avoided Skip evening news on 3 Dec' })
    ).toBeChecked();
    await expect(avoidance.getByText('2/2 avoided today')).toBeVisible();
    await page.reload();
    await go('Habits');
    await expect(
      moved.getByRole('checkbox', { name: 'Avoided Skip evening news on 3 Dec' })
    ).toBeChecked();
    await moved.getByRole('checkbox', { name: 'Avoided Skip evening news on 3 Dec' }).uncheck();
    await expect(
      moved.getByRole('checkbox', { name: 'Avoided Skip evening news on 2 Dec' })
    ).toBeChecked();
    await page.getByRole('button', { name: 'Previous habit week' }).click();
    await page.getByRole('button', { name: 'Next habit week' }).click();
    await expect(page.getByRole('button', { name: 'Next habit week' })).toBeDisabled();
    await noOverflow();
    await page.keyboard.press('Control+k');
    await page
      .getByRole('dialog', { name: 'Search or command' })
      .getByRole('button', { name: 'Today' })
      .click();
    await expect(page.getByRole('heading', { name: 'Wednesday 2 Dec' })).toBeVisible();
  });
}

test('avoidance Habits keeps the reference columns and row controls aligned', async ({ page }) => {
  await page.setViewportSize({ width: 1918, height: 880 });
  await page.clock.setFixedTime(new Date('2026-12-02T12:00:00'));
  await page.addInitScript(() => {
    if (!localStorage.getItem('mizan.preview.theme.v1'))
      localStorage.setItem('mizan.preview.theme.v1', 'dark');
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      'mizan.preview.plan.v1',
      JSON.stringify({
        v: 1,
        tasks: [],
        events: [],
        habits: [],
        avoidance: ['Work', 'Health', 'Soul', 'Screen', 'Personal', 'Uncategorized'].map(
          (tag, index) => ({
            id: String(index),
            name: 'Sample habit ' + (index + 1),
            tag,
            days: {},
          })
        ),
      })
    )
  );
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Avoid / leave bad habits', exact: true });
  await expect(panel.getByText('0/6 avoided today')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const rows = panel.locator('tbody tr');
  await expect(rows).toHaveCount(6);
  const coordinates = await rows
    .first()
    .locator('.habit-cell')
    .evaluateAll(cells =>
      cells.map(cell => cell.getBoundingClientRect().left + cell.getBoundingClientRect().width / 2)
    );
  expect(coordinates.length).toBe(7);
  for (let index = 0; index < coordinates.length; index++) {
    expect(Math.abs(coordinates[index] - (798 + index * 104.3))).toBeLessThan(4);
  }
  const pitch = await rows.evaluateAll(
    items => items[1].getBoundingClientRect().top - items[0].getBoundingClientRect().top
  );
  expect(pitch).toBeGreaterThan(77);
  expect(pitch).toBeLessThan(82);
  const today = panel.getByRole('checkbox', { name: 'Avoided Sample habit 1 on 2 Dec' });
  await expect(panel.locator('.habit-cell.current').first()).toHaveCSS(
    'border-color',
    'rgb(238, 144, 163)'
  );
  await today.check();
  await expect(panel.getByText('1/6 avoided today')).toBeVisible();
  await panel.getByRole('button', { name: 'Delete Sample habit 1', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Delete habit?' })
    .getByRole('button', { name: 'Cancel' })
    .click();
  await expect(rows).toHaveCount(6);
});

test('dashboard preview adapts to a phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /\w+ \d{1,2} \w{3}/ })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Mobile planner navigation' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Mobile planner navigation' })
    .getByRole('button', { name: 'More' })
    .click();
  await expect(page.getByRole('dialog', { name: 'All areas' })).toBeVisible();
  await page
    .getByRole('dialog', { name: 'All areas' })
    .getByRole('button', { name: 'Week planner' })
    .click();
  await expect(page.locator('.week-day')).toHaveCount(7);
  await expect(page.locator('.mizan-dashboard')).toHaveCSS('display', 'block');
});

test('malformed Plan data stays untouched and cannot be replaced through the editor', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.plan.v1', '{broken'));
  await page.goto('/dashboard');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Plan data could not be read' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tasks' }).click();
  await expect(page.getByLabel('Task title')).toHaveCount(0);
  await expect(page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).resolves.toBe(
    '{broken'
  );
});

test('long Week task text stays inside its card at desktop and phone widths', async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date();
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    const monday = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    localStorage.setItem(
      'mizan.preview.plan.v1',
      JSON.stringify({
        v: 1,
        tasks: [
          {
            id: 'overflow-case',
            title:
              'A very long task title that should stay inside the Monday card without overlapping Tuesday',
            date: monday,
            time: '22:46',
            tag: 'Work',
            description: 'unbroken'.repeat(45),
            done: false,
          },
        ],
        events: [],
        habits: [],
        avoidance: [],
      })
    );
  });
  for (const viewport of [
    { width: 1918, height: 871 },
    { width: 1587, height: 703 },
    { width: 1351, height: 651 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/dashboard');
    if (viewport.width < 760) {
      await page
        .getByRole('navigation', { name: 'Mobile planner navigation' })
        .getByRole('button', { name: 'More' })
        .click();
      await page
        .getByRole('dialog', { name: 'All areas' })
        .getByRole('button', { name: 'Week planner' })
        .click();
    } else await page.getByRole('button', { name: 'Week planner' }).click();
    const monday = page.locator('.week-day').first();
    const fits = await monday.evaluate(card => {
      const right = card.getBoundingClientRect().right;
      const selectors = [
        '.week-day-head .plan-button',
        '.plan-row-main',
        '.plan-row-main span',
        '.plan-row-main small',
        '.plan-icon-button',
      ];
      return selectors.every(selector => {
        const element = card.querySelector(selector);
        return element && element.getBoundingClientRect().right <= right - 4;
      });
    });
    expect(fits).toBe(true);
    const gridColumns = await page
      .locator('.week-grid')
      .evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
    expect(gridColumns).toBe(viewport.width >= 1800 ? 4 : viewport.width > 760 ? 2 : 1);
    await expect(monday.getByRole('button', { name: /Hide tasks for/ })).toBeVisible();
    if (process.env.CAPTURE_WEEK_FIX && viewport.width === 1351)
      await page.screenshot({ path: 'docs/progress/screenshots/2026-11-30-week-fix.png' });
  }
});

test('long Today task text stays inside its row while preserving edit and delete controls', async ({
  page,
}) => {
  const description = 'unbroken'.repeat(60);
  await page.addInitScript(value => {
    const date = new Date();
    const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    localStorage.setItem(
      'mizan.preview.plan.v1',
      JSON.stringify({
        v: 1,
        tasks: [
          {
            id: 'today-overflow',
            title: 'A long task title that should wrap inside the Today list',
            date: today,
            time: '22:46',
            tag: 'Work',
            description: value,
            done: false,
          },
        ],
        events: [],
        habits: [],
        avoidance: [],
      })
    );
  }, description);
  for (const viewport of [
    { width: 1498, height: 700 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/dashboard');
    const row = page.locator('.plan-list .plan-row').first();
    const contained = await row.evaluate(element => {
      const text = element.querySelector('.plan-row-main small');
      const del = element.querySelector('.plan-icon-button');
      if (!text || !del) return false;
      return (
        text.scrollWidth <= text.clientWidth + 1 &&
        text.getBoundingClientRect().right < del.getBoundingClientRect().left &&
        del.getBoundingClientRect().right <= element.getBoundingClientRect().right + 1
      );
    });
    expect(contained).toBe(true);
    await expect(row.getByRole('button', { name: /Delete/ })).toBeVisible();
    if (process.env.CAPTURE_TODAY_FIX && viewport.width === 1498)
      await page.screenshot({ path: 'docs/progress/screenshots/2026-11-30-today-fix.png' });
    await row.locator('.plan-row-main').click();
    await expect(page.getByLabel('Task description')).toHaveValue(description);
  }
});

test('each area has its own URL that survives Back, Forward and refresh', async ({ page }) => {
  await page.goto('/dashboard');
  const nav = page.getByRole('navigation', { name: 'Planner navigation' });
  await nav.getByRole('button', { name: 'Expenses' }).click();
  await expect(page).toHaveURL(/\/dashboard\?view=finance$/);
  await expect(page.locator('#finance-heading')).toBeVisible();
  await nav.getByRole('button', { name: 'Debt' }).click();
  await expect(page).toHaveURL(/\?view=debt$/);
  await page.goBack();
  await expect(page).toHaveURL(/\?view=finance$/);
  await expect(page.locator('#finance-heading')).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Expenses' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await page.goForward();
  await expect(page.locator('#debt')).toBeVisible();
  await page.reload();
  await expect(page.locator('#debt')).toBeVisible();
  await page.goto('/dashboard?view=nope');
  await expect(nav.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog', { name: 'Search or command' });
  await search.getByLabel('Search Plan').fill('expen');
  await search.getByRole('button', { name: 'Expenses' }).click();
  await expect(page).toHaveURL(/\?view=finance$/);
});

test('tab title follows the open area', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveTitle('Today · Mizan');
  await page
    .getByRole('navigation', { name: 'Planner navigation' })
    .getByRole('button', { name: 'Debt' })
    .click();
  await expect(page).toHaveTitle('Debt · Mizan');
  await page.goBack();
  await expect(page).toHaveTitle('Today · Mizan');
  await page.goto('/dashboard?view=habits');
  await expect(page).toHaveTitle('Habits · Mizan');
});

test('skip to content link is the first stop and jumps to the main content', async ({ page }) => {
  await page.goto('/dashboard?view=tasks');
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible();
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).not.toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

test('long task, event and habit names can be read in full on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const long = (start, n = 200) =>
    (start + ' ')
      .repeat(10)
      .slice(0, n - 3)
      .trimEnd() + ' ZQ';
  const task = long('Prepare the quarterly budget review with the finance team');
  const event = long('Family dinner at grandmother house with cousins');
  const habit = long('Read twenty pages of a book before sleep');
  await page.addInitScript(
    ([task, event, habit]) => {
      if (localStorage.getItem('mizan.preview.plan.v1')) return;
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem(
        'mizan.preview.plan.v1',
        JSON.stringify({
          v: 1,
          tasks: [
            {
              id: 't1',
              title: task,
              date: day,
              time: '09:00',
              tag: 'Work',
              description: task,
              done: false,
            },
          ],
          events: [{ id: 'e1', title: event, date: day, time: '18:00', description: '' }],
          habits: [{ id: 'h1', name: habit, tag: 'Health', days: {} }],
          avoidance: [],
        })
      );
    },
    [task, event, habit]
  );
  // Is the whole name inside its box, with nothing hidden by a clamp or overflow?
  const shownInFull = locator =>
    locator.evaluate(el => {
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        const hides =
          /hidden|clip/.test(cs.overflowX + cs.overflowY) || cs.webkitLineClamp !== 'none';
        if (hides && (a.scrollHeight > a.clientHeight + 1 || a.scrollWidth > a.clientWidth + 1))
          return false;
      }
      return el.getBoundingClientRect().right <= innerWidth;
    });
  await page.goto('/dashboard');
  const main = page.locator('#main-content');
  for (const [view, names] of [
    ['/dashboard', [task, event]],
    ['/dashboard?view=week', [task, event]],
    ['/dashboard?view=tasks', [task]],
  ]) {
    await page.goto(view);
    for (const name of names) {
      const title = main.locator('.plan-row-main span').filter({ hasText: name }).first();
      await expect(title).toBeVisible();
      expect(await shownInFull(title), `${view}: ${name.slice(0, 20)}`).toBe(true);
    }
  }
  // Notes stay short (two lines); the habit card shows a short name and the matrix the full one.
  await page.goto('/dashboard');
  const note = main.locator('.plan-row-main small').first();
  expect(await shownInFull(note)).toBe(false);
  await page.goto('/dashboard?view=habits');
  const card = page.locator('.habit-stats small[title]');
  await expect(card).toHaveAttribute('title', habit);
  expect((await card.boundingBox()).height).toBeLessThan(60);
  expect(
    await shownInFull(page.getByRole('rowheader').filter({ hasText: habit }).locator('strong'))
  ).toBe(true);
});
