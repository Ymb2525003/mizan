'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import ProjectEditor from './project-editor';
import Modal from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError, type FieldError } from './use-field-error';
import type { View } from './dashboard-shell';
import { addDays, emptyPlan, formatDay, monday, PLAN_KEY, readPlan, today, type Event, type Habit, type Plan, type Task } from '../_lib/plan';
import { Check, ChevronDown, ChevronRight, Circle, Diamond, Plus, Search, Square, Sun } from 'lucide-react';

export type PlanView = 'today' | 'week' | 'calendar' | 'tasks' | 'habits' | 'projects';
const blankTask = { title: '', date: '', time: '', tag: 'Uncategorized', description: '' };
const ordered = <T extends { date: string; time: string; title?: string }>(items: T[]) => [...items].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99') || (a.title || '').localeCompare(b.title || ''));

const categories = ['Work', 'Health', 'Soul', 'Money', 'Screen', 'Personal', 'Uncategorized'];
const habitCategories = categories.filter(category => category !== 'Money');
const filters = [['all', 'All'], ['focus', 'Deep focus'], ['todo', 'To do'], ['done', 'Done']] as const;
type HabitKind = 'habits' | 'avoidance';
type Editor =
  | { kind: 'task'; date: string; item?: Task; showDetails?: boolean }
  | { kind: 'event'; date: string; item?: Event }
  | { kind: HabitKind; item: Habit }
  | { kind: 'delete'; collection: keyof Omit<Plan, 'v'>; id: string; name: string };

function PlanHeader({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return <header className="plan-header"><div><p>{label}</p><h1>{title}</h1></div>{children}</header>;
}

function CategorySelect({ value, label = 'Category', options = categories }: { value: string; label?: string; options?: string[] }) {
  return <select name="category" aria-label={label} defaultValue={value}>
    {options.map(category => <option key={category}>{category}</option>)}
    {!options.includes(value) && <option>{value}</option>}
  </select>;
}

function CategoryChip({ category }: { category: string }) {
  return <span className="plan-chip" data-category={category}>{category}</span>;
}

function Trash() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h18M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M5 7v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7" /></svg>;
}

function streak(habit: Habit, date: string) {
  let day = habit.days[date] ? date : addDays(date, -1);
  let count = 0;
  while (habit.days[day]) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

function parseQuick(value: string, date: string) {
  let time = '';
  let duration = 30;
  let tag = blankTask.tag;
  const aliases = new Map([['gym', 'Health'], ['fitness', 'Health'], ['spirit', 'Soul'], ['finance', 'Money']]);
  const focus = /(?:^|\s)!(?=\s|$)/.test(value);
  const tomorrow = /(?:^|\s)tomorrow(?=\s|$)/i.test(value);
  const title = value
    .replace(/(?:^|\s)@(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=\s|$)/i, (match, hour, minute = '00', meridiem) => {
      const h = Number(hour);
      if (Number(minute) > 59 || (meridiem ? h < 1 || h > 12 : h > 23)) return match;
      const normalized = meridiem ? h % 12 + (meridiem.toLowerCase() === 'pm' ? 12 : 0) : h > 0 && h < 6 ? h + 12 : h;
      time = String(normalized).padStart(2, '0') + ':' + minute;
      return ' ';
    })
    .replace(/(?:^|\s)(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)(?=\s|$)/i, (_, number, unit) => {
      duration = Math.max(5, Math.min(600, Math.round(Number(number) * (/^h/i.test(unit) ? 60 : 1))));
      return ' ';
    })
    .replace(/(?:^|\s)#(\w+)(?=\s|$)/i, (match, name: string) => {
      const category = categories.find(item => item.toLowerCase() === name.toLowerCase()) ?? aliases.get(name.toLowerCase());
      if (!category) return match;
      tag = category;
      return ' ';
    })
    .replace(/(?:^|\s)(?:tomorrow|!)(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  return { ...blankTask, title, date: tomorrow ? addDays(date, 1) : date, time, duration, tag, focus };
}

export default function PlanWorkspace({ view, areas, openView, onTaskCount, commandOpen, setCommandOpen, greetingName }: {
  view: PlanView | null;
  areas: { view: View; label: string }[];
  greetingName: string;
  openView: (view: View) => void;
  onTaskCount: (count: number) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
}) {
  const date = today();
  const [plan, setPlan] = useState<Plan>(emptyPlan);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [weekOffset, setWeekOffset] = useState(0);
  const [habitOffset, setHabitOffset] = useState(0);
  const [month, setMonth] = useState(date.slice(0, 7));
  const [selected, setSelected] = useState(date);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [collapsedDays, setCollapsedDays] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<(typeof filters)[number][0]>('all');
  const [area, setArea] = useState('All areas');
  const [showDone, setShowDone] = useState(false);
  const [command, setCommand] = useState('');
  const { error: editorError, check: checkEditor, clear: clearEditor } = useFieldError();
  const { error: habitError, check: checkHabit, clear: clearHabit } = useFieldError();
  const { error: avoidanceError, check: checkAvoidance, clear: clearAvoidance } = useFieldError();
  const { error: quickError, check: checkQuick, clear: clearQuick } = useFieldError();
  const habitForms: Record<HabitKind, { error: FieldError; check: (form: HTMLFormElement) => boolean; clear: () => void }> = {
    habits: { error: habitError, check: checkHabit, clear: clearHabit },
    avoidance: { error: avoidanceError, check: checkAvoidance, clear: clearAvoidance },
  };
  const snapshot = useRef<string | null>(null);
  const openCount = (items: Task[]) => items.filter(task => !task.done && task.date <= today()).length;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(PLAN_KEY);
        const saved = readPlan(raw);
        snapshot.current = raw;
        setPlan(saved);
        onTaskCount(openCount(saved.tasks));
      } catch {
        setStorageError('Plan data could not be read. The saved value has been left unchanged.');
      } finally {
        setReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [onTaskCount]);

  function save(next: Plan) {
    if (storageError) return false;
    try {
      if (localStorage.getItem(PLAN_KEY) !== snapshot.current) {
        setStorageError('Plan data changed in another tab. Reload before editing; nothing was overwritten.');
        return false;
      }
      const raw = JSON.stringify(next);
      localStorage.setItem(PLAN_KEY, raw);
      snapshot.current = raw;
      setPlan(next);
      onTaskCount(openCount(next.tasks));
      return true;
    } catch {
      setStorageError('Plan data could not be saved. Your existing data was left unchanged.');
      return false;
    }
  }

  function selectDate(day: string) {
    setSelected(day);
    setMonth(day.slice(0, 7));
  }

  function changeMonth(amount: number) {
    const [year, number] = month.split('-').map(Number);
    const next = new Date(year, number - 1 + amount, 1);
    selectDate(next.getFullYear() + '-' + String(next.getMonth() + 1).padStart(2, '0') + '-01');
  }

  function quickAdd(value: string) {
    const draft = parseQuick(value, date);
    if (!draft.title) return false;
    return save({ ...plan, tasks: [...plan.tasks, { ...draft, id: crypto.randomUUID(), done: false }] });
  }

  function closeCommand() {
    setCommand('');
    setCommandOpen(false);
  }

  const tasksOn = (day: string) => ordered(plan.tasks.filter(item => item.date === day));
  const eventsOn = (day: string) => ordered(plan.events.filter(item => item.date === day));
  const week = (offset: number) => Array.from({ length: 7 }, (_, index) => addDays(monday(date), offset * 7 + index));
  const shortDate = (day: string) => formatDay(day, { day: 'numeric', month: 'short' });
  const range = (days: string[]) => shortDate(days[0]) + ' – ' + shortDate(days[6]);
  const taskEditor = (item: Task, showDetails: boolean) => setEditor({ kind: 'task', date: item.date, item, showDetails });
  const addTask = (day: string, showDetails = false) => setEditor({ kind: 'task', date: day, showDetails });
  const closeEditor = () => { setEditor(null); clearEditor(); };

  function row(item: Task | Event, task: boolean, detailed = false) {
    const taskItem = task ? item as Task : null;
    const edit = () => taskItem ? taskEditor(taskItem, detailed) : setEditor({ kind: 'event', date: item.date, item });
    const parsedTime = new Date('2000-01-01T' + item.time + 'Z');
    const time = detailed && !Number.isNaN(parsedTime.getTime())
      ? new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(parsedTime)
      : item.time;
    const meta = detailed && taskItem && [shortDate(item.date), time, (taskItem.duration ?? 30) + 'm', taskItem.focus && 'Deep focus'].filter(Boolean).join(' · ');
    return <div className={'plan-row' + (task ? '' : ' event')} key={(task ? 'task-' : 'event-') + item.id}>
      {taskItem ? <button className={'plan-check' + (taskItem.done ? ' checked' : '')} aria-pressed={taskItem.done}
        aria-label={`Mark ${item.title} ${taskItem.done ? 'incomplete' : 'complete'}`}
        onClick={() => save({ ...plan, tasks: plan.tasks.map(entry => entry.id === item.id ? { ...entry, done: !entry.done } : entry) })}>{taskItem.done ? <Check size={12} aria-hidden="true" /> : null}</button> :
        <span className="event-dot" aria-hidden="true"><Diamond size={12} aria-hidden="true" /></span>}
      <button className={'plan-row-main' + (taskItem?.done ? ' done' : '')} onClick={edit}>
        <span>{!detailed && time && <b>{time} </b>}{item.title}</span>
        {meta && <small className="task-meta">{meta}</small>}
        {item.description && <small>{item.description}</small>}
      </button>
      {detailed && taskItem && <CategoryChip category={taskItem.tag} />}
      {detailed && <button className="plan-button compact row-edit" aria-label={`Edit ${item.title}`} onClick={edit}>Edit</button>}
      <button className="plan-icon-button" aria-label={`Delete ${item.title}`}
        onClick={() => setEditor({ kind: 'delete', collection: task ? 'tasks' : 'events', id: item.id, name: item.title })}><Trash /></button>
    </div>;
  }

  function dayRows(day: string) {
    return ordered([
      ...eventsOn(day).map(item => ({ ...item, task: false })),
      ...tasksOn(day).map(item => ({ ...item, task: true })),
    ]);
  }

  function renderToday() {
    const tasks = tasksOn(date);
    const complete = tasks.filter(item => item.done).length;
    const percent = tasks.length ? Math.round(complete / tasks.length * 100) : 0;
    const items = dayRows(date);
    const hours = new Date().getHours();
    const greeting = hours < 12 ? 'Good morning' : hours < 17 ? 'Good afternoon' : 'Good evening';
    return <section className="plan-page today-page">
      <PlanHeader label="Today" title={formatDay(date)}><button className="plan-button primary" onClick={() => addTask(date)}><Plus size={14} aria-hidden="true" /> Add task</button></PlanHeader>
      {greetingName.trim() && <p className="today-greeting">{greeting}, {greetingName.trim()}</p>}
      <section className="plan-progress">
        <b>{complete} of {tasks.length} tasks completed</b><span>{percent}%</span>
        <i role="progressbar" aria-label="Today's task completion" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><em style={{ width: percent + '%' }} /></i>
        <small><span>Completed: {complete}</span><span>Remaining: {tasks.length - complete}</span></small>
      </section>
      <section className="plan-list">{items.length ? items.map(item => row(item, item.task)) : <div className="empty empty-action"><p>Today lists the tasks and events planned for this date.</p><button type="button" className="plan-button compact" onClick={() => addTask(date, true)}>Plan your first task</button></div>}</section>
    </section>;
  }

  const viewSwitch = (current: 'calendar' | 'week') => <div className="task-filters" role="group" aria-label="Calendar view">{([['calendar', 'Month'], ['week', 'Week']] as const).map(([target, label]) => <button key={target} type="button" aria-pressed={current === target} onClick={() => { if (current !== target) openView(target); }}>{label}</button>)}</div>;
  function renderWeek() {
    const days = week(weekOffset);
    return <section className="plan-page week-page">
      <PlanHeader label="Weekly planner" title={range(days)}><div className="plan-actions">{viewSwitch('week')}
        <button className="plan-button" onClick={() => setWeekOffset(weekOffset - 1)}>Previous Week</button>
        <button className="plan-button" onClick={() => setWeekOffset(0)}>Today</button>
        <button className="plan-button" onClick={() => setWeekOffset(weekOffset + 1)}>Next Week</button>
      </div></PlanHeader>
      <div className="week-grid">{days.map(day => {
        const collapsed = collapsedDays.has(day);
        const items = dayRows(day);
        return <section className={'week-day' + (day === date ? ' current' : '')} key={day}>
          <header className="week-day-head"><button className="week-collapse" aria-expanded={!collapsed}
            aria-label={(collapsed ? 'Show' : 'Hide') + ' tasks for ' + formatDay(day)}
            onClick={() => setCollapsedDays(previous => {
              const next = new Set(previous);
              if (next.has(day)) next.delete(day);
              else next.add(day);
              return next;
            })}>{collapsed ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}</button>
            <h2>{formatDay(day, { weekday: 'long' })} {shortDate(day)}</h2>
            <button className="plan-button compact" aria-label={'Add task on ' + formatDay(day)} onClick={() => addTask(day)}><Plus size={14} aria-hidden="true" /> Add</button>
          </header>
          {!collapsed && <div className="week-items">{items.length ? items.map(item => row(item, item.task)) : <p className="empty">Nothing planned.</p>}</div>}
          <button className="plan-button compact week-add-task" onClick={() => addTask(day)}><Plus size={14} aria-hidden="true" /> Add task</button>
        </section>;
      })}</div>
    </section>;
  }

  function renderCalendar() {
    const days = Array.from({ length: 42 }, (_, index) => addDays(monday(month + '-01'), index));
    const tasks = tasksOn(selected);
    const events = eventsOn(selected);
    return <section className="plan-page calendar-page">
      <PlanHeader label="Monthly planner" title={formatDay(month + '-01', { month: 'long', year: 'numeric' })}>
        <div className="plan-actions">{viewSwitch('calendar')}
          <button className="plan-button" onClick={() => changeMonth(-1)}>Previous Month</button>
          <button className="plan-button" onClick={() => selectDate(date)}>Today</button>
          <button className="plan-button" onClick={() => changeMonth(1)}>Next Month</button>
        </div>
      </PlanHeader>
      <div className="calendar-layout">
        <section className="plan-calendar" aria-label="Month calendar">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <b key={day}>{day}</b>)}
          {days.map(day => {
            const calendarEvents = eventsOn(day);
            const calendarTasks = tasksOn(day);
            const items = [...calendarEvents.map(item => ({ ...item, task: false, done: false })), ...calendarTasks.map(item => ({ ...item, task: true }))];
            return <button className={day.slice(0, 7) !== month ? 'outside' : ''} aria-pressed={day === selected}
              aria-current={day === date ? 'date' : undefined} aria-label={`${formatDay(day)}, ${calendarEvents.length} events and ${calendarTasks.length} tasks${items.length ? ': ' + items.map(item => item.title).join(', ') : ''}`}
              key={day} onClick={() => selectDate(day)}>
              <strong>{Number(day.slice(8))}</strong>
              {items.slice(0, 3).map(item => <span key={(item.task ? 'task-' : 'event-') + item.id} className={'plan-chip' + (item.done ? ' calendar-done' : '')}
                title={item.title} data-category={item.task ? 'Work' : 'Personal'}>{item.title}</span>)}
              {items.length > 3 && <small>+{items.length - 3} more</small>}
            </button>;
          })}
        </section>
        <aside className="calendar-detail">
          <section><p className="plan-eyebrow">{formatDay(selected)}</p><h2>Important events</h2>
            {events.length ? events.map(item => row(item, false)) : <p className="empty">No events on this date.</p>}
            <button className="plan-button primary" onClick={() => setEditor({ kind: 'event', date: selected })}><Plus size={14} aria-hidden="true" /> Add event</button>
          </section>
          <section><h2>Weekly planner tasks</h2>
            {tasks.length ? tasks.map(item => row(item, true)) : <p className="empty">No tasks on this date.</p>}
            <button className="plan-button compact" onClick={() => addTask(selected)}><Plus size={14} aria-hidden="true" /> Add task</button>
          </section>
        </aside>
      </div>
    </section>;
  }

  function renderTasks() {
    const tasks = ordered(plan.tasks.filter(item => (area === 'All areas' || item.tag === area) &&
      (filter === 'all' || (filter === 'focus' && item.focus) || (filter === 'todo' && !item.done) || (filter === 'done' && item.done))));
    const overdue = tasks.filter(item => !item.done && item.date < date);
    const current = tasks.filter(item => item.date === date);
    const completed = tasks.filter(item => item.done && item.date < date);
    const upcoming = new Map<string, Task[]>();
    for (const item of tasks.filter(item => item.date > date)) {
      const group = upcoming.get(item.date);
      if (group) group.push(item);
      else upcoming.set(item.date, [item]);
    }
    const group = (label: string, caption: string, entries: Task[], marker: ReactNode) => entries.length > 0 && <section>
      <h2 className="task-group"><span aria-hidden="true">{marker}</span>{label}<small>· {caption}</small><output>{entries.length}</output></h2>
      {entries.map(item => row(item, true, true))}
    </section>;
    const hasTasks = plan.tasks.length > 0;
    return <section className="plan-page tasks-page">
      <PlanHeader label={openCount(plan.tasks) + ' open today and overdue'} title="Tasks"><div className="plan-actions">
        {hasTasks && <div className="task-filters" role="group" aria-label="Task status">{filters.map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>}
        <button className="plan-button primary" onClick={() => addTask(date, true)}><Plus size={14} aria-hidden="true" /> New task</button>
      </div></PlanHeader>
      {hasTasks && <div className="task-areas" role="group" aria-label="Life area">{['All areas', ...categories].map(category => <button key={category}
        className="plan-chip" data-category={category} aria-pressed={category === area} onClick={() => setArea(category)}>{category}</button>)}</div>}
      <form className="task-quick" noValidate onInput={clearQuick} onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget;
        const input = form.elements.namedItem('quick') as HTMLInputElement;
        if (!checkQuick(form)) return;
        if (quickAdd(input.value)) { form.reset(); return; }
        input.setCustomValidity('Enter a task title.');
        checkQuick(form);
      }}>
        <button type="submit" aria-label="Save quick task"><Plus size={14} aria-hidden="true" /></button>
        <input name="quick" maxLength={200} aria-label="Add a task" placeholder="Add a task · try “Call bank @3pm 15m #money”" required pattern={String.raw`.*\S.*`} data-error="Enter a task title." autoComplete="off" {...fieldProps(quickError, 'quick')} />
        <button type="button" className="quick-command" aria-label="Open command search" onClick={() => setCommandOpen(true)}><Search size={14} aria-hidden="true" /></button>
      </form>
      <FieldMessage error={quickError} name="quick" />
      <div className="plan-list">
        {!hasTasks ? <div className="empty empty-action"><p>Tasks keep track of what you need to do and when.</p>
          <button type="button" className="plan-button compact" onClick={() => addTask(date, true)}>Add first task</button></div>
          : !tasks.length && <p className="empty">No tasks match.</p>}
        {group('Overdue', 'move or finish these first', overdue, <Circle size={8} aria-hidden="true" />)}
        {group('Today', shortDate(date), current, <Sun size={14} aria-hidden="true" />)}
        {[...upcoming].map(([day, entries]) => <div key={day}>{group(day === addDays(date, 1) ? 'Tomorrow' : formatDay(day, { weekday: 'long' }), shortDate(day), entries, <Square size={14} aria-hidden="true" />)}</div>)}
        {completed.length > 0 && <>
          <button className="task-group" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}><span aria-hidden="true">{showDone ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>Completed earlier<output>{completed.length}</output></button>
          {showDone && completed.map(item => row(item, true, true))}
        </>}
      </div>
    </section>;
  }

  function renderHabits() {
    const days = week(habitOffset);
    const eligible = days.filter(day => day <= date);
    const possible = eligible.length * plan.habits.length;
    const checked = plan.habits.reduce((count, habit) => count + eligible.filter(day => habit.days[day]).length, 0);
    const todayCount = plan.habits.filter(habit => habit.days[date]).length;
    const longest = plan.habits.reduce<{ name: string; days: number }>((best, habit) => {
      const days = streak(habit, date);
      return !best.name || days > best.days ? { name: habit.name, days } : best;
    }, { name: '', days: 0 });
    function matrix(kind: HabitKind) {
      const avoidance = kind === 'avoidance';
      const title = avoidance ? 'Avoid / leave bad habits' : 'Positive habits';
      const addLabel = avoidance ? 'Add habit to avoid' : 'Add habit';
      return <section className={avoidance ? 'avoidance-habits' : 'positive-habits'} aria-label={title}>
        <div className="habit-card">
          <header className="habit-heading"><div>{avoidance && <p className="plan-eyebrow">Break the pattern</p>}<h2>{title}</h2>
            <p>{avoidance ? 'Check a day when you successfully avoided the habit.' : 'Check a day when you completed the habit.'}</p></div>
            {avoidance && <span className="plan-chip habit-score">{plan.avoidance.filter(habit => habit.days[date]).length}/{plan.avoidance.length} avoided today</span>}
          </header>
          <div className="habit-scroll" tabIndex={0} role="region" aria-label={title + ' weekly check-ins'}>
            <table>
              {avoidance && <colgroup><col className="habit-name-column" /><col className="habit-day-column" span={7} />
                <col className="habit-streak-column" /><col />
              </colgroup>}
              <thead><tr><th scope="col">{avoidance ? 'Habit to avoid' : 'Habit'}</th>
              {days.map(day => <th scope="col" className={day === date ? 'current' : day > date ? 'future' : undefined} key={day}
                aria-label={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
                <time dateTime={day} aria-current={day === date ? 'date' : undefined}>{formatDay(day, { weekday: 'short' }).slice(0, 2)}<br />{Number(day.slice(8))}</time>
              </th>)}
              <th scope="col">Streak</th><th scope="col"><span className="plan-visually-hidden">Actions</span></th>
            </tr></thead>
            <tbody>{plan[kind].map(habit => <tr key={habit.id}>
              <th scope="row"><strong>{habit.name}</strong><CategoryChip category={habit.tag} /></th>
              {days.map(day => <td key={day}><label className={'habit-cell' + (day === date ? ' current' : day > date ? ' future' : '')}>
                <input type="checkbox" aria-label={(avoidance ? 'Avoided ' : 'Completed ') + habit.name + ' on ' + shortDate(day)}
                  checked={Boolean(habit.days[day])} onChange={event => {
                  const checked = event.currentTarget.checked;
                  const updated = { ...habit.days };
                  if (checked) updated[day] = true;
                  else delete updated[day];
                  save({ ...plan, [kind]: plan[kind].map(item => item.id === habit.id ? { ...item, days: updated } : item) });
                }} />
                <span aria-hidden="true"><Check size={14} aria-hidden="true" /></span>
              </label></td>)}
              <td><span className="habit-streak"><span aria-hidden="true"><Diamond size={12} aria-hidden="true" /></span>{streak(habit, date)}</span></td>
              <td><div className="habit-actions">
                <button className="plan-button compact" id={`habit-edit-${kind}-${habit.id}`} aria-label={'Edit ' + habit.name} onClick={() => setEditor({ kind, item: habit })}>Edit</button>
                <button className="plan-icon-button" aria-label={'Delete ' + habit.name} onClick={() => setEditor({ kind: 'delete', collection: kind, id: habit.id, name: habit.name })}>
                  {avoidance ? <svg className="habit-delete-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 4.5h11v11H7L1.5 10 7 4.5Z M9.5 7.5l5 5m0-5-5 5" />
                  </svg> : <Trash />}
                </button>
              </div></td>
            </tr>)}</tbody></table>
          </div>
          {!plan[kind].length && <div className="empty empty-action"><p>{avoidance ? 'Nothing to avoid yet. List a habit you want to leave and check each day you stay clear of it.' : 'No habits yet. Add a small daily habit and check it off each day to build a streak.'}</p>
            <button type="button" className="plan-button compact" onClick={event => event.currentTarget.closest('section')?.querySelector<HTMLInputElement>('.habit-form input[name="name"]')?.focus()}>{avoidance ? 'Add first habit to avoid' : 'Add first habit'}</button></div>}
        </div>
        <form className="habit-form" noValidate onInput={habitForms[kind].clear} onSubmit={event => {
          event.preventDefault();
          const form = event.currentTarget;
          if (!habitForms[kind].check(form)) return;
          const fields = new FormData(form);
          const name = String(fields.get('name')).trim();
          if (name && save({ ...plan, [kind]: [...plan[kind], { id: crypto.randomUUID(), name, tag: String(fields.get('category')), days: {} }] })) form.reset();
        }}>
          <input name="name" maxLength={200} aria-label={avoidance ? 'Habit to avoid' : 'Habit name'} required pattern={String.raw`.*\S.*`} data-error={avoidance ? 'Enter a habit to avoid' : 'Enter a habit name'} placeholder={avoidance ? 'Habit to leave, e.g. Late-night scrolling' : 'New habit, e.g. Sleep by 11 PM'} {...fieldProps(habitForms[kind].error, 'name')} />
          <CategorySelect value="Work" label={avoidance ? 'Avoidance category' : 'Habit category'} options={habitCategories} />
          <button className={'plan-button' + (avoidance ? '' : ' primary')} type="submit"><Plus size={14} aria-hidden="true" /> {addLabel}</button>
          <FieldMessage error={habitForms[kind].error} name="name" />
        </form>
      </section>;
    }
    return <section className="plan-page habits-page">
      <PlanHeader label="Habits" title="Habit matrix"><div className="plan-actions habit-week">
        <button className="week-collapse" aria-label="Previous habit week" onClick={() => setHabitOffset(habitOffset - 1)}>‹</button>
        <b>{range(days)}</b>
        <button className="week-collapse" aria-label="Next habit week" disabled={habitOffset === 0} onClick={() => setHabitOffset(habitOffset + 1)}>›</button>
      </div></PlanHeader>
      <div className="habit-stats">
        <section><p>Week completion</p><b>{possible ? Math.round(checked / possible * 100) + '%' : '—'}</b><small>{checked} of {possible} check-ins</small></section>
        <section><p>Longest streak</p><b>{longest.days} days</b>{longest.name && <small>{longest.name}</small>}</section>
        <section><p>Today</p><b>{todayCount}/{plan.habits.length}</b><small>Habits checked</small></section>
      </div>
      {matrix('habits')}{matrix('avoidance')}
    </section>;
  }

  function renderEditor() {
    if (!editor) return null;
    if (editor.kind === 'delete') {
      const { collection, name, id } = editor;
      const label = collection === 'avoidance' || collection === 'habits' ? 'habit' : collection.slice(0, -1);
      return <Modal title={`Delete ${label}?`} close={closeEditor}>
        <p className="plan-dialog-message">“{name}” will be removed.</p>
        <footer><button className="plan-button" onClick={closeEditor}>Cancel</button>
          <button className="plan-button danger" onClick={() => {
            if (save({ ...plan, [collection]: plan[collection].filter(item => item.id !== id) })) closeEditor();
          }}>Delete {label}</button></footer>
      </Modal>;
    }
    if (!('date' in editor)) {
      const { kind, item } = editor;
      return <Modal title={kind === 'avoidance' ? 'Edit habit to avoid' : 'Edit habit'} close={closeEditor}>
        <form noValidate onInput={clearEditor} onSubmit={event => {
          event.preventDefault();
          if (!checkEditor(event.currentTarget)) return;
          const fields = new FormData(event.currentTarget);
          const name = String(fields.get('name')).trim();
          const target = fields.get('kind');
          if (!name || (target !== 'habits' && target !== 'avoidance')) return;
          const moved = target !== kind;
          const id = moved && plan[target].some(entry => entry.id === item.id) ? crypto.randomUUID() : item.id;
          const updated = { ...item, id, name, tag: String(fields.get('category')) };
          const next = moved
            ? {
                ...plan,
                [kind]: plan[kind].filter(entry => entry.id !== item.id),
                [target]: [...plan[target], updated],
              }
            : { ...plan, [kind]: plan[kind].map(entry => entry.id === item.id ? updated : entry) };
          if (!save(next)) return;
          closeEditor();
          if (moved) requestAnimationFrame(() => document.getElementById(`habit-edit-${target}-${id}`)?.focus());
        }}>
          <div className="plan-form"><label>Habit<input name="name" maxLength={200} defaultValue={item.name} required pattern={String.raw`.*\S.*`} data-error="Enter a habit name" data-initial-focus {...fieldProps(editorError, 'name')} /><FieldMessage error={editorError} name="name" /></label>
            <label>Category<CategorySelect value={item.tag} options={habitCategories} /></label>
            <label>Habit type<select name="kind" defaultValue={kind}>
              <option value="habits">Positive habit</option><option value="avoidance">Habit to avoid</option>
            </select></label></div>
          <footer><button type="button" className="plan-button" onClick={closeEditor}>Cancel</button><button className="plan-button primary">Save</button></footer>
        </form>
      </Modal>;
    }

    const { kind, item } = editor;
    function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (!editor || !("date" in editor) || !checkEditor(event.currentTarget)) return;
      const fields = new FormData(event.currentTarget);
      const title = String(fields.get('title')).trim();
      if (!title) return;
      const changed = {
        id: editor.item?.id ?? crypto.randomUUID(), title, date: String(fields.get('date')),
        time: String(fields.get('time')), description: String(fields.get('description')).trim(),
      };
      if (editor.kind === 'task') {
        const task = {
          ...editor.item, ...changed, tag: String(fields.get('category')), done: editor.item?.done ?? false,
          ...(editor.showDetails && { duration: Number(fields.get('duration')), focus: fields.has('focus') }),
        };
        if (!save({ ...plan, tasks: editor.item ? plan.tasks.map(entry => entry.id === task.id ? task : entry) : [...plan.tasks, task] })) return;
      } else {
        if (!save({ ...plan, events: editor.item ? plan.events.map(entry => entry.id === changed.id ? changed : entry) : [...plan.events, changed] })) return;
        selectDate(changed.date);
      }
      closeEditor();
    }
    return <Modal title={(item ? 'Edit ' : 'Add ') + kind} close={closeEditor}>
      <form noValidate onSubmit={submit} onInput={clearEditor}>
        <div className="plan-form">
          <label>Title *<input name="title" maxLength={200} aria-label={kind === 'task' ? 'Task title' : 'Event title'} defaultValue={item?.title} required pattern={String.raw`.*\S.*`} data-error={'Enter ' + (kind === 'task' ? 'a task' : 'an event') + ' title'} data-initial-focus {...fieldProps(editorError, 'title')} /><FieldMessage error={editorError} name="title" /></label>
          <div className="plan-form-pair">
            <label>Date<input name="date" aria-label={kind === 'task' ? 'Task date' : 'Event date'} type="date" defaultValue={editor.date} required data-error={'Choose the ' + kind + ' date'} {...fieldProps(editorError, 'date')} /><FieldMessage error={editorError} name="date" /></label>
            <label>Time (optional)<input name="time" aria-label={kind === 'task' ? 'Task time' : 'Event time'} type="time" defaultValue={item?.time} /></label>
          </div>
          {editor.kind === 'task' && <label>Category<CategorySelect value={editor.item?.tag ?? 'Uncategorized'} label="Task category" /></label>}
          <label>Description (optional)<textarea name="description" aria-label={kind === 'task' ? 'Task description' : 'Event description'} defaultValue={item?.description} rows={3} /></label>
          {editor.kind === 'task' && editor.showDetails && <div className="plan-form-pair task-options">
            <label>Duration (minutes)<input name="duration" aria-label="Duration (minutes)" type="number" min={5} max={600} defaultValue={editor.item?.duration ?? 30} required data-error="Enter a duration from 5 to 600 minutes" {...fieldProps(editorError, 'duration')} /><FieldMessage error={editorError} name="duration" /></label>
            <label><input name="focus" type="checkbox" defaultChecked={editor.item?.focus} /> Deep focus</label>
          </div>}
        </div>
        <footer><button className="plan-button" type="button" onClick={closeEditor}>Cancel</button><button className="plan-button primary" type="submit">Save</button></footer>
      </form>
    </Modal>;
  }

  if (!ready) return view ? <section className="planner-section"><p>Loading your Plan workspace…</p></section> : null;
  const workTasks = view === 'projects' && !storageError
    ? ordered(plan.tasks.filter(task => task.tag === 'Work' && !task.done))
    : [];
  const content = view === null ? null : view === 'projects' ? <ProjectEditor
    today={date}
    taskCount={storageError ? undefined : workTasks.length}
    overdueCount={workTasks.filter(task => task.date && task.date < date).length}
    taskError={storageError}
    taskRows={workTasks.map(task => row(task, true, true))}
  /> : storageError ? <section className="planner-section"><p role="alert">{storageError}</p></section>
    : ({ today: renderToday, week: renderWeek, calendar: renderCalendar, tasks: renderTasks, habits: renderHabits })[view]();
  const query = command.trim().toLowerCase();
  return <>
    {content}
    {!storageError && renderEditor()}
    {commandOpen && !editor && <Modal title="Search or command" close={closeCommand}>
      <form className="plan-form command-form" noValidate onSubmit={event => { event.preventDefault(); if (quickAdd(command)) closeCommand(); }}>
        <label>Search Plan<input value={command} onChange={event => setCommand(event.target.value)} data-initial-focus /></label>
        <div className="command-results">
          {areas.filter(({ label }) => label.toLowerCase().includes(query)).map(({ view: target, label }) =>
            <button type="button" className="plan-button" key={target} onClick={() => { closeCommand(); openView(target); }}>{label}</button>)}
          {!storageError && query && plan.tasks.filter(task => task.title.toLowerCase().includes(query)).slice(0, 6).map(task =>
            <button type="button" className="plan-button" key={task.id} onClick={() => { if (view === null) openView('tasks'); closeCommand(); taskEditor(task, true); }}>{task.title}</button>)}
          {!storageError && query && parseQuick(command, date).title && <button className="plan-button primary" type="submit"><Plus size={14} aria-hidden="true" /> Add “{parseQuick(command, date).title}”</button>}
        </div>
      </form>
    </Modal>}
  </>;
}
