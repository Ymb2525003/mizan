import { redirect } from 'next/navigation';
import { getSignedInUser } from './_lib/session';
import { canSendMail } from './_lib/mail';
import SignInPage from './sign-in-page';

export default async function Home() {
  // Already signed in: go straight to the planner.
  if (await getSignedInUser()) redirect('/dashboard');
  return <SignInPage resetByEmail={canSendMail()} />;
}
