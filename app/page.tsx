import { redirect } from 'next/navigation';
import { authMode, getAccount } from './_lib/auth';
import SignInScreen from './sign-in-screen';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: PageProps<'/'>) {
  const mode = authMode();
  if (mode === 'google' && await getAccount()) redirect('/dashboard');
  const { error } = await searchParams;
  return <SignInScreen mode={mode} failed={mode === 'google' && typeof error === 'string'} />;
}
