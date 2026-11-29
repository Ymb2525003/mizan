import DashboardShell from './_components/dashboard-shell';
import { previewPlanner } from './_lib/preview-data';

export default function DashboardPage() {
  return <DashboardShell planner={previewPlanner} />;
}
