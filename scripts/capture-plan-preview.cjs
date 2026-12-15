const { chromium } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs');

const baseURL = process.env.PREVIEW_URL || 'http://127.0.0.1:45128';
const output = path.join(__dirname, '..', 'docs', 'progress', 'screenshots', '2026-11-30');
const dateOf = offset => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const sample = {
  v: 1,
  tasks: [
    {
      id: 'screenshot-task-one',
      title: 'Plan release notes',
      date: dateOf(-1),
      time: '',
      tag: 'Work',
      description: '',
      done: false,
    },
    {
      id: 'screenshot-task-two',
      title: 'Review schedule',
      date: dateOf(0),
      time: '14:30',
      tag: 'Personal',
      description: '',
      done: false,
    },
  ],
  events: [
    {
      id: 'screenshot-event-one',
      title: 'Project check-in',
      date: dateOf(0),
      time: '09:00',
      description: '',
    },
  ],
  habits: [],
  avoidance: [],
};

async function capture() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROME_PATH,
  });
  try {
    for (const [device, viewport] of [
      ['desktop', { width: 1918, height: 875 }],
      ['phone', { width: 390, height: 844 }],
    ]) {
      const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await page.addInitScript(
        value => localStorage.setItem('mizan.preview.plan.v1', JSON.stringify(value)),
        sample
      );
      await page.goto(`${baseURL}/dashboard`);
      if (device === 'phone') {
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('button', { name: 'More' })
          .click();
        await page
          .getByRole('dialog', { name: 'All areas' })
          .getByRole('button', { name: 'Week planner' })
          .click();
      } else await page.getByRole('button', { name: 'Week planner' }).click();
      await page.locator('.week-day').first().waitFor();
      await page.screenshot({ path: path.join(output, `week-${device}.png`) });
      if (device === 'phone') {
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('button', { name: 'More' })
          .click();
        await page
          .getByRole('dialog', { name: 'All areas' })
          .getByRole('button', { name: 'Settings' })
          .click();
      } else await page.getByRole('button', { name: 'Settings' }).click();
      await page.getByRole('switch', { name: 'Toggle dark mode' }).waitFor();
      await page.screenshot({ path: path.join(output, `settings-${device}.png`) });
      await context.close();
    }
    const context = await browser.newContext({
      viewport: { width: 1587, height: 703 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const longTextSample = {
      v: 1,
      tasks: [
        {
          id: 'screenshot-long-task',
          title: 'A long task title that should remain inside Monday',
          date: dateOf(0),
          time: '22:46',
          tag: 'Work',
          description: 'verylongunbrokendescription'.repeat(25),
          done: false,
        },
      ],
      events: [],
      habits: [],
      avoidance: [],
    };
    await page.addInitScript(
      value => localStorage.setItem('mizan.preview.plan.v1', JSON.stringify(value)),
      longTextSample
    );
    await page.goto(`${baseURL}/dashboard`);
    await page.getByRole('button', { name: 'Week planner' }).click();
    await page.locator('.week-day').first().waitFor();
    await page.screenshot({ path: path.join(output, 'week-long-text-desktop.png') });
    await context.close();
  } finally {
    await browser.close();
  }
}

capture().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
