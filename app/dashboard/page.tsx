import { Suspense } from 'react';
import DashboardShell from './_components/dashboard-shell';

// The shell reads ?view= with useSearchParams, which needs a Suspense boundary on a prerendered page.
export default function DashboardPage() {
  return <Suspense fallback={<title>Mizan</title>}><DashboardShell /></Suspense>;
}
