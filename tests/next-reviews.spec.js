const { test, expect } = require('./fixtures');

const reviewKey = 'mizan.preview.reviews.v1';
const legacyKey = 'lifepulse.os.v2';
const today = new Date('2026-12-31T12:00:00+08:00');
test.use({ timezoneId: 'Asia/Kuala_Lumpur' });

async function openReview(page) {
  await page.getByRole('button', { name: 'Weekly review', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Look back, then plan' })).toBeVisible();
}

async function openImport(page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByText('Import legacy weekly review', { exact: true }).click();
}

function rating(page, question) {
  return page.getByLabel('Rating for ' + question, { exact: true });
}

test('reviews keep ratings and multiline notes, support editing and preserve archived responses on rollover', async ({
  page,
}) => {
  await page.clock.install({ time: today });
  await page.addInitScript(key => localStorage.setItem(key, '{"v":2,"keep":"legacy"}'), legacyKey);
  await page.goto('/dashboard');
  await openReview(page);
  await expect(page.getByText('Weekly review · 28 Dec 2026 – 3 Jan 2027')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Top priority for next week' })).toBeVisible();
  await page.getByRole('button', { name: 'Add question', exact: true }).click();
  await page.getByLabel('Review question', { exact: true }).fill('What mattered?');
  await page.getByRole('button', { name: 'Save question' }).click();
  await rating(page, 'What mattered?').selectOption('8');
  await rating(page, 'What went well this week?').selectOption('6');
  await rating(page, 'What caused friction?').selectOption('9');
  await expect(page.getByText('7.67/10', { exact: true })).toBeVisible();
  await rating(page, 'What caused friction?').selectOption('');
  await expect(page.locator('.review-score output')).toHaveText('7/10');
  const note = 'Protected quiet mornings.\nKeep the first hour free.';
  await page.getByLabel('Note for What mattered?').fill(note);
  await page.getByLabel('Note for What caused friction?').fill('A note without a rating');
  await page.getByRole('button', { name: 'Complete review' }).click();
  await expect(page.getByText('Weekly review saved.', { exact: true })).toBeVisible();

  await page.reload();
  await openReview(page);
  await expect(page.getByLabel('Note for What mattered?')).toHaveValue(note);
  await expect(page.getByLabel('Note for What caused friction?')).toHaveValue(
    'A note without a rating'
  );
  await page.getByRole('button', { name: 'Edit question: What mattered?' }).click();
  await page.getByLabel('Review question', { exact: true }).fill('What truly mattered?');
  await page.getByRole('button', { name: 'Save question' }).click();
  await expect(rating(page, 'What truly mattered?')).toHaveValue('8');
  await page.getByRole('button', { name: 'Update review' }).click();
  await page.getByRole('button', { name: 'Remove question: What truly mattered?' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Remove question', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'What truly mattered?' })).toHaveCount(0);
  await expect(page.locator('.review-score output')).toHaveText('6/10');

  await page.clock.setSystemTime(new Date('2027-01-04T00:00:00+08:00'));
  await page.clock.fastForward(1200);
  await expect(page.getByText('Weekly review · 4 Jan – 10 Jan')).toBeVisible();
  await expect(rating(page, 'What went well this week?')).toHaveValue('');
  await page.getByRole('button', { name: 'Previous review week' }).click();
  await expect(page.getByRole('button', { name: 'Next review week' })).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'What truly mattered?' })).toBeVisible();
  // Past weeks stay editable (BUG-056), so the note is in its box.
  await expect(page.getByLabel('Note for What truly mattered?')).toHaveValue(note);
  expect(await page.evaluate(key => localStorage.getItem(key), legacyKey)).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('review figures use dated planner, fitness and ledger data and update after a task changes', async ({
  page,
}) => {
  await page.clock.setFixedTime(today);
  await page.addInitScript(() => {
    const task = (id, title, date, done, duration) => ({
      id,
      title,
      date,
      done,
      duration,
      focus: true,
      tag: 'Work',
      time: '',
      description: '',
    });
    localStorage.setItem(
      'mizan.preview.plan.v1',
      JSON.stringify({
        v: 1,
        events: [],
        avoidance: [{ id: 'avoid', name: 'Avoid', tag: 'Health', days: {} }],
        habits: [
          {
            id: 'habit',
            name: 'Read',
            tag: 'Personal',
            days: { '2026-12-28': true, '2026-12-29': true, '2027-01-01': true },
          },
        ],
        tasks: [
          task('focus', 'Focus reading', '2026-12-31', true, 150),
          task('pending', 'Pending focus', '2026-12-31', false, 45),
          task('other', 'Previous focus', '2026-12-27', true, 60),
        ],
      })
    );
    const session = (id, date, done) => ({
      id,
      date,
      routineName: 'Workout',
      exercises: [
        {
          id: 'lift',
          name: 'Lift',
          sets: [
            { id: 'one', weight: 50, reps: 10, done },
            { id: 'two', weight: 80, reps: 10, done: false },
          ],
        },
      ],
    });
    localStorage.setItem(
      'mizan.preview.fitness.v1',
      JSON.stringify({
        weeklyGoal: 2,
        routines: [],
        sessions: [
          session('done', '2027-01-01', true),
          session('plan', '2026-12-31', false),
          session('later', '2027-01-04', true),
        ],
      })
    );
    localStorage.setItem(
      'mizan.preview.finance.v1',
      JSON.stringify({
        categories: [{ id: 'category', name: 'Charity', color: 'rose' }],
        expenses: [
          {
            id: 'linked',
            date: '2026-12-31',
            title: 'Sadaqah',
            categoryId: 'category',
            amount: 25,
            sadaqah: true,
          },
          {
            id: 'manual',
            date: '2026-12-31',
            title: 'Expense',
            categoryId: 'category',
            amount: 53,
            sadaqah: false,
          },
        ],
      })
    );
    localStorage.setItem(
      'mizan.preview.spirituality.v1',
      JSON.stringify({
        practiceDay: '2026-12-31',
        practices: [],
        quran: { today: 0, goal: 1, page: 1 },
        sadaqah: [
          { id: 'linked', date: '2026-12-31', amount: 25, note: '', ledger: true },
          { id: 'linked2', date: '2026-12-31', amount: 2, note: '', ledger: true },
          { id: 'unlinked', date: '2026-12-31', amount: 100, note: '', ledger: false },
        ],
      })
    );
  });
  await page.goto('/dashboard');
  await openReview(page);
  const cards = page.getByRole('group', { name: 'Weekly performance' }).locator('.life-stat');
  await expect(cards.locator('strong')).toHaveText(['50%', '1/2', '2h 30m', '1', /RM\s*80\.00/]);
  await expect(cards.nth(3)).toContainText('500 kg lifted');
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page.getByRole('button', { name: 'Mark Pending focus complete' }).click();
  await openReview(page);
  await expect(cards.locator('strong')).toHaveText(['70%', '2/2', '3h 15m', '1', /RM\s*80\.00/]);
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('button', { name: 'Mark Pending focus incomplete' }).click();
  await page.getByRole('button', { name: 'To do', exact: true }).click();
  await page.getByRole('button', { name: /Pending focus.*45m/ }).click();
  await page.getByLabel('Task date').fill('2027-01-04');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await openReview(page);
  await expect(cards.locator('strong')).toHaveText(['70%', '1/1', '2h 30m', '1', /RM\s*80\.00/]);

  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page.getByLabel('Add a task').fill('New weekly task');
  await page.getByRole('button', { name: 'Save quick task' }).click();
  await openReview(page);
  await expect(cards.locator('strong')).toHaveText(['50%', '1/2', '2h 30m', '1', /RM\s*80\.00/]);
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page.getByRole('button', { name: 'Delete New weekly task' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete task' }).click();
  await openReview(page);
  await expect(cards.locator('strong')).toHaveText(['70%', '1/1', '2h 30m', '1', /RM\s*80\.00/]);
});

test('legacy import is repeatable, retains removed questions in history and protects newer notes', async ({
  page,
}) => {
  await page.clock.setFixedTime(today);
  const legacy = JSON.stringify({
    v: 2,
    review: {
      questions: [{ id: 'q1', prompt: 'How was focus?' }],
      drafts: { '2026-12-28': { q1: { note: 'Old note', rating: 7 } } },
      done: [
        {
          week: '2026-12-21',
          at: '2026-12-27',
          answers: [
            { id: 'removed', prompt: 'Historic question', note: 'Earlier answer', rating: 8 },
          ],
        },
      ],
    },
  });
  await page.addInitScript(({ key, legacy }) => localStorage.setItem(key, legacy), {
    key: legacyKey,
    legacy,
  });
  await page.goto('/dashboard');
  await openImport(page);
  await page.getByLabel('Legacy review planner JSON').fill(legacy);
  await page.getByRole('button', { name: 'Import review copy' }).click();
  await expect(page.getByText('Imported 3 review records.')).toBeVisible();
  await openReview(page);
  await page.getByLabel('Note for How was focus?').fill('New note');
  await page.getByRole('button', { name: /^Open review for Week of 21 Dec/ }).click();
  await expect(page.getByRole('heading', { name: 'Historic question' })).toBeVisible();
  await expect(page.getByText('Earlier answer')).toBeVisible();
  await openImport(page);
  await page.getByLabel('Legacy review planner JSON').fill(legacy);
  await page.getByRole('button', { name: 'Import review copy' }).click();
  await expect(page.getByText('Imported 0 review records.')).toBeVisible();
  const previous = await page.evaluate(key => localStorage.getItem(key), reviewKey);
  await page
    .getByLabel('Legacy review planner JSON')
    .fill('{"v":2,"review":{"questions":[{"id":"q1"}]}}');
  await page.getByRole('button', { name: 'Import review copy' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Nothing was imported' })).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), legacyKey)).toBe(legacy);
  expect(await page.evaluate(key => localStorage.getItem(key), reviewKey)).toBe(previous);
  await openReview(page);
  await expect(page.getByLabel('Note for How was focus?')).toHaveValue('New note');
});

test('invalid stored reviews are preserved and an explicitly empty list stays empty', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await page.evaluate(key => localStorage.setItem(key, '{broken'), reviewKey);
  await openReview(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Review data could not be read' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add question' })).toHaveCount(0);
  expect(await page.evaluate(key => localStorage.getItem(key), reviewKey)).toBe('{broken');
  await page.evaluate(
    key => localStorage.setItem(key, '{"questions":[],"drafts":{},"completed":[]}'),
    reviewKey
  );
  await page.getByRole('button', { name: 'Today', exact: true }).filter({ visible: true }).click();
  await openReview(page);
  await expect(page.getByText('Add a question to start rating your week.')).toBeVisible();
  await expect(page.getByText('Unrated', { exact: true })).toBeVisible();
});

test('empty Save question names the missing field inline instead of the browser bubble', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openReview(page);
  await page.getByRole('button', { name: 'Add question', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save question' }).click();
  const question = dialog.getByRole('textbox', { name: /^Review question/ });
  await expect(dialog.getByRole('alert')).toHaveText('Enter a question');
  await expect(question).toHaveAttribute('aria-invalid', 'true');
  await expect(question).toBeFocused();
  expect(await question.evaluate(element => element.form.noValidate)).toBe(true);
  await question.fill('What mattered?');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

test('past weekly reviews stay listed on the page and open for editing', async ({ page }) => {
  const store = {
    questions: [{ id: 'q1', prompt: 'How was focus?' }],
    drafts: {},
    completed: [
      {
        week: '2026-01-05',
        at: '2026-01-11',
        answers: [{ questionId: 'q1', prompt: 'How was focus?', rating: 8, note: 'Good week' }],
      },
    ],
  };
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    },
    [reviewKey, JSON.stringify(store)]
  );
  await page.goto('/dashboard?view=review');
  const past = page.getByRole('region', { name: 'Past reviews' });
  // Last week is listed too, as skipped.
  await expect(past.getByRole('listitem')).toHaveCount(2);
  await expect(past.getByText(/Completed · rating 8/)).toBeVisible();
  await past.getByRole('button', { name: /^Open review for Week of 5 Jan/ }).click();
  await expect(page.getByLabel('Note for How was focus?')).toHaveValue('Good week');
  await expect(
    past.getByRole('button', { name: /^Open review for Week of 5 Jan/ })
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Note for How was focus?').fill('Good week, late start');
  await page.getByRole('button', { name: 'Update review' }).click();
  await expect(page.getByText('Weekly review updated.', { exact: true })).toBeVisible();
  await past.getByRole('button', { name: 'Back to this week' }).click();
  await expect(page.getByLabel('Note for How was focus?')).toHaveValue('');
});

test('a skipped week can be opened and filled in later (BUG-056)', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-21T09:28:00+08:00') });
  await page.goto('/dashboard?view=review');
  await expect(page.getByText('Weekly review · 21 Dec – 27 Dec')).toBeVisible();
  const past = page.getByRole('region', { name: 'Past reviews' });
  // Nothing was saved last week, yet it is listed and says how to fill it in.
  await expect(past.getByRole('listitem')).toHaveCount(1);
  await expect(past.getByText('Skipped · open it to fill it in')).toBeVisible();
  await past.getByRole('button', { name: 'Open review for Week of 14 Dec 2026' }).click();
  await expect(page.getByText('Weekly review · 14 Dec – 20 Dec')).toBeVisible();
  await expect(page.getByText('You skipped this week. Answers save as you type.')).toBeVisible();

  await rating(page, 'What went well this week?').selectOption('7');
  // The other questions stay after the first answer.
  await rating(page, 'What caused friction?').selectOption('5');
  await page.getByLabel('Note for Top priority for next week').fill('Finish the report');
  await expect(page.locator('.review-score output')).toHaveText('6/10');
  await page.getByRole('button', { name: 'Complete review' }).click();
  await expect(page.getByText('Weekly review saved.', { exact: true })).toBeVisible();
  await expect(past.getByText(/Completed · rating 6/)).toBeVisible();

  await page.reload();
  await page
    .getByRole('region', { name: 'Past reviews' })
    .getByRole('button', { name: 'Open review for Week of 14 Dec 2026' })
    .click();
  await expect(rating(page, 'What went well this week?')).toHaveValue('7');
  await expect(page.getByLabel('Note for Top priority for next week')).toHaveValue(
    'Finish the report'
  );
  // This week's answers were not touched.
  await page.getByRole('button', { name: 'Back to this week' }).click();
  await expect(rating(page, 'What went well this week?')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Next review week' })).toBeDisabled();
});

test('questions on a past week can be added, edited and removed for that week only', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-21T09:28:00+08:00') });
  await page.goto('/dashboard?view=review');
  const past = page.getByRole('region', { name: 'Past reviews' });
  await past.getByRole('button', { name: 'Open review for Week of 14 Dec 2026' }).click();
  await expect(page.getByText('Weekly review · 14 Dec – 20 Dec')).toBeVisible();
  const dialog = page.getByRole('dialog');

  await page.getByRole('button', { name: 'Edit question: What caused friction?' }).click();
  await expect(dialog.getByText('Only the week of 14 Dec changes.')).toBeVisible();
  await dialog.getByLabel('Review question').fill('What slowed me down?');
  await dialog.getByRole('button', { name: 'Save question' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'What slowed me down?' })).toBeVisible();

  await page.getByRole('button', { name: 'Remove question: Top priority for next week' }).click();
  await expect(dialog).toContainText('from the week of 14 Dec?');
  await dialog.getByRole('button', { name: 'Remove question', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Top priority for next week' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Add question', exact: true }).click();
  await dialog.getByLabel('Review question').fill('Did I sleep well?');
  await dialog.getByRole('button', { name: 'Save question' }).click();
  await rating(page, 'Did I sleep well?').selectOption('8');
  await rating(page, 'What went well this week?').selectOption('7');
  await expect(page.locator('.review-score output')).toHaveText('7.5/10');
  await page.getByRole('button', { name: 'Complete review' }).click();
  await expect(page.getByText('Weekly review saved.', { exact: true })).toBeVisible();

  // This week keeps its own questions.
  await page.getByRole('button', { name: 'Back to this week' }).click();
  for (const prompt of [
    'What went well this week?',
    'What caused friction?',
    'Top priority for next week',
  ])
    await expect(page.getByRole('heading', { name: prompt })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What slowed me down?' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Did I sleep well?' })).toHaveCount(0);

  // A completed past week can still change its questions, and it is saved.
  await page.reload();
  await page
    .getByRole('region', { name: 'Past reviews' })
    .getByRole('button', { name: 'Open review for Week of 14 Dec 2026' })
    .click();
  await expect(page.getByRole('heading', { name: 'What slowed me down?' })).toBeVisible();
  await expect(rating(page, 'Did I sleep well?')).toHaveValue('8');
  await page.getByRole('button', { name: 'Remove question: Did I sleep well?' }).click();
  await dialog.getByRole('button', { name: 'Remove question', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Did I sleep well?' })).toHaveCount(0);
  await expect(page.locator('.review-score output')).toHaveText('7/10');

  // Removing every question leaves the week empty instead of bringing the questions back.
  for (const prompt of ['What went well this week?', 'What slowed me down?']) {
    await page.getByRole('button', { name: 'Remove question: ' + prompt }).click();
    await dialog.getByRole('button', { name: 'Remove question', exact: true }).click();
  }
  await expect(
    page.getByText('No questions for this week. Add one to fill this week in.')
  ).toBeVisible();
});
