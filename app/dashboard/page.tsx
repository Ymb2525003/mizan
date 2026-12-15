import { Suspense } from 'react';
import { requireUser } from '../_lib/session';
import { loadPlanner } from '../_lib/planner-store';
import DashboardShell from './_components/dashboard-shell';
import PlannerSync from './_components/planner-sync';

// Only signed-in people reach the planner; everyone else goes back to sign-in.
export default async function DashboardPage() {
  const user = await requireUser();
  // Milestone 006: the account's planner data comes from MongoDB with the page.
  const initial = await loadPlanner(user.id);
  // The shell reads ?view= with useSearchParams, which needs a Suspense boundary.
  return (
    <Suspense fallback={<title>Mizan</title>}>
      <PlannerSync userId={user.id} initial={initial}>
        <DashboardShell user={{ name: user.name, email: user.email }} />
      </PlannerSync>
    </Suspense>
  );
}
