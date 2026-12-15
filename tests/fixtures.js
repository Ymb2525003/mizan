const base = require('@playwright/test');
const { randomUUID } = require('crypto');

/**
 * Milestone 006 saves planner data to the account, so tests that share one account would see
 * each other's data. Every signed-in test therefore gets its own new account (an empty planner).
 * Tests that start signed out (storageState with no cookies) are left as they are.
 */
const test = base.test.extend({
  context: async ({ context, baseURL }, use) => {
    const signedIn = (await context.cookies()).some(cookie =>
      cookie.name.includes('session_token')
    );
    if (signedIn) {
      const id = randomUUID();
      const response = await context.request.post('/api/auth/sign-up/email', {
        headers: { origin: baseURL },
        data: {
          name: 'Playwright Tester',
          email: `pw-${id}@mizan.test`,
          password: 'playwright-password-123',
        },
      });
      if (!response.ok())
        throw new Error(
          'Could not create the test account: ' + response.status() + ' ' + (await response.text())
        );
    }
    await use(context);
  },
});

module.exports = { ...base, test };
