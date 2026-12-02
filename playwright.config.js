const { defineConfig } = require('@playwright/test');
const port = Number(process.env.PLAYWRIGHT_PORT || 35575);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  webServer: {
    // Run Next directly so Playwright can terminate the actual server process on Windows.
    command: `node ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI
  },
  fullyParallel: true,
  workers: 4,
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
