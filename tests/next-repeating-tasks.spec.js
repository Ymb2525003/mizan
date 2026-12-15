const { test, expect } = require('./fixtures');

// Repeating tasks (milestone 010). Dates are worked out from the browser's today, as the planner does.
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const weekDay = (page, index) => page.locator('.week-day').nth(index);
const readPlan = page =>
  page.evaluate(() => JSON.parse(localStorage.getItem('mizan.preview.plan.v1')));

async function addRepeating(page, dayIndex, title, repeat, until) {
  await weekDay(page, dayIndex)
    .getByRole('button', { name: new RegExp('Add task on ' + days[dayIndex]) })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Task title').fill(title);
  await dialog.getByLabel('Repeat', { exact: true }).selectOption(repeat);
  if (until) await dialog.getByLabel('Repeat until').fill(until);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
}

test('a weekly task shows on the same day every week and each week is ticked on its own', async ({
  page,
}) => {
  await page.goto('/dashboard?view=week');
  await addRepeating(page, 0, 'Gym', 'weekly');
  await expect(weekDay(page, 0).getByRole('button', { name: 'Mark Gym complete' })).toBeVisible();
  await expect(weekDay(page, 1).getByRole('button', { name: /Gym/ })).toHaveCount(0);
  await expect(weekDay(page, 0).getByText(/repeats every week/)).toBeAttached();

  await page.getByRole('button', { name: 'Next Week' }).click();
  await weekDay(page, 0).getByRole('button', { name: 'Mark Gym complete' }).click();
  await expect(
    weekDay(page, 0).getByRole('button', { name: 'Mark Gym incomplete' })
  ).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await page.getByRole('button', { name: 'Next Week' }).click();
  await expect(weekDay(page, 0).getByRole('button', { name: 'Mark Gym incomplete' })).toBeVisible();
  await page.getByRole('button', { name: 'Previous Week' }).click();
  await expect(weekDay(page, 0).getByRole('button', { name: 'Mark Gym complete' })).toBeVisible();

  const plan = await readPlan(page);
  expect(plan.tasks).toHaveLength(1);
  expect(plan.tasks[0].repeat.every).toBe('weekly');
  expect(plan.tasks[0].repeat.done).toHaveLength(1);
});

test('weekdays skip Saturday and Sunday, and an end date stops the task', async ({ page }) => {
  await page.goto('/dashboard?view=week');
  await page.getByRole('button', { name: 'Next Week' }).click();
  await addRepeating(page, 0, 'Stand-up', 'weekdays');
  for (let i = 0; i < 7; i++)
    await expect(
      weekDay(page, i).getByRole('button', { name: 'Mark Stand-up complete' })
    ).toHaveCount(i < 5 ? 1 : 0);

  // End it on Wednesday of the same week: Thursday and Friday no longer show it.
  const plan = await readPlan(page);
  const monday = plan.tasks[0].date;
  const wednesday = new Date(monday + 'T12:00:00');
  wednesday.setDate(wednesday.getDate() + 2);
  const until = wednesday.toISOString().slice(0, 10);
  await weekDay(page, 0)
    .getByRole('button', { name: /^Stand-up/ })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'All of them' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit repeating task' });
  await dialog.getByLabel('Repeat until').fill(until);
  await dialog.getByRole('button', { name: 'Save' }).click();
  for (let i = 0; i < 5; i++)
    await expect(
      weekDay(page, i).getByRole('button', { name: 'Mark Stand-up complete' })
    ).toHaveCount(i < 3 ? 1 : 0);
});

test('an end date before the first date is refused with a message', async ({ page }) => {
  await page.goto('/dashboard?view=week');
  await weekDay(page, 2)
    .getByRole('button', { name: /Add task on Wednesday/ })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Task title').fill('Read');
  await dialog.getByLabel('Repeat', { exact: true }).selectOption('daily');
  await expect(dialog.getByText('Starts on')).toBeVisible();
  await dialog.getByLabel('Task date').fill('2030-03-10');
  await dialog.getByLabel('Repeat until').fill('2030-03-01');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.locator('.field-error')).toHaveText(
    'Choose an end date on or after the first date'
  );
  await expect(dialog.getByLabel('Repeat until')).toBeFocused();
  expect((await readPlan(page))?.tasks ?? []).toHaveLength(0);
});

test('editing asks: only this day changes one week, all of them changes every week', async ({
  page,
}) => {
  await page.goto('/dashboard?view=week');
  await addRepeating(page, 2, 'Review notes', 'weekly');

  await weekDay(page, 2)
    .getByRole('button', { name: /^Review notes/ })
    .click();
  const scope = page.getByRole('dialog', { name: 'Edit repeating task' });
  await expect(scope.getByText(/repeats every week/)).toBeVisible();
  await scope.getByRole('button', { name: /^Only / }).click();
  const one = page.getByRole('dialog');
  await expect(one.getByLabel('Repeat', { exact: true })).toHaveCount(0);
  await one.getByLabel('Task title').fill('Review notes (short)');
  await one.getByRole('button', { name: 'Save' }).click();
  await expect(
    weekDay(page, 2).getByRole('button', { name: 'Mark Review notes (short) complete' })
  ).toBeVisible();
  await expect(
    weekDay(page, 2).getByRole('button', { name: 'Mark Review notes complete' })
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Next Week' }).click();
  await expect(
    weekDay(page, 2).getByRole('button', { name: 'Mark Review notes complete' })
  ).toBeVisible();

  await weekDay(page, 2)
    .getByRole('button', { name: /^Review notes/ })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'All of them' }).click();
  const all = page.getByRole('dialog', { name: 'Edit repeating task' });
  await all.getByLabel('Task title').fill('Review all notes');
  await all.getByLabel('Task time').fill('20:00');
  await all.getByRole('button', { name: 'Save' }).click();
  await expect(
    weekDay(page, 2).getByRole('button', { name: 'Mark Review all notes complete' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Next Week' }).click();
  await expect(weekDay(page, 2).getByText('20:00')).toBeVisible();
  // The week that was changed on its own keeps its own title.
  await page
    .locator('.week-page .plan-actions')
    .getByRole('button', { name: 'Today', exact: true })
    .click();
  await expect(
    weekDay(page, 2).getByRole('button', { name: 'Mark Review notes (short) complete' })
  ).toBeVisible();
});

test('deleting asks: only this day removes one week, all of them removes the task', async ({
  page,
}) => {
  await page.goto('/dashboard?view=week');
  await addRepeating(page, 3, 'Call home', 'weekly');

  await weekDay(page, 3).getByRole('button', { name: 'Delete Call home' }).click();
  const scope = page.getByRole('dialog', { name: 'Delete repeating task?' });
  await scope.getByRole('button', { name: 'Cancel' }).click();
  await expect(
    weekDay(page, 3).getByRole('button', { name: 'Mark Call home complete' })
  ).toBeVisible();

  await weekDay(page, 3).getByRole('button', { name: 'Delete Call home' }).click();
  await scope.getByRole('button', { name: /^Only / }).click();
  await expect(
    weekDay(page, 3).getByRole('button', { name: 'Mark Call home complete' })
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Next Week' }).click();
  await expect(
    weekDay(page, 3).getByRole('button', { name: 'Mark Call home complete' })
  ).toBeVisible();

  await weekDay(page, 3).getByRole('button', { name: 'Delete Call home' }).click();
  await scope.getByRole('button', { name: 'Delete all of them' }).click();
  await expect(weekDay(page, 3).getByRole('button', { name: /Call home/ })).toHaveCount(0);
  expect((await readPlan(page)).tasks).toHaveLength(0);
});

test('a single task can be made repeating later, and the Tasks list shows the coming days', async ({
  page,
}) => {
  await page.goto('/dashboard?view=tasks');
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Task title').fill('Water plants');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Mark Water plants complete' })).toHaveCount(1);

  await page.getByRole('button', { name: 'Edit Water plants' }).click();
  await dialog.getByLabel('Repeat', { exact: true }).selectOption('daily');
  await dialog.getByRole('button', { name: 'Save' }).click();
  // Today plus the next 14 days.
  await expect(page.getByRole('button', { name: 'Mark Water plants complete' })).toHaveCount(15);
  await expect(page.getByText('0 open today and overdue')).toHaveCount(0);
  await expect(page.getByText('1 open today and overdue')).toBeVisible();
});
