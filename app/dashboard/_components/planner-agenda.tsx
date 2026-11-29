import type { PlannerTask } from '../_lib/preview-data';

type PlannerAgendaProps = { tasks: readonly PlannerTask[] };

export default function PlannerAgenda({ tasks }: PlannerAgendaProps) {
  return <section className="planner-section" id="today" aria-labelledby="today-heading">
    <div className="section-heading"><div><p className="eyebrow">Today</p><h2 id="today-heading">A clear next step.</h2></div><span className="sample-label">Sample agenda</span></div>
    <ol className="agenda-list">{tasks.map((task) => <li key={task.title}><time dateTime={task.time}>{task.time}</time><div><strong>{task.title}</strong><span>{task.area}</span></div></li>)}</ol>
    <p className="section-note">This agenda is a sample. Manage separate local tasks below.</p>
  </section>;
}
