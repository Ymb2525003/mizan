import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { authMode, getAccount } from '../_lib/auth';
import DashboardShell from './_components/dashboard-shell';
import AccountDashboard from './_components/account-dashboard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mizan' };

export default async function DashboardPage() {
  if (authMode() === 'preview') {
    return <Suspense fallback={<title>Mizan</title>}><DashboardShell /></Suspense>;
  }

  const account = await getAccount();
  if (!account) redirect('/');
  return <AccountDashboard name={account.name} />;
}
