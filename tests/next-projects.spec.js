const { test, expect } = require('./fixtures');

async function openProjects(page) {
  // isVisible() does not wait: first wait until the planner has opened, or a phone run can skip More (ENV-006).
  await expect(page.locator('#main-content h1')).toBeVisible();
  const more = page.getByRole('button', { name: 'More', exact: true });
  if (await more.isVisible()) await more.click();
  await page.getByRole('button', { name: 'Work & projects', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Deep work, shipped' })).toBeVisible();
}

test('projects and milestones persist, can be edited and deleted without touching legacy data', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('lifepulse.os.v2', '{"v":2,"keep":"legacy"}')
  );
  await page.goto('/dashboard');
  await openProjects(page);
  await expect(page.getByLabel('Project name')).toHaveCount(0);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel('Project name').fill('Ship portfolio');
  await page.getByLabel('Outcome (optional)').fill('A published portfolio site.');
  await page.getByLabel('Due date').fill('2026-12-10');
  await page.getByRole('dialog').getByLabel('Tag').selectOption('Work');
  await page.getByRole('button', { name: 'Add project' }).click();
  await expect(page.getByRole('heading', { name: 'Ship portfolio' })).toBeVisible();
  await page.getByLabel('New milestone for Ship portfolio').fill('Publish homepage');
  await page.getByRole('button', { name: 'Add milestone' }).click();
  await page.getByRole('button', { name: 'Mark Publish homepage complete' }).click();
  await expect(
    page.getByRole('progressbar', { name: 'Milestones for Ship portfolio' })
  ).toHaveAttribute('value', '1');
  await page.reload();
  await openProjects(page);
  await page.getByRole('button', { name: 'Edit Ship portfolio' }).click();
  await expect(page.getByLabel('Due date')).toHaveValue('2026-12-10');
  await page.getByLabel('Project name').fill('Ship revised portfolio');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.getByRole('button', { name: 'Delete milestone Publish homepage' }).click();
  await expect(page.getByText('0/0', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Ship revised portfolio' }).click();
  await page.getByRole('button', { name: 'Delete project', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel deletion' }).click();
  await expect(page.getByText('Ship revised portfolio', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete project', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('Ship revised portfolio', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).toBe(
    '{"v":2,"keep":"legacy"}'
  );
});

test('invalid stored projects are not overwritten', async ({ page }) => {
  const invalid = JSON.stringify([
    {
      id: 'duplicate',
      name: 'Invalid date',
      outcome: '',
      due: '2026-02-30',
      tag: 'Work',
      milestones: [
        { id: 'm', title: 'One', done: false },
        { id: 'm', title: 'Duplicate', done: false },
      ],
    },
  ]);
  await page.addInitScript(
    value => localStorage.setItem('mizan.preview.projects.v1', value),
    invalid
  );
  await page.goto('/dashboard');
  await openProjects(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Project data could not be read' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add project' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mizan.preview.projects.v1'))).toBe(
    invalid
  );
});

test('projects are usable without horizontal overflow at desktop, tablet and phone widths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await openProjects(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel('Project name').fill('Phone project');
  await page.getByRole('button', { name: 'Add project' }).click();
  await expect(page.getByText('No deadline')).toBeVisible();
  const milestone = page.getByLabel('New milestone for Phone project');
  await milestone.fill('Phone milestone ' + 'long'.repeat(45));
  await milestone.press('Enter');
  await expect(page.getByText(/^Phone milestone long/)).toBeVisible();
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  }
});

test('work task edits, completion and deletion use the same records as Tasks', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    if (localStorage.getItem('mizan.preview.plan.v1')) return;
    localStorage.setItem('mizan.preview.theme.v1', 'light');
    localStorage.setItem(
      'mizan.preview.projects.v1',
      JSON.stringify([
        {
          id: 'release',
          name: 'Release checklist',
          outcome: 'Prepare the next release for review.',
          tag: 'Work',
          due: '',
          milestones: [
            { id: 'first', title: 'Review release notes', done: true },
            { id: 'second', title: 'Verify release build', done: false },
          ],
        },
      ])
    );
    const task = {
      date: '2000-01-01',
      time: '09:00',
      tag: 'Work',
      description: '',
      done: false,
      duration: 120,
      focus: true,
    };
    localStorage.setItem(
      'mizan.preview.plan.v1',
      JSON.stringify({
        v: 1,
        tasks: [
          { ...task, id: 'work', title: 'Launch the work release' },
          { ...task, id: 'work-delete', title: 'Remove old work item' },
          { ...task, id: 'personal', title: 'Personal item', tag: 'Personal' },
        ],
        events: [],
        habits: [],
        avoidance: [],
      })
    );
  });
  await page.goto('/dashboard');
  await openProjects(page);
  const work = page.getByRole('region', { name: 'Open work tasks' });
  await expect(page.getByText('2 overdue')).toBeVisible();
  await expect(work.getByText('Personal item')).toHaveCount(0);
  await expect(
    work.getByRole('button', { name: /Launch the work release.*120m · Deep focus/ })
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Release checklist' })).toBeVisible();
  const check = await work
    .getByRole('button', { name: 'Mark Launch the work release complete' })
    .boundingBox();
  expect(check.width).toBeCloseTo(check.height);
  await page.screenshot({ path: testInfo.outputPath('work-light-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    work.getByRole('button', { name: /Launch the work release.*120m · Deep focus/ })
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('work-light-phone.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await work.getByRole('button', { name: 'Edit Launch the work release' }).click();
  await page.getByLabel('Task title').fill('Publish the work release');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await work.getByRole('button', { name: 'Mark Publish the work release complete' }).click();
  await work.getByRole('button', { name: 'Delete Remove old work item' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(work.getByText('Open tasks in the Work category show here.')).toBeVisible();
  await expect(work.getByRole('link', { name: 'Add a work task' })).toHaveAttribute(
    'href',
    '/dashboard?view=tasks'
  );
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('button', { name: 'Completed earlier' }).click();
  await expect(page.getByText('Publish the work release', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.getByText('Personal item', { exact: true })).toBeVisible();
  await expect(page.getByText('Remove old work item', { exact: true })).toHaveCount(0);
});

test('empty Add project names the missing field inline instead of the browser bubble', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await openProjects(page);
  await page.getByRole('button', { name: 'New project' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add project' }).click();
  const name = dialog.getByLabel('Project name');
  await expect(dialog.getByRole('alert')).toHaveText('Enter a project name');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toBeFocused();
  expect(await name.evaluate(element => element.form.noValidate)).toBe(true);
  await name.fill('Ship portfolio');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});
