const { defineConfig } = require('@playwright/test');
const port = Number(process.env.PLAYWRIGHT_PORT || 35575);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  webServer: {
    // Run Next directly so Playwright can terminate the actual server process on Windows.
    command: `node ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    // Tests use their own database and secret. MONGODB_URI comes from the shell or .env.local.
    env: {
      MONGODB_DB: process.env.MONGODB_DB_TEST || 'mizan_test',
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET_TEST || 'playwright-only-secret-not-for-real-use-000000',
      // Many sign-ins from one machine would otherwise hit the sign-in rate limit.
      MIZAN_AUTH_RATE_LIMIT: 'off',
      // Emails (password reset) go to the mail_outbox collection instead of a real inbox.
      MIZAN_MAIL_OUTBOX: 'database',
    },
  },
  // tests/unit (npm run test:unit) and tests/integration (npm run test:integration) use Node's test runner.
  testIgnore: ['**/unit/**', '**/integration/**'],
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
      executablePath: process.env.PLAYWRIGHT_CHROME_PATH,
    },
  },
  projects: [
    // Signs in one test account once; every other test starts signed in as it.
    { name: 'setup', testMatch: /auth\.setup\.js/ },
    { name: 'chromium', dependsOn: ['setup'], use: { storageState: 'tests/.auth/user.json' } },
  ],
});
