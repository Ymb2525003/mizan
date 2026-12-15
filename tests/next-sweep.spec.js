const { test, expect } = require('./fixtures');
const { AxeBuilder } = require('@axe-core/playwright');

// Every area at desktop and phone, light and dark: no console errors, no sideways page scroll, no axe violations.
const views = [
  'today',
  'week',
  'calendar',
  'tasks',
  'habits',
  'projects',
  'fitness',
  'spirituality',
  'screen-time',
  'finance',
  'debt',
  'review',
  'settings',
];
const sizes = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };

for (const view of views)
  for (const [size, viewport] of Object.entries(sizes))
    for (const theme of ['light', 'dark']) {
      test(`sweep ${view} ${size} ${theme}`, async ({ page }) => {
        const problems = [];
        page.on('console', message => {
          if (['error', 'warning'].includes(message.type()))
            problems.push(message.type() + ': ' + message.text());
        });
        page.on('pageerror', error => problems.push('pageerror: ' + error.message));
        page.on('response', response => {
          if (response.status() >= 400) problems.push(response.status() + ' ' + response.url());
        });
        await page.setViewportSize(viewport);
        await page.addInitScript(
          value => localStorage.setItem('mizan.preview.theme.v1', value),
          theme
        );
        await page.goto(view === 'today' ? '/dashboard' : '/dashboard?view=' + view);
        await expect(page.locator('.mizan-dashboard')).toHaveAttribute('data-theme', theme);
        await page.waitForLoadState('networkidle');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          viewport.width
        );
        const report = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(
          report.violations.map(
            v =>
              v.id +
              ': ' +
              v.nodes
                .map(n => n.target.join(' '))
                .slice(0, 3)
                .join(' | ')
          )
        ).toEqual([]);
        expect(problems).toEqual([]);
      });
    }

// Sign-in page at desktop and phone, in the saved light and dark theme: axe clean (errors shown), no sideways scroll, big enough show-password button.
test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const [size, viewport] of Object.entries(sizes))
    for (const theme of ['light', 'dark']) {
      test(`sweep sign-in ${size} ${theme}`, async ({ page }) => {
        // The saved Mizan theme decides (light by default); the device setting is the opposite on purpose to prove it is ignored.
        await page.emulateMedia({ colorScheme: theme === 'dark' ? 'light' : 'dark' });
        await page.addInitScript(
          value => localStorage.setItem('mizan.preview.theme.v1', value),
          theme
        );
        await page.setViewportSize(viewport);
        await page.goto('/');
        await page.getByRole('button', { name: /sign in/i }).click();
        expect(
          await page.evaluate(
            () => getComputedStyle(document.querySelector('.sign-in-shell')).backgroundColor
          )
        ).toBe(theme === 'dark' ? 'rgb(23, 21, 19)' : 'rgb(238, 232, 219)');
        const toggle = await page.getByRole('button', { name: 'Show password' }).boundingBox();
        expect(toggle.width).toBeGreaterThanOrEqual(24);
        expect(toggle.height).toBeGreaterThanOrEqual(24);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          viewport.width
        );
        const report = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(
          report.violations.map(
            v =>
              v.id +
              ': ' +
              v.nodes
                .map(n => n.target.join(' '))
                .slice(0, 3)
                .join(' | ')
          )
        ).toEqual([]);
      });
    }
});

test('calendar switches between month and week', async ({ page }) => {
  await page.goto('/dashboard?view=calendar');
  const group = page.getByRole('group', { name: 'Calendar view' });
  await expect(group.getByRole('button', { name: 'Month' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await group.getByRole('button', { name: 'Week' }).click();
  await expect(page).toHaveURL(/view=week/);
  await expect(
    page.getByRole('group', { name: 'Calendar view' }).getByRole('button', { name: 'Week' })
  ).toHaveAttribute('aria-pressed', 'true');
  await page
    .getByRole('group', { name: 'Calendar view' })
    .getByRole('button', { name: 'Month' })
    .click();
  await expect(page).toHaveURL(/view=calendar/);
});
