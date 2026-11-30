const { test, expect } = require('@playwright/test');

test('focused dashboard navigation opens one isolated editor without legacy-data writes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /\w+ \d{1,2} \w{3}/ })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Planner navigation' });
  await expect(nav.getByRole('button', { name: 'Habits' })).toBeVisible();
  await page.getByRole('button', { name: 'Habits' }).click();
  await expect(page.getByRole('heading', { name: 'Habits', exact: true })).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(JSON.stringify({ preserved: true }));
});

test('dark week cards and isolated settings stay usable across reload', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Week planner' }).click();
  await expect(page.locator('.week-day')).toHaveCount(7);
  await expect(page.getByRole('heading', { name: /Monday/ })).toBeVisible();
  const monday = page.locator('.week-day').first();
  await monday.getByRole('button', { name: /Hide tasks for/ }).click();
  await expect(monday.getByRole('button', { name: /Show tasks for/ })).toBeVisible();
  await monday.getByRole('button', { name: /Add task on/ }).click();
  await expect(page.getByLabel('Task title')).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  const theme = page.getByRole('switch', { name: 'Toggle dark mode' });
  await expect(theme).toHaveAttribute('aria-checked', 'true');
  await theme.click();
  await expect(theme).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('textbox', { name: 'Full name' }).fill('Amina');
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('textbox', { name: 'Full name' })).toHaveValue('Amina');
  await expect(page.getByRole('switch', { name: 'Toggle dark mode' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(JSON.stringify({ preserved: true }));
});

test('Plan tasks and events are shared by Today, Week and Calendar without reading legacy storage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifepulse.os.v2', JSON.stringify({ preserved: true })));
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Tasks' }).click();
  await page.getByLabel('Task title').fill('Shared planning task');
  const today = await page.evaluate(() => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; });
  await page.getByLabel('Task date').fill(today);
  await page.getByRole('button', { name: 'Add task' }).click();
  await page.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByText('Shared planning task')).toBeVisible();
  await page.getByRole('button', { name: 'Week planner' }).click();
  await expect(page.getByText('Shared planning task')).toBeVisible();
  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.plan-calendar').getByText('Shared planning task')).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('lifepulse.os.v2'))).resolves.toBe(JSON.stringify({ preserved: true }));
});

test('dashboard preview adapts to a phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /\w+ \d{1,2} \w{3}/ })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Mobile planner navigation' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Mobile planner navigation' }).getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('dialog', { name: 'All areas' })).toBeVisible();
  await page.getByRole('dialog', { name: 'All areas' }).getByRole('button', { name: 'Week planner' }).click();
  await expect(page.locator('.week-day')).toHaveCount(7);
  await expect(page.locator('.mizan-dashboard')).toHaveCSS('display', 'block');
});

test('malformed Plan data stays untouched and cannot be replaced through the editor', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mizan.preview.plan.v1', '{broken'));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert').filter({ hasText: 'Plan data could not be read' })).toBeVisible();
  await page.getByRole('button', { name: 'Tasks' }).click();
  await expect(page.getByLabel('Task title')).toHaveCount(0);
  await expect(page.evaluate(() => localStorage.getItem('mizan.preview.plan.v1'))).resolves.toBe('{broken');
});

test('long Week task text stays inside its card at desktop and phone widths', async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date();
    date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    const monday = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    localStorage.setItem('mizan.preview.plan.v1', JSON.stringify({ v: 1, tasks: [{ id: 'overflow-case', title: 'A very long task title that should stay inside the Monday card without overlapping Tuesday', date: monday, time: '22:46', tag: 'Work', description: 'unbroken'.repeat(45), done: false }], events: [], habits: [], avoidance: [] }));
  });
  for (const viewport of [{ width: 1918, height: 871 }, { width: 1587, height: 703 }, { width: 1351, height: 651 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/dashboard');
    if (viewport.width < 760) {
      await page.getByRole('navigation', { name: 'Mobile planner navigation' }).getByRole('button', { name: 'More' }).click();
      await page.getByRole('dialog', { name: 'All areas' }).getByRole('button', { name: 'Week planner' }).click();
    } else await page.getByRole('button', { name: 'Week planner' }).click();
    const monday = page.locator('.week-day').first();
    const fits = await monday.evaluate(card => {
      const right = card.getBoundingClientRect().right;
      const selectors = ['.week-day-head .plan-button', '.plan-row-main', '.plan-row-main span', '.plan-row-main small', '.plan-icon-button'];
      return selectors.every(selector => { const element = card.querySelector(selector); return element && element.getBoundingClientRect().right <= right - 4; });
    });
    expect(fits).toBe(true);
    const gridColumns = await page.locator('.week-grid').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
    expect(gridColumns).toBe(viewport.width >= 1800 ? 4 : viewport.width > 760 ? 2 : 1);
    await expect(monday.getByRole('button', { name: /Hide tasks for/ })).toBeVisible();
    if (process.env.CAPTURE_WEEK_FIX && viewport.width === 1351) await page.screenshot({ path: 'docs/progress/screenshots/2026-11-30-week-fix.png' });
  }
});

test('long Today task text stays inside its row while preserving edit and delete controls', async ({ page }) => {
  const description = 'unbroken'.repeat(60);
  await page.addInitScript(value => {
    const date = new Date();
    const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    localStorage.setItem('mizan.preview.plan.v1', JSON.stringify({ v: 1, tasks: [{ id: 'today-overflow', title: 'A long task title that should wrap inside the Today list', date: today, time: '22:46', tag: 'Work', description: value, done: false }], events: [], habits: [], avoidance: [] }));
  }, description);
  for (const viewport of [{ width: 1498, height: 700 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/dashboard');
    const row = page.locator('.plan-list .plan-row').first();
    const contained = await row.evaluate(element => {
      const text = element.querySelector('.plan-row-main small');
      const del = element.querySelector('.plan-icon-button');
      if (!text || !del) return false;
      return text.scrollWidth <= text.clientWidth + 1 && text.getBoundingClientRect().right < del.getBoundingClientRect().left && del.getBoundingClientRect().right <= element.getBoundingClientRect().right + 1;
    });
    expect(contained).toBe(true);
    await expect(row.getByRole('button', { name: /Delete/ })).toBeVisible();
    if (process.env.CAPTURE_TODAY_FIX && viewport.width === 1498) await page.screenshot({ path: 'docs/progress/screenshots/2026-11-30-today-fix.png' });
    await row.locator('.plan-row-main').click();
    await expect(page.getByLabel('Task description')).toHaveValue(description);
  }
});
