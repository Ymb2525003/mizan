import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAuth } from './auth';

export type SignedInUser = { id: string; name: string; email: string };

/** The signed-in user, checked against the database (the cookie alone is never trusted). */
export async function getSignedInUser(): Promise<SignedInUser | null> {
  // Reading headers first marks the page as per-request, so it is never built ahead of time.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  return { id: session.user.id, name: session.user.name, email: session.user.email };
}

/** Use at the top of any page that must only be seen when signed in. */
export async function requireUser(): Promise<SignedInUser> {
  const user = await getSignedInUser();
  if (!user) redirect('/');
  return user;
}
