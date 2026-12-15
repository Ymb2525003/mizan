const { test, expect } = require('./fixtures');
const { default: AxeBuilder } = require('@axe-core/playwright');

const settingsKey = 'mizan.preview.settings.v1';
const themeKey = 'mizan.preview.theme.v1';
const legacyKey = 'lifepulse.os.v2';
test.use({ timezoneId: 'Asia/Kuala_Lumpur' });

async function navigate(page, name) {
  const sidebar = page.getByRole('navigation', { name: 'Planner navigation' });
  if (page.viewportSize().width > 760) {
    await sidebar.getByRole('button', { name, exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'All areas' })
      .getByRole('button', { name, exact: true })
      .click();
  }
}

test('Settings saves independent names, applies currency and theme, and keeps command search in place', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-03T09:00:00+08:00'));
  await page.addInitScript(() => {
    if (!localStorage.getItem('mizan.preview.theme.v1'))
      localStorage.setItem('mizan.preview.theme.v1', 'dark');
  });
  await page.goto('/dashboard');
  await navigate(page, 'Settings');
  await expect(page.getByText('Asia/Kuala_Lumpur')).toBeVisible();
  await expect(
    page.getByText('Your planner is saved to your account', { exact: false })
  ).toBeVisible();
  await page.getByLabel('Full name').fill('Example Planner');
  await page.getByLabel('Greeting name').fill('Example');
  await page.getByLabel('Location').fill('Johor');
  await page.getByLabel('Full name').fill('Different Display Name');
  await page.getByLabel('Currency').selectOption('GBP');
  const theme = page.getByRole('switch', { name: 'Toggle dark mode' });
  await theme.focus();
  await page.keyboard.press('Space');
  await expect(theme).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByText('Cream glass with terracotta accents')).toBeVisible();
  await expect(page.locator('.mizan-dashboard')).toHaveAttribute('data-theme', 'light');
  for (const shortcut of ['Control+k', 'Meta+k']) {
    await page.getByLabel('Full name').focus();
    await page.keyboard.press(shortcut);
    await expect(page.getByRole('dialog', { name: 'Search or command' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search or command' })).toHaveCount(0);
    await expect(page.getByLabel('Full name')).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Make it yours' })).toBeVisible();
  }
  await navigate(page, 'Today');
  await expect(page.getByText('Good morning, Example', { exact: true })).toBeVisible();
  await navigate(page, 'Weekly review');
  await expect(page.locator('.review-stats strong').last()).toHaveText('£0.00');
  await navigate(page, 'Spirituality');
  await expect(page.getByText('Spirituality · Johor', { exact: true })).toBeVisible();
  await page.reload();
  await navigate(page, 'Settings');
  await expect(theme).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByLabel('Full name')).toHaveValue('Different Display Name');
  await expect(page.getByLabel('Greeting name')).toHaveValue('Example');
  await expect(page.getByLabel('Location')).toHaveValue('Johor');
  await expect(page.getByLabel('Currency')).toHaveValue('GBP');
});

test('preview export and confirmed reset are scoped to the preview stores', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('Clipboard denied');
        },
      },
    });
  });
  await page.goto('/dashboard');
  await page.evaluate(key => localStorage.setItem(key, 'Legacy data'), legacyKey);
  await navigate(page, 'Settings');
  await page.getByLabel('Full name').fill('Example Planner');
  await page.getByRole('button', { name: 'Copy data as JSON', exact: true }).click();
  const backup = page.getByLabel('Exported data');
  await expect(backup).toBeVisible();
  const exported = JSON.parse(await backup.inputValue());
  expect(exported.format).toBe('mizan-preview');
  expect(JSON.parse(exported.stores[settingsKey]).name).toBe('Example Planner');
  expect(exported.stores).not.toHaveProperty(legacyKey);
  const reset = page.getByRole('button', { name: 'Erase all my data', exact: true });
  await reset.click();
  await page.keyboard.press('Escape');
  await expect(reset).toBeFocused();
  await expect(page.getByLabel('Full name')).toHaveValue('Example Planner');
  await reset.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Erase all my data' }).click();
  await expect(page.getByRole('heading', { name: 'Make it yours' })).toHaveCount(0);
  await navigate(page, 'Settings');
  await expect(page.getByLabel('Full name')).toHaveValue('');
  expect(await page.evaluate(key => localStorage.getItem(key), legacyKey)).toBe('Legacy data');
});

for (const theme of ['light', 'dark']) {
  test('Reflect stays compact and accessible in ' + theme + ' mode', async ({ page }, testInfo) => {
    test.setTimeout(90000);
    await page.addInitScript(({ key, theme }) => localStorage.setItem(key, theme), {
      key: themeKey,
      theme,
    });
    await page.goto('/dashboard');
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [view, selector] of [
        ['Weekly review', '.review-page'],
        ['Settings', '.reflect-settings'],
      ]) {
        await navigate(page, view);
        const area = page.locator(selector);
        await expect(area).toBeVisible();
        const bodyWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(bodyWidth).toBeLessThanOrEqual(width);
        if (view === 'Weekly review') {
          const cards = area.locator('.review-stats .life-stat');
          await expect(cards).toHaveCount(5);
          if (width === 1440) {
            const positions = await cards.evaluateAll(items =>
              items.map(item => item.getBoundingClientRect().top)
            );
            expect(new Set(positions).size).toBe(1);
          }
        } else {
          const firstField = area.getByLabel('Full name');
          expect((await firstField.boundingBox()).height).toBeLessThanOrEqual(44);
          const profile = await area.getByRole('region', { name: 'Profile' }).boundingBox();
          const preferences = await area.getByRole('region', { name: 'Preferences' }).boundingBox();
          if (width === 1440 || width === 1024) {
            expect(profile.y).toBe(preferences.y);
          } else if (width === 390) {
            expect(preferences.y).toBeGreaterThan(profile.y);
          }
        }
        if (width === 1440 || width === 390) {
          const results = await new AxeBuilder({ page })
            .include(selector)
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze();
          expect(results.violations).toEqual([]);
          await area.screenshot({
            path: testInfo.outputPath(view.toLowerCase().replace(' ', '-') + '-' + width + '.png'),
            animations: 'disabled',
          });
        }
      }
    }
  });
}
