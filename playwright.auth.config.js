const { randomBytes } = require('node:crypto');
const { defineConfig } = require('@playwright/test');
const previewConfig = require('./playwright.config');

const port = Number(process.env.PLAYWRIGHT_AUTH_PORT || 35602);
const baseURL = `http://127.0.0.1:${port}`;
process.env.MIZAN_TEST_SESSION_SECRET ??= randomBytes(32).toString('base64url');

module.exports = defineConfig({
  ...previewConfig,
  testDir: './tests/auth',
  testIgnore: [],
  outputDir: 'auth-test-results',
  use: { ...previewConfig.use, baseURL },
  webServer: {
    command: `node ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    env: {
      NEXTAUTH_URL: baseURL,
      NEXTAUTH_SECRET: process.env.MIZAN_TEST_SESSION_SECRET,
      GOOGLE_CLIENT_ID: 'playwright-google-client',
      GOOGLE_CLIENT_SECRET: 'playwright-google-placeholder',
      MIZAN_PREVIEW_MODE: '1',
    },
  },
});
