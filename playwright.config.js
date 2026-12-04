const { defineConfig } = require('@playwright/test');
const port = Number(process.env.PLAYWRIGHT_PORT || 35575);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  testIgnore: '**/auth/**',
  webServer: {
    // Run Next directly so Playwright can terminate the actual server process on Windows.
    command: `node ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    env: { MIZAN_PREVIEW_MODE: '1', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', NEXTAUTH_SECRET: '', NEXTAUTH_URL: '' },
    url: baseURL,
    reuseExistingServer: !process.env.CI
  },
  fullyParallel: true,
  // GitHub runners have 2 cores; 4 workers caused random timeouts there.
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROME_PATH
    }
  }
});
