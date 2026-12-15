const { test, expect } = require('./fixtures');

async function openFitness(page) {
  await page.getByRole('button', { name: /^(Fitness|Fitness & energy)$/i }).click();
  await expect(page.getByRole('heading', { name: 'Body, fuel & momentum' })).toBeVisible();
}

test('fitness routines, completed sets, weekly goal and workout history persist without touching legacy data', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.goto('/dashboard');
  await openFitness(page);
  await page.getByRole('button', { name: 'Goals', exact: true }).click();
  await page.getByLabel('Weekly workout goal').fill('4');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByLabel('Routine name').fill('Strength A');
  await page.getByLabel('Exercise').fill('Squat');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByLabel('Squat set 1 weight').fill('42');
  await page.getByLabel('Squat set 1 reps').fill('8');
  await page.getByRole('button', { name: 'Create routine' }).click();
  await page.getByRole('button', { name: 'Start Strength A' }).click();
  await page.getByLabel('Complete set 1').check();
  await page.getByRole('button', { name: 'Add set to Squat' }).click();
  await page.getByLabel('Complete set 2').check();
  await page.getByRole('button', { name: 'Finish and save workout' }).click();
  await expect(page.getByText('1/4 workouts this week')).toBeVisible();
  await expect(page.getByText(/2 completed sets/)).toBeVisible();
  await page.reload();
  await openFitness(page);
  await expect(page.getByText('Strength A', { exact: true })).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('malformed isolated fitness data remains untouched', async ({ page }) => {
  const invalid = JSON.stringify({ weeklyGoal: 99, routines: [], sessions: [] });
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.fitness.v1', value),
    invalid
  );
  await page.goto('/dashboard');
  await openFitness(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Fitness data could not be read' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create routine' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.fitness.v1'))).toBe(invalid);
});

test('a stale fitness snapshot is not overwritten', async ({ page }) => {
  await page.goto('/dashboard');
  await openFitness(page);
  await page.getByLabel('Routine name').fill('Stale routine');
  await page.getByLabel('Exercise').fill('Press');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const competing = JSON.stringify({ weeklyGoal: 3, routines: [], sessions: [] });
  await page.evaluate(value => localStorage.setItem('mizan.preview.fitness.v1', value), competing);
  await page.getByRole('button', { name: 'Create routine' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Fitness changed in another tab' })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.fitness.v1'))).toBe(
    competing
  );
});

test('a routine with no exercise marks and focuses the exercise field', async ({ page }) => {
  await page.goto('/dashboard');
  await openFitness(page);
  await page.getByLabel('Routine name').fill('Empty routine');
  await page.getByRole('button', { name: 'Create routine' }).click();
  const field = page.locator('#fitness-exercise-name');
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Add at least one exercise' })
  ).toBeVisible();
  expect(await page.getByLabel('Routine name').getAttribute('maxlength')).toBe('200');
});

test('fitness controls fit on a phone and retain confirmed deletion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await openFitness(page);
  await page.getByLabel('Routine name').fill('Phone routine');
  await page.getByLabel('Exercise').fill('Lunge');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('button', { name: 'Create routine' }).click();
  await page.getByRole('button', { name: 'Delete Phone routine' }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('Phone routine', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
});

test('the fitness dashboard shares saved goals, weight and hydration with daily history', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem('mizan.preview.theme.v1', 'light');
    if (localStorage.getItem('mizan.preview.fitness.v1') === null) {
      localStorage.setItem(
        'mizan.preview.fitness.v1',
        '{"weeklyGoal":5,"routines":[],"sessions":[]}'
      );
    }
  });
  await page.clock.setFixedTime(new Date(2026, 11, 2, 12));
  await page.goto('/dashboard');
  await openFitness(page);
  await expect(page.getByText('Log two weigh-ins to see your trend.')).toBeVisible();
  await page.getByRole('button', { name: 'Fitness check-in', exact: true }).click();
  await expect(page.getByLabel('Weekly workout goal')).toHaveValue('5');
  await page.getByLabel('Fitness objective').selectOption('Maintain');
  await page.getByLabel('Daily water goal (ml)').fill('250');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Maintain · 5 sessions per week · 0.25 L water goal')).toBeVisible();
  await page.getByRole('button', { name: '+ 250 ml' }).click();
  await page.getByRole('button', { name: '+ 250 ml' }).click();
  await expect(page.getByText('200% of 0.25 L target')).toBeVisible();
  await expect(page.getByText('1/7', { exact: true })).toBeVisible();
  for (const entry of [
    { amount: '70.5', day: '2026-12-01' },
    { amount: '71', day: '2026-12-02' },
  ]) {
    await page.getByRole('button', { name: /Log weight/ }).click();
    await page.getByLabel('Weight (kg)', { exact: true }).fill(entry.amount);
    await page.getByLabel('Measurement date').fill(entry.day);
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  }
  await expect(page.getByRole('img', { name: '1 Dec, 70.5 kg; 2 Dec, 71 kg' })).toBeVisible();
  await expect(page.getByText('+0.5 kg since last weigh-in')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('fitness-light-desktop.png') });
  const history = page.getByRole('region', { name: 'Your last 7 days' });
  await expect(history.getByRole('button', { name: 'Water 0.5 L for Today' })).toBeVisible();
  await expect(history.getByRole('button', { name: 'Weight 70.5 kg for 1 Dec' })).toBeVisible();
  await history.getByRole('button', { name: /Older/ }).click();
  await expect(history.getByRole('button', { name: /Weight .* for 1 Dec/ })).toHaveCount(0);
  await history.getByRole('button', { name: 'Today', exact: true }).first().click();
  await page.reload();
  await openFitness(page);
  await expect(page.getByText('200% of 0.25 L target')).toBeVisible();
  await expect(history.getByRole('button', { name: 'Weight 71 kg for Today' })).toBeVisible();
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath('fitness-light-phone.png'), fullPage: true });
});

test('custom tracker entries persist and removal retains dated history', async ({ page }) => {
  await page.goto('/dashboard');
  await openFitness(page);
  await page.getByRole('button', { name: /Add column/ }).click();
  await page.getByLabel('Tracker name').fill('Protein');
  await page.getByLabel('Tracker type').selectOption('number');
  await page.getByLabel('Unit', { exact: true }).fill('g');
  await page.getByLabel('Daily target').fill('100');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Protein — for Today' }).click();
  await page.getByLabel('Protein (g)').fill('90.5');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Protein 90.5 g for Today' })).toBeVisible();
  await page.getByRole('button', { name: 'Goals', exact: true }).click();
  await expect(page.getByText('Goal 100 g')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Protein' }).click();
  await page.getByLabel('Tracker name').fill('Protein total');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Protein total 90.5 g for Today' })).toBeVisible();
  await page.getByRole('button', { name: 'Goals', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Protein total' }).click();
  await page.getByRole('button', { name: 'Remove tracker', exact: true }).click();
  await page.reload();
  await openFitness(page);
  await expect(page.getByRole('button', { name: /Protein total .* for Today/ })).toHaveCount(0);
  await expect(page.getByText('90.5 g', { exact: false })).toBeVisible();
});

test('empty Log weight names the missing field inline instead of the browser bubble', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openFitness(page);
  await page.getByRole('button', { name: 'Log weight' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log weight' });
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  const weight = dialog.getByLabel('Weight (kg)');
  await expect(dialog.getByRole('alert')).toHaveText('Enter your weight');
  await expect(weight).toHaveAttribute('aria-invalid', 'true');
  await expect(weight).toBeFocused();
  expect(await weight.evaluate(element => element.form.noValidate)).toBe(true);
  await weight.fill('70');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});
