const base = require('@playwright/test');
const { randomUUID } = require('crypto');

const WELCOME_KEY = 'mizan.preview.welcome.v1';
const WELCOME_SEEN = JSON.stringify({ tour: 1 });

/**
 * Milestone 006 saves planner data to the account, so tests that share one account would see
 * each other's data. Every signed-in test therefore gets its own new account (an empty planner).
 * Tests that start signed out (storageState with no cookies) are left as they are.
 */
/** Saves the welcome as seen for the signed-in account of `request`, so the cards stay closed. */
async function markWelcomeSeen(request, baseURL) {
  const saved = await request.put('/api/planner', {
    headers: { origin: baseURL },
    data: { key: WELCOME_KEY, value: WELCOME_SEEN, baseVersion: 0 },
  });
  if (!saved.ok()) throw new Error('Could not mark the welcome as seen: ' + saved.status());
}

const test = base.test.extend({
  /**
   * Milestone 011 shows new accounts the welcome cards. Other tests start with the welcome already
   * seen so the cards do not cover the page; welcome tests use `test.use({ welcomeSeen: false })`.
   */
  welcomeSeen: [true, { option: true }],
  context: async ({ context, baseURL, welcomeSeen }, use) => {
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
      if (welcomeSeen) await markWelcomeSeen(context.request, baseURL);
    }
    await use(context);
  },
});

module.exports = { ...base, test, markWelcomeSeen, WELCOME_SEEN };
