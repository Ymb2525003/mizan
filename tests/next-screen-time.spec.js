const { test, expect } = require('./fixtures');

async function openScreenTime(page) {
  // isVisible() does not wait: first wait until the planner has opened, or a phone run can skip More (ENV-006).
  await expect(page.locator('#main-content h1')).toBeVisible();
  const more = page.getByRole('button', { name: 'More', exact: true });
  if (await more.isVisible()) await more.click();
  await page.getByRole('button', { name: 'Screen time', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Protect your attention' })).toBeVisible();
}

test('screen time app totals, limits and bedtime persist without touching legacy data', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.goto('/dashboard');
  await openScreenTime(page);
  await page.getByLabel('App name').fill('Instagram');
  await page.getByRole('button', { name: 'Add app' }).click();
  await page.getByRole('button', { name: 'Five minutes more for Instagram' }).click();
  const limit = page.getByLabel('Daily limit (min)');
  await limit.fill('5');
  await expect(page.getByText('Daily limit reached')).toBeVisible();
  await limit.click();
  await limit.press('Control+A');
  await limit.pressSequentially('120');
  await expect(limit).toHaveValue('120');
  await page.getByLabel('Phone off at').fill('21:45');
  await expect(page.getByLabel('Today’s screen time')).toContainText('5m');
  await page.reload();
  await openScreenTime(page);
  await expect(page.getByText('Instagram', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Today’s screen time')).toContainText('5m');
  await expect(page.getByLabel('Phone off at')).toHaveValue('21:45');
  await expect(page.getByText(/Bedtime cutoff 9:45 PM/)).toBeVisible();
  await expect(page.getByText('Limit 120m', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('screen time rolls a previous day forward without overwriting legacy data', async ({
  page,
}) => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const day = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  const stored = JSON.stringify({
    day,
    limit: 60,
    bedtime: '22:30',
    apps: [{ id: 'app', name: 'Shorts', minutes: 25 }],
    totals: {},
  });
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.screen-time.v1', value),
    stored
  );
  await page.goto('/dashboard');
  await openScreenTime(page);
  await expect(page.getByLabel('Today’s screen time')).toContainText('0m');
  await page.getByRole('button', { name: 'Five minutes more for Shorts' }).click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mizan.preview.screen-time.v1'))
  );
  expect(saved.totals[day]).toBe(25);
  expect(saved.apps[0].minutes).toBe(5);
  expect(saved.appHistory[day]).toEqual([{ id: 'app', name: 'Shorts', minutes: 25 }]);
});

test('malformed screen time data remains untouched', async ({ page }) => {
  const invalid = JSON.stringify({
    day: '2026-99-99',
    limit: 60,
    bedtime: '22:30',
    apps: [],
    totals: {},
  });
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.screen-time.v1', value),
    invalid
  );
  await page.goto('/dashboard');
  await openScreenTime(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Screen time data could not be read' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add app' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.screen-time.v1'))).toBe(
    invalid
  );
});

test('future-dated screen time data remains untouched', async ({ page }) => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const day = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const invalid = JSON.stringify({
    day,
    limit: 60,
    bedtime: '22:30',
    apps: [],
    totals: { [day]: 5 },
  });
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.screen-time.v1', value),
    invalid
  );
  await page.goto('/dashboard');
  await openScreenTime(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Screen time data could not be read' })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.screen-time.v1'))).toBe(
    invalid
  );
});

test('a stale screen time snapshot is not overwritten', async ({ page }) => {
  await page.goto('/dashboard');
  await openScreenTime(page);
  await page.getByLabel('App name').fill('Stale app');
  const today = await page.evaluate(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  const competing = JSON.stringify({
    day: today,
    limit: 60,
    bedtime: '22:30',
    apps: [],
    totals: {},
  });
  await page.evaluate(
    value => localStorage.setItem('mizan.preview.screen-time.v1', value),
    competing
  );
  await page.getByRole('button', { name: 'Add app' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Screen time changed in another tab' })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.screen-time.v1'))).toBe(
    competing
  );
});

test('screen time controls fit on a phone and delete only after confirmation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await openScreenTime(page);
  await page.getByLabel('App name').fill('Phone app');
  await page.getByRole('button', { name: 'Add app' }).click();
  await page.getByRole('button', { name: 'Delete Phone app' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('Phone app', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Phone app' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('Screen time shows how long you spend in each app')).toBeVisible();
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  }
});

test('screen history preserves deleted app minutes and reflects limits and rollover', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.setFixedTime(new Date(2026, 11, 2, 12));
  await page.addInitScript(() => {
    localStorage.setItem('mizan.preview.theme.v1', 'light');
    if (localStorage.getItem('mizan.preview.screen-time.v1') === null) {
      localStorage.setItem(
        'mizan.preview.screen-time.v1',
        JSON.stringify({
          day: '2026-12-02',
          limit: 180,
          bedtime: '22:30',
          apps: [
            { id: 'reading', name: 'Reading', minutes: 0 },
            { id: 'video', name: 'Video', minutes: 15 },
          ],
          totals: { '2026-11-26': 140, '2026-11-30': 45 },
        })
      );
    }
  });
  await page.goto('/dashboard');
  await openScreenTime(page);
  const today = page.getByRole('region', { name: 'Today’s screen time' });
  const chart = page.getByRole('region', { name: 'Last 7 days' });
  await expect(chart.getByRole('listitem')).toHaveCount(7);
  await expect(chart.getByLabel(/Thursday,? 26 Nov: 140 minutes/)).toBeVisible();
  await expect(chart.getByLabel('Today: 15 minutes')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Five minutes less for Reading' })).toBeDisabled();
  await page.getByRole('button', { name: 'Five minutes more for Reading' }).click();
  await expect(chart.getByLabel('Today: 20 minutes')).toBeVisible();
  await page.getByLabel('Daily limit (min)').fill('10');
  await expect(today.getByText('10m over limit')).toBeVisible();
  await expect(chart.getByText('Limit 10m', { exact: true })).toBeVisible();
  await page.getByLabel('Daily limit (min)').fill('180');
  await page.getByLabel('Daily limit (min)').blur();
  await page.screenshot({
    path: testInfo.outputPath('screen-time-light-desktop.png'),
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(chart.getByText('140m', { exact: true })).toHaveCSS('white-space', 'nowrap');
  await page.screenshot({
    path: testInfo.outputPath('screen-time-light-phone.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Delete Video' }).click();
  await page.getByRole('button', { name: 'Delete, keep today’s minutes' }).click();
  await expect(page.getByRole('button', { name: 'Delete Video' })).toHaveCount(0);
  await expect(chart.getByLabel('Today: 20 minutes')).toBeVisible();
  await page.clock.setFixedTime(new Date(2026, 11, 3, 12));
  await page.reload();
  await openScreenTime(page);
  await expect(chart.getByLabel('Today: 0 minutes')).toBeVisible();
  await expect(chart.getByLabel(/Wednesday,? 2 Dec: 20 minutes/)).toBeVisible();
  await page.getByRole('button', { name: 'Five minutes more for Reading' }).click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mizan.preview.screen-time.v1'))
  );
  expect(saved.appHistory['2026-12-02']).toEqual([
    { id: 'reading', name: 'Reading', minutes: 5 },
    { id: 'video', name: 'Video', minutes: 15 },
  ]);
});

test('empty + Add names the missing app inline instead of the browser bubble', async ({ page }) => {
  await page.goto('/dashboard');
  await openScreenTime(page);
  await page.getByRole('button', { name: 'Add app' }).click();
  const app = page.getByLabel('App name');
  const apps = page.getByRole('region', { name: 'Social apps today' });
  await expect(apps.getByRole('alert')).toHaveText('Enter an app name');
  await expect(app).toHaveAttribute('aria-invalid', 'true');
  await expect(app).toBeFocused();
  expect(await app.evaluate(element => element.form.noValidate)).toBe(true);
  await app.fill('Instagram');
  await expect(apps.getByRole('alert')).toHaveCount(0);
});

test('screen time explains itself when no apps are tracked and starts the first one', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openScreenTime(page);
  const apps = page.getByRole('region', { name: 'Social apps today' });
  await expect(
    apps.getByText(
      'Screen time shows how long you spend in each app, so you can stay under your daily limit.'
    )
  ).toBeVisible();
  await apps.getByRole('button', { name: 'Track your first app' }).click();
  await expect(page.getByLabel('App name')).toBeFocused();
  await page.getByLabel('App name').fill('YouTube');
  await page.getByRole('button', { name: 'Add app' }).click();
  await expect(apps.getByText('YouTube', { exact: true })).toBeVisible();
  await expect(apps.getByRole('button', { name: 'Track your first app' })).toHaveCount(0);
});

test('a missed day can be filled in later from the day switch or the chart (BUG-046)', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 3, 12));
  await page.addInitScript(() => {
    if (!localStorage.getItem('mizan.preview.screen-time.v1'))
      localStorage.setItem(
        'mizan.preview.screen-time.v1',
        JSON.stringify({
          day: '2026-12-03',
          limit: 240,
          bedtime: '22:30',
          apps: [{ id: 'phone', name: 'whole phone', minutes: 180 }],
          totals: { '2026-11-29': 80 },
        })
      );
  });
  await page.goto('/dashboard');
  await openScreenTime(page);
  const usage = page.getByRole('region', { name: 'Today’s screen time' });
  const chart = page.getByRole('region', { name: 'Last 7 days' });
  await expect(page.getByRole('button', { name: 'Next day' })).toBeDisabled();

  // Yesterday was missed: go back one day and log 10 minutes.
  await page.getByRole('button', { name: 'Previous day' }).click();
  const apps = page.getByRole('region', { name: /Social apps on Wednesday,? 2 Dec/ });
  await expect(apps.getByLabel(/whole phone minutes on/)).toHaveValue('0');
  await expect(apps.getByRole('button', { name: 'Delete whole phone' })).toHaveCount(1); // BUG-050: an app can be deleted from an earlier day too.
  await apps.getByRole('button', { name: 'Five minutes more for whole phone' }).click();
  await apps.getByRole('button', { name: 'Five minutes more for whole phone' }).click();
  await expect(chart.getByLabel(/Wednesday,? 2 Dec: 10 minutes/)).toBeVisible();
  await expect(usage).toContainText('180m'); // today is unchanged

  // A day saved only as a total opens from the chart, with its minutes under "Other".
  await chart.getByRole('button', { name: /Sunday,? 29 Nov: 80 minutes/ }).click();
  const sunday = page.getByRole('region', { name: /Social apps on Sunday,? 29 Nov/ });
  await expect(sunday.getByText('Other', { exact: true })).toBeVisible();
  await sunday.getByRole('button', { name: 'Five minutes more for whole phone' }).click();
  await expect(chart.getByLabel(/Sunday,? 29 Nov: 85 minutes/)).toBeVisible();
  await page.getByRole('button', { name: 'Back to today' }).click();
  await expect(page.getByRole('region', { name: 'Social apps today' })).toBeVisible();

  await page.reload();
  await openScreenTime(page);
  await expect(chart.getByLabel(/Wednesday,? 2 Dec: 10 minutes/)).toBeVisible();
  await expect(chart.getByLabel(/Sunday,? 29 Nov: 85 minutes/)).toBeVisible();
  await expect(chart.getByLabel('Today: 180 minutes')).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mizan.preview.screen-time.v1'))
  );
  expect(saved.appHistory['2026-12-02']).toEqual([
    { id: 'phone', name: 'whole phone', minutes: 10 },
  ]);
  expect(saved.totals['2026-11-29']).toBe(85);
});

test('minutes can be typed, and an app used only on an earlier day can be changed or cleared there (BUG-048)', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 12));
  await page.addInitScript(() => {
    if (!localStorage.getItem('mizan.preview.screen-time.v1'))
      localStorage.setItem(
        'mizan.preview.screen-time.v1',
        JSON.stringify({
          day: '2026-12-15',
          limit: 180,
          bedtime: '22:30',
          apps: [{ id: 'ig', name: 'indtgrsm', minutes: 0 }],
          totals: { '2026-12-14': 315 },
          appHistory: { '2026-12-14': [{ id: 'phone', name: 'whole phone', minutes: 315 }] },
        })
      );
  });
  await page.goto('/dashboard');
  await openScreenTime(page);
  const chart = page.getByRole('region', { name: 'Last 7 days' });

  // Today: type the minutes instead of tapping + many times.
  const today = page.getByRole('region', { name: 'Social apps today' });
  await today.getByLabel('indtgrsm minutes today').fill('45');
  await today.getByLabel('indtgrsm minutes today').press('Enter');
  await expect(chart.getByLabel('Today: 45 minutes')).toBeVisible();

  // Monday: "whole phone" is no longer tracked but can still be changed and cleared there.
  await chart.getByRole('button', { name: /Monday,? 14 Dec: 315 minutes/ }).click();
  const monday = page.getByRole('region', { name: /Social apps on Monday,? 14 Dec/ });
  const phone = monday.getByLabel(/whole phone minutes on/);
  await expect(phone).toHaveValue('315');
  await phone.fill('240');
  await phone.press('Enter');
  await expect(chart.getByLabel(/Monday,? 14 Dec: 240 minutes/)).toBeVisible();

  // A wrong value is refused and the old value comes back.
  await phone.fill('5000');
  await phone.press('Enter');
  await expect(page.getByText('Minutes must be a whole number from 0 to 1440.')).toBeVisible();
  await expect(phone).toHaveValue('240');

  await monday.getByRole('button', { name: /Clear whole phone on Monday,? 14 Dec/ }).click();
  await expect(chart.getByLabel(/Monday,? 14 Dec: 0 minutes/)).toBeVisible();
  await expect(monday.getByText('whole phone')).toHaveCount(0);
  await expect(chart.getByLabel('Today: 45 minutes')).toBeVisible();

  await page.reload();
  await openScreenTime(page);
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mizan.preview.screen-time.v1'))
  );
  expect(saved.totals['2026-12-14']).toBeUndefined();
  expect(saved.apps).toEqual([{ id: 'ig', name: 'indtgrsm', minutes: 45 }]);
});

test('an app deleted today does not leave stuck minutes, and an earlier day can stop tracking it (BUG-049, BUG-050)', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 12));
  await page.addInitScript(() => {
    if (!localStorage.getItem('mizan.preview.screen-time.v1'))
      localStorage.setItem(
        'mizan.preview.screen-time.v1',
        JSON.stringify({
          day: '2026-12-15',
          limit: 180,
          bedtime: '22:30',
          apps: [
            { id: 'ig', name: 'Instagram', minutes: 165 },
            { id: 'tt', name: 'TikTok', minutes: 0 },
            { id: 'yt', name: 'YouTube', minutes: 30 },
          ],
          totals: { '2026-12-13': 80 },
          appHistory: { '2026-12-13': [{ id: 'yt', name: 'YouTube', minutes: 80 }] },
        })
      );
  });
  await page.goto('/dashboard');
  await openScreenTime(page);
  const chart = page.getByRole('region', { name: 'Last 7 days' });
  const today = page.getByRole('region', { name: 'Social apps today' });
  await expect(chart.getByLabel('Today: 195 minutes')).toBeVisible();

  // Delete and clear today: the 165 minutes leave today's total at once.
  await today.getByRole('button', { name: 'Delete Instagram' }).click();
  await expect(
    page.getByText('Today’s 165m can stay in today’s total or be cleared now.')
  ).toBeVisible();
  await page.getByRole('button', { name: 'Delete and clear today’s minutes' }).click();
  await expect(chart.getByLabel('Today: 30 minutes')).toBeVisible();
  await expect(today.getByText('Instagram')).toHaveCount(0);

  // Delete, keep today: the minutes stay counted, and the app stays listed so they can be changed or cleared.
  await today.getByRole('button', { name: 'Delete YouTube' }).click();
  await page.getByRole('button', { name: 'Delete, keep today’s minutes' }).click();
  await expect(chart.getByLabel('Today: 30 minutes')).toBeVisible();
  await expect(today.getByText('No longer tracked · today’s minutes')).toBeVisible();
  await today.getByLabel('YouTube minutes today').fill('10');
  await today.getByLabel('YouTube minutes today').press('Enter');
  await expect(chart.getByLabel('Today: 10 minutes')).toBeVisible();
  await today.getByRole('button', { name: 'Clear YouTube today' }).click();
  await expect(chart.getByLabel('Today: 0 minutes')).toBeVisible();
  await expect(today.getByText('YouTube')).toHaveCount(0);

  // An earlier day: TikTok has 0 minutes there and can still be deleted (it used to have no ×).
  await page.getByRole('button', { name: 'Previous day' }).click();
  const monday = page.getByRole('region', { name: /Social apps on Monday,? 14 Dec/ });
  await monday.getByRole('button', { name: 'Delete TikTok' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(monday.getByText('TikTok')).toHaveCount(0);

  // History of a deleted app on another day is kept.
  await chart.getByRole('button', { name: /Sunday,? 13 Dec: 80 minutes/ }).click();
  const sunday = page.getByRole('region', { name: /Social apps on Sunday,? 13 Dec/ });
  await expect(sunday.getByLabel(/YouTube minutes on/)).toHaveValue('80');

  await page.reload();
  await openScreenTime(page);
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mizan.preview.screen-time.v1'))
  );
  expect(saved.apps).toEqual([]);
  expect(saved.removedApps).toBeUndefined();
  expect(saved.totals['2026-12-13']).toBe(80);
});

test('Screen time and Expenses fields stay inside their cards on a phone (BUG-051, BUG-052)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date(2026, 11, 15, 12));
  await page.goto('/dashboard');
  await openScreenTime(page);
  await page.getByLabel('App name').fill('Instagram');
  await page.getByRole('button', { name: 'Add app' }).click();
  const inside = async (field, card) => {
    const f = await field.boundingBox();
    const c = await card.boundingBox();
    expect(f.x).toBeGreaterThanOrEqual(c.x);
    expect(f.x + f.width).toBeLessThanOrEqual(c.x + c.width + 0.5);
  };
  await inside(
    page.getByLabel('Phone off at'),
    page.getByRole('region', { name: 'Today’s screen time' })
  );

  // The day switch: arrows on one row with the date, "Back to today" on its own full row.
  await page.getByRole('button', { name: 'Previous day' }).click();
  const prev = await page.getByRole('button', { name: 'Previous day' }).boundingBox();
  const next = await page.getByRole('button', { name: 'Next day' }).boundingBox();
  const back = await page.getByRole('button', { name: 'Back to today' }).boundingBox();
  expect(Math.abs(prev.y - next.y)).toBeLessThan(1);
  expect(back.y).toBeGreaterThan(prev.y + prev.height - 1);
  expect(back.width).toBeGreaterThan(next.x + next.width - prev.x - 2);

  await page.goto('/dashboard?view=finance');
  await expect(page.getByLabel('Date', { exact: true }).first()).toBeVisible();
  const date = page.getByLabel('Date', { exact: true }).first();
  await inside(date, date.locator('xpath=ancestor::form[1]'));
});
