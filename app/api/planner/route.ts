import { NextResponse } from 'next/server';
import { getAuth } from '../../_lib/auth';
import { isPlannerKey, MAX_SECTION_LENGTH } from '../../_lib/planner-keys';
import { loadPlanner, saveSection } from '../../_lib/planner-store';

/** Planner data of the signed-in account (milestone 006). Never cached: every answer is per account. */
export const dynamic = 'force-dynamic';
const noStore = { 'cache-control': 'no-store' };
const answer = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: noStore });

async function signedInUserId(request: Request) {
  const session = await getAuth().api.getSession({ headers: request.headers });
  return session?.user.id ?? null;
}

export async function GET(request: Request) {
  const userId = await signedInUserId(request);
  if (!userId) return answer({ error: 'Sign in first.' }, 401);
  return answer({ sections: await loadPlanner(userId) });
}

export async function PUT(request: Request) {
  // Same-site only: another website cannot write into someone's planner.
  const origin = request.headers.get('origin');
  const allowed = [
    new URL(request.url).origin,
    process.env.BETTER_AUTH_URL?.trim() && new URL(process.env.BETTER_AUTH_URL.trim()).origin,
  ];
  if (!origin || !allowed.includes(origin)) return answer({ error: 'Request refused.' }, 403);
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return answer({ error: 'Send JSON.' }, 415);
  const userId = await signedInUserId(request);
  if (!userId) return answer({ error: 'Sign in first.' }, 401);

  const text = await request.text();
  if (text.length > MAX_SECTION_LENGTH + 1000)
    return answer({ error: 'This section is too large to save.' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return answer({ error: 'Send JSON.' }, 400);
  }
  const { key, value, baseVersion } = (body ?? {}) as Record<string, unknown>;
  if (!isPlannerKey(key)) return answer({ error: 'Unknown planner section.' }, 400);
  if (value !== null && typeof value !== 'string')
    return answer({ error: 'Value must be text or null.' }, 400);
  if (typeof value === 'string' && value.length > MAX_SECTION_LENGTH)
    return answer({ error: 'This section is too large to save.' }, 413);
  if (typeof baseVersion !== 'number' || !Number.isSafeInteger(baseVersion) || baseVersion < 0)
    return answer({ error: 'Bad version.' }, 400);

  const result = await saveSection(userId, key, value, baseVersion);
  if (result.ok) return answer({ version: result.version });
  if ('full' in result) return answer({ error: 'Your account is full.', full: true }, 413);
  return answer({ error: 'Changed on another device.', current: result.current }, 409);
}
