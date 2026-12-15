const { test, expect } = require('./fixtures');
const { AxeBuilder } = require('@axe-core/playwright');

// Milestone 007: accessibility and how Mizan works on phones and tablets.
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
const url = view => (view === 'today' ? '/dashboard' : '/dashboard?view=' + view);
const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const violations = report =>
  report.violations.map(
    v =>
      v.id +
      ': ' +
      v.nodes
        .map(n => n.target.join(' '))
        .slice(0, 3)
        .join(' | ')
  );

// The sweep spec covers 1280 and 390 wide. These are the other sizes people use.
const sizes = {
  'small phone': { width: 320, height: 640 },
  'phone landscape': { width: 844, height: 390 },
  'tablet portrait': { width: 768, height: 1024 },
  'tablet landscape': { width: 1024, height: 768 },
};

for (const view of views)
  for (const [size, viewport] of Object.entries(sizes)) {
    const themes = size === 'tablet portrait' ? ['light', 'dark'] : ['light'];
    for (const theme of themes)
      test(`${view} at ${size} (${theme}): no sideways scroll, axe clean`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.addInitScript(
          value => localStorage.setItem('mizan.preview.theme.v1', value),
          theme
        );
        await page.goto(url(view));
        await expect(page.locator('.mizan-dashboard')).toHaveAttribute('data-theme', theme);
        await page.waitForLoadState('networkidle');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          viewport.width
        );
        expect(violations(await new AxeBuilder({ page }).withTags(axeTags).analyze())).toEqual([]);
      });
  }

test.describe('touch phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const view of views)
    test(`${view}: every control is big enough to tap`, async ({ page }) => {
      await page.goto(url(view));
      await page.waitForLoadState('networkidle');
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('button, a[href], input, select, summary, [role=button]')]
          .filter(e => !['checkbox', 'radio', 'hidden'].includes(e.type))
          .map(e => ({ e, r: e.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && r.height > 0)
          // 44px tall on touch screens; at least 24px wide (WCAG 2.5.8), more where the row has room.
          .filter(({ r }) => r.height < 44 || r.width < 24)
          .map(
            ({ e, r }) =>
              (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)) +
              ' ' +
              Math.round(r.width) +
              'x' +
              Math.round(r.height)
          )
      );
      expect(small).toEqual([]);
    });

  for (const view of ['week', 'habits', 'finance', 'review', 'spirituality', 'settings', 'debt'])
    test(`${view}: keyboard focus is never hidden behind the tab bar`, async ({ page }) => {
      await page.goto(url(view));
      await page.waitForLoadState('networkidle');
      const hidden = [];
      for (let i = 0; i < 50; i++) {
        await page.keyboard.press('Tab');
        const name = await page.evaluate(() => {
          const e = document.activeElement,
            bar = document.querySelector('.mobile-tabbar');
          if (!e || e === document.body || !bar || bar.contains(e)) return null;
          const a = e.getBoundingClientRect(),
            b = bar.getBoundingClientRect();
          return a.bottom > b.top + 2 && a.top < b.bottom
            ? e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30) || e.tagName
            : null;
        });
        if (name) hidden.push(name);
      }
      expect(hidden).toEqual([]);
    });
});

test('wider letter and line spacing (WCAG 1.4.12) does not push pages sideways on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const view of views) {
    await page.goto(url(view));
    await page.waitForLoadState('networkidle');
    await page.addStyleTag({
      content:
        '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }',
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      view
    ).toBeLessThanOrEqual(390);
  }
});

test('keyboard: skip link, menu and a dialog work without a mouse', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
  // Open Tasks from the menu with the keyboard.
  const tasks = page.getByRole('navigation').getByRole('button', { name: /^Tasks/ });
  await tasks.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/view=tasks/);
  await expect(page).toHaveTitle('Tasks · Mizan');
  // A dialog opens, keeps focus inside, closes with Escape and gives focus back.
  const opener = page.getByRole('button', { name: 'New task' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate(d => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('every view has one main heading and a page title', async ({ page }) => {
  for (const view of views) {
    await page.goto(url(view));
    await expect(page.locator('h1'), view).toHaveCount(1);
    await expect(page, view).toHaveTitle(/· Mizan$/);
  }
});

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('sign-in page stops its moving scale when the device asks for less motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const moving = await page.evaluate(
      () =>
        [...document.querySelectorAll('.scale-3d, .scale-beam, .scale-arm, .scale-chip')].filter(
          e => getComputedStyle(e).animationName !== 'none'
        ).length
    );
    expect(moving).toBe(0);
  });

  for (const [size, viewport] of Object.entries(sizes))
    test(`sign-in at ${size}: no sideways scroll, axe clean`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(
        page.getByRole('heading', { name: 'Make room for what matters.' })
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        viewport.width
      );
      expect(violations(await new AxeBuilder({ page }).withTags(axeTags).analyze())).toEqual([]);
    });
});
