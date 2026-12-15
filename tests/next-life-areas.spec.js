const { test, expect } = require('./fixtures');
const { AxeBuilder } = require('@axe-core/playwright');

const areas = [
  {
    id: 'projects',
    nav: /^Work & projects$/i,
    more: true,
    title: 'Deep work, shipped',
    ready: 'Release checklist',
  },
  {
    id: 'fitness',
    nav: /^(Fitness & energy|Fitness)$/i,
    title: 'Body, fuel & momentum',
    ready: 'Weight trend',
  },
  {
    id: 'spirituality',
    nav: /^(Spirituality|Spirit)$/i,
    title: 'Spiritual rhythm',
    ready: 'Today’s practices',
  },
  {
    id: 'screen-time',
    nav: /^Screen time$/i,
    more: true,
    title: 'Protect your attention',
    ready: 'Last 7 days',
  },
];

async function loadFixtures(page) {
  await page.clock.setFixedTime(new Date(2026, 11, 2, 17, 0));
  await page.addInitScript(() => {
    const values = {
      'mizan.preview.settings.v1': {
        name: 'Review',
        greeting: 'Review',
        location: 'Johor',
        currency: 'MYR',
      },
      'mizan.preview.projects.v1': [
        {
          id: 'release',
          name: 'Release checklist',
          outcome: 'Prepare the next release for review.',
          tag: 'Work',
          due: '2026-12-10',
          milestones: [
            { id: 'notes', title: 'Review release notes', done: true },
            { id: 'build', title: 'Verify release build', done: false },
          ],
        },
      ],
      'mizan.preview.plan.v1': {
        v: 1,
        events: [],
        habits: [],
        avoidance: [],
        tasks: [
          {
            id: 'send',
            title: 'Send release draft',
            description: '',
            date: '2026-12-01',
            time: '09:00',
            tag: 'Work',
            done: false,
            duration: 120,
            focus: true,
          },
        ],
      },
      'mizan.preview.fitness.v1': {
        weeklyGoal: 4,
        routines: [],
        sessions: [],
        health: {
          objective: 'Maintain',
          waterGoal: 2500,
          trackers: [{ id: 'protein', name: 'Protein', type: 'number', unit: 'g', target: 100 }],
          days: {
            '2026-12-01': { weight: 70.5 },
            '2026-12-02': { weight: 71, water: 1750, values: { protein: 91 } },
          },
        },
      },
      'mizan.preview.spirituality.v1': {
        practiceDay: '2026-12-02',
        prayerZone: 'JHR02',
        quran: { today: 2, goal: 4, page: 318 },
        practices: [
          {
            id: 'p',
            title: 'Maghrib',
            time: '18:45',
            category: 'Physical Worship',
            prayer: true,
            done: false,
          },
          {
            id: 'r',
            title: 'Reading',
            time: '',
            category: 'Spoken Worship',
            prayer: false,
            done: true,
          },
        ],
        sadaqah: [{ id: 'd', date: '2026-11-30', amount: 78, note: 'Food pantry' }],
      },
      'mizan.preview.screen-time.v1': {
        day: '2026-12-02',
        limit: 180,
        bedtime: '22:30',
        apps: [{ id: 'reader', name: 'Reading', minutes: 25 }],
        totals: { '2026-11-26': 140, '2026-11-30': 45 },
      },
    };
    localStorage.setItem('mizan.preview.theme.v1', 'light');
    for (const [key, value] of Object.entries(values))
      localStorage.setItem(key, JSON.stringify(value));
  });
}

for (const theme of ['light', 'dark']) {
  test(`Life Areas fit desktop, tablet and phone and pass scoped accessibility checks in ${theme}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await loadFixtures(page);
    await page.goto('/dashboard');
    await expect(page.locator('.mizan-dashboard')).toHaveAttribute('data-theme', 'light');
    if (theme === 'dark') {
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      await page.getByRole('switch', { name: 'Toggle dark mode' }).click();
      await expect(page.locator('.mizan-dashboard')).toHaveAttribute('data-theme', 'dark');
    }

    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const area of areas) {
        await test.step(`${area.id} at ${width} pixels`, async () => {
          const more = page.getByRole('button', { name: 'More', exact: true });
          if (area.more && (await more.isVisible())) await more.click();
          await page.getByRole('button', { name: area.nav }).click();
          const section = page.locator('#' + area.id);
          await expect(section.getByRole('heading', { name: area.title })).toBeVisible();
          await expect(section.getByRole('heading', { name: area.ready })).toBeVisible();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
          ).toBe(true);
          if (width === 1440 || width === 390) {
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.screenshot({
              path: testInfo.outputPath(`${area.id}-${width}.png`),
              animations: 'disabled',
              fullPage: width === 390,
            });
            const { violations } = await new AxeBuilder({ page })
              .include('#' + area.id)
              .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
              .analyze();
            expect
              .soft(
                violations.map(violation => ({
                  id: violation.id,
                  nodes: violation.nodes.map(node => ({
                    target: node.target,
                    details: node.failureSummary,
                  })),
                }))
              )
              .toEqual([]);
          }
        });
      }
    }
    expect(errors).toEqual([]);
  });
}
