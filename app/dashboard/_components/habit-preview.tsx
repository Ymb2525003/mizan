type HabitPreviewProps = { habits: readonly string[] };

export default function HabitPreview({ habits }: HabitPreviewProps) {
  return <section className="planner-section" id="habits" aria-labelledby="habits-heading">
    <div className="section-heading"><div><p className="eyebrow">Habits</p><h2 id="habits-heading">A gentle check-in.</h2></div><span className="sample-label">Sample list</span></div>
    <ul className="habit-list">{habits.map((habit) => <li key={habit}><span aria-hidden="true">○</span>{habit}<em>Not yet interactive</em></li>)}</ul>
    <p className="section-note">Habit tracking will be migrated as a separate flow; no existing check-ins are read or written here.</p>
  </section>;
}
