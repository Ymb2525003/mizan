import { Suspense } from 'react';
import { requireUser } from '../_lib/session';
import DashboardShell from './_components/dashboard-shell';

// Only signed-in people reach the planner; everyone else goes back to sign-in.
export default async function DashboardPage() {
  const user = await requireUser();
  // The shell reads ?view= with useSearchParams, which needs a Suspense boundary.
  return <Suspense fallback={<title>Mizan</title>}><DashboardShell user={{ name: user.name, email: user.email }} /></Suspense>;
}
