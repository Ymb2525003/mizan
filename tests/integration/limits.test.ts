/**
 * Server limits checked against a real MongoDB (npm run test:integration; needs MONGODB_URI).
 * Runs the server code directly, without a browser, in its own database that is dropped at the end.
 * - Each account holds at most MAX_ACCOUNT_LENGTH characters in all (about 5 MB).
 * - At most 5 sign-ups an hour from one network. The browser tests turn rate limits off, so this
 *   is the only test of that rule.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { getAuth } from '../../app/_lib/auth';
import { getDb } from '../../app/_lib/db';
import { MAX_ACCOUNT_LENGTH, MAX_SECTION_LENGTH } from '../../app/_lib/planner-keys';
import { saveSection } from '../../app/_lib/planner-store';
import { EVENT_KEY } from '../../app/dashboard/_lib/events';
import { PLAN_KEY } from '../../app/dashboard/_lib/plan';
import { REVIEW_KEY } from '../../app/dashboard/_lib/reviews';
import { TASK_KEY } from '../../app/dashboard/_lib/tasks';

// The server code reads these when first used, not when imported.

process.env.MONGODB_DB = `mizan_test_limits_${process.pid}`;
process.env.BETTER_AUTH_SECRET ||= 'integration-only-secret-not-for-real-use-0000000';
process.env.BETTER_AUTH_URL = 'http://127.0.0.1:35599';
delete process.env.MIZAN_AUTH_RATE_LIMIT;
delete process.env.GMAIL_USER;

before(async () => {
  assert.ok(process.env.MONGODB_URI, 'Set MONGODB_URI to a test MongoDB to run these tests.');
  await getDb().dropDatabase();
});
after(async () => {
  await getDb().dropDatabase();
  await getDb().client.close();
});

const text = (length: number) => 'x'.repeat(length);

test('an account can hold about 5 MB in all; shrinking or clearing is always allowed', async () => {
  const user = 'limits-user';
  // 2 + 2 million characters: under the total.
  assert.deepEqual(await saveSection(user, PLAN_KEY, text(MAX_SECTION_LENGTH), 0), {
    ok: true,
    version: 1,
  });
  assert.deepEqual(await saveSection(user, TASK_KEY, text(MAX_SECTION_LENGTH), 0), {
    ok: true,
    version: 1,
  });
  const room = MAX_ACCOUNT_LENGTH - 2 * MAX_SECTION_LENGTH;
  // One character more than the room left is refused, exactly the room left is saved.
  assert.deepEqual(await saveSection(user, EVENT_KEY, text(room + 1), 0), {
    ok: false,
    full: true,
  });
  assert.deepEqual(await saveSection(user, EVENT_KEY, text(room), 0), { ok: true, version: 1 });
  // Full: a bigger section is refused, the same size and smaller are saved.
  assert.deepEqual(await saveSection(user, REVIEW_KEY, '{}', 0), { ok: false, full: true });
  assert.deepEqual(await saveSection(user, EVENT_KEY, text(room), 1), { ok: true, version: 2 });
  assert.deepEqual(await saveSection(user, PLAN_KEY, text(10), 1), { ok: true, version: 2 });
  assert.deepEqual(await saveSection(user, REVIEW_KEY, '{}', 0), { ok: true, version: 1 });
  // Another account is not affected by this one.
  assert.deepEqual(await saveSection('other-user', PLAN_KEY, text(MAX_SECTION_LENGTH), 0), {
    ok: true,
    version: 1,
  });
});

test('sections saved before sizes were stored still count towards the total', async () => {
  const user = 'old-user';
  // As saved by the previous version: no `size` field.
  await getDb()
    .collection('planner_sections')
    .insertMany(
      [PLAN_KEY, TASK_KEY].map(key => ({
        userId: user,
        key,
        value: text(MAX_SECTION_LENGTH),
        version: 1,
        updatedAt: new Date(),
      }))
    );
  const room = MAX_ACCOUNT_LENGTH - 2 * MAX_SECTION_LENGTH;
  assert.deepEqual(await saveSection(user, EVENT_KEY, text(room + 1), 0), {
    ok: false,
    full: true,
  });
  assert.deepEqual(await saveSection(user, EVENT_KEY, text(room), 0), { ok: true, version: 1 });
});

test('at most 5 sign-ups an hour from one network; another network is not affected', async () => {
  const auth = getAuth();
  const signUp = (ip: string, n: number) =>
    auth.handler(
      new Request('http://127.0.0.1:35599/api/auth/sign-up/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:35599',
          'x-forwarded-for': ip,
        },
        body: JSON.stringify({
          name: `QA Test ${n}`,
          email: `qa-test-limit-${ip.replaceAll('.', '-')}-${n}@example.com`,
          password: 'qa-test-password-1',
        }),
      })
    );
  for (let n = 1; n <= 5; n++) assert.equal((await signUp('203.0.113.7', n)).status, 200);
  const sixth = await signUp('203.0.113.7', 6);
  assert.equal(sixth.status, 429);
  assert.ok(Number(sixth.headers.get('x-retry-after')) > 60, 'asks to wait, not seconds');
  assert.equal((await signUp('198.51.100.9', 1)).status, 200);
});
