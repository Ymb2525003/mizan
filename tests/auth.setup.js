const { test: setup, expect } = require('@playwright/test');

// The shared signed-in test account (lives only in the mizan_test database).
const account = {
  name: 'Playwright Tester',
  email: 'playwright-user@mizan.test',
  password: 'playwright-password-123',
};

setup('sign in the shared test account', async ({ request, baseURL }) => {
  const headers = { origin: baseURL };
  let response = await request.post('/api/auth/sign-in/email', {
    headers,
    data: { email: account.email, password: account.password },
  });
  if (response.status() === 401)
    response = await request.post('/api/auth/sign-up/email', { headers, data: account });
  expect(
    response.ok(),
    'Auth server answered ' +
      response.status() +
      ': ' +
      (await response.text()) +
      '\nIs MONGODB_URI set (shell or .env.local)?'
  ).toBeTruthy();
  await request.storageState({ path: 'tests/.auth/user.json' });
});
