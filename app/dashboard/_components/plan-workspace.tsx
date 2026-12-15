'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import ProjectEditor from './project-editor';
import Modal from './planner-dialog';
import PlanEditor from './plan-editor';
import PlanRow from './plan-row';
import TodayView from './plan-today';
import WeekView from './plan-week';
import CalendarView from './plan-calendar';
import TasksView from './plan-tasks';
import HabitsView from './plan-habits';
import { ordered, parseQuick } from '../_lib/quick-add';
import { useFieldError, type FieldError } from './use-field-error';
import type { View } from './dashboard-shell';
import {
  addDays,
  emptyPlan,
  formatDay,
  monday,
  PLAN_KEY,
  readPlan,
  repeatingBetween,
  tasksOnDay,
  today,
  type Event,
  type Plan,
  type Repeat,
  type ShownTask,
  type Task,
} from '../_lib/plan';
import {
  REPEAT_AHEAD,
  type Editor,
  type HabitKind,
  type PlanTools,
  type TaskFilter,
  type RepeatChoice,
} from './plan-types';

export type PlanView = 'today' | 'week' | 'calendar' | 'tasks' | 'habits' | 'projects';

/**
 * The Plan area: Today, Week planner, Calendar, Tasks and Habits (one file each), the task and
 * habit dialogs (plan-editor.tsx) and the command search. All state lives here, so a view keeps
 * its week, filters and month when you switch away and back.
 */
export default function PlanWorkspace({
  view,
  areas,
  openView,
  onTaskCount,
  commandOpen,
  setCommandOpen,
  greetingName,
  todayBanner,
  todayChecklist,
}: {
  view: PlanView | null;
  areas: { view: View; label: string }[];
  greetingName: string;
  /** Shown above Today's heading (the NEW bar of milestone 011). */
  todayBanner?: ReactNode;
  /** The getting-started checklist; it gets a way to open the task form for its "Show me". */
  todayChecklist?: (addTask: () => void) => ReactNode;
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
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [area, setArea] = useState('All areas');
  const [showDone, setShowDone] = useState(false);
  const [command, setCommand] = useState('');
  const { error: editorError, check: checkEditor, clear: clearEditor } = useFieldError();
  const { error: habitError, check: checkHabit, clear: clearHabit } = useFieldError();
  const { error: avoidanceError, check: checkAvoidance, clear: clearAvoidance } = useFieldError();
  const { error: quickError, check: checkQuick, clear: clearQuick } = useFieldError();
  const habitForms: Record<
    HabitKind,
    { error: FieldError; check: (form: HTMLFormElement) => boolean; clear: () => void }
  > = {
    habits: { error: habitError, check: checkHabit, clear: clearHabit },
    avoidance: { error: avoidanceError, check: checkAvoidance, clear: clearAvoidance },
  };
  const [repeatChoice, setRepeatChoice] = useState<RepeatChoice>('never');
  const snapshot = useRef<string | null>(null);
  // Missed days of a repeating task are not counted as overdue; only today's day is.
  const openCount = (items: Task[]) =>
    items.filter(task => !task.repeat && !task.done && task.date <= today()).length +
    tasksOnDay(
      items.filter(task => task.repeat),
      today()
    ).filter(task => !task.done).length;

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
        setStorageError(
          'Plan data changed in another tab. Reload before editing; nothing was overwritten.'
        );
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
    return save({
      ...plan,
      tasks: [...plan.tasks, { ...draft, id: crypto.randomUUID(), done: false }],
    });
  }

  function closeCommand() {
    setCommand('');
    setCommandOpen(false);
  }

  const tasksOn = (day: string) => ordered(tasksOnDay(plan.tasks, day));
  const eventsOn = (day: string) => ordered(plan.events.filter(item => item.date === day));
  const week = (offset: number) =>
    Array.from({ length: 7 }, (_, index) => addDays(monday(date), offset * 7 + index));
  const shortDate = (day: string) => formatDay(day, { day: 'numeric', month: 'short' });
  const range = (days: string[]) => shortDate(days[0]) + ' – ' + shortDate(days[6]);
  const closeEditor = () => {
    setEditor(null);
    clearEditor();
  };
  const seriesOf = (item: ShownTask) => plan.tasks.find(entry => entry.id === item.series);
  function taskEditor(item: ShownTask, showDetails: boolean) {
    if (item.series) {
      setEditor({ kind: 'repeat-scope', action: 'edit', item, showDetails });
      return;
    }
    setRepeatChoice(item.repeat?.every ?? 'never');
    setEditor({
      kind: 'task',
      date: item.date,
      item,
      showDetails,
      scope: item.repeat ? 'all' : undefined,
    });
  }
  function addTask(day: string, showDetails = false) {
    setRepeatChoice('never');
    setEditor({ kind: 'task', date: day, showDetails });
  }
  /** Ticks or unticks a task; for a repeating task only that day changes. */
  function toggleDone(item: ShownTask) {
    const series = item.series ? seriesOf(item) : undefined;
    if (series?.repeat) {
      const done = series.repeat.done ?? [];
      const repeat = {
        ...series.repeat,
        done: item.done ? done.filter(day => day !== item.date) : [...done, item.date],
      };
      save({
        ...plan,
        tasks: plan.tasks.map(entry => (entry.id === series.id ? { ...series, repeat } : entry)),
      });
    } else
      save({
        ...plan,
        tasks: plan.tasks.map(entry =>
          entry.id === item.id ? { ...entry, done: !entry.done } : entry
        ),
      });
  }
  function confirmDelete() {
    if (editor?.kind !== 'delete') return;
    const { collection, id } = editor;
    if (save({ ...plan, [collection]: plan[collection].filter(item => item.id !== id) }))
      closeEditor();
  }
  /** Saves the task or event dialog. */
  function saveEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !('date' in editor) || !checkEditor(event.currentTarget)) return;
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title')).trim();
    if (!title) return;
    const changed = {
      id: editor.item?.id ?? crypto.randomUUID(),
      title,
      date: String(fields.get('date')),
      time: String(fields.get('time')),
      description: String(fields.get('description')).trim(),
    };
    if (editor.kind === 'task') {
      const details = {
        tag: String(fields.get('category')),
        ...(editor.showDetails && {
          duration: Number(fields.get('duration')),
          focus: fields.has('focus'),
        }),
      };
      if (editor.scope === 'one' && editor.item?.series) {
        // One day of a repeating task: that day leaves the series and becomes its own task.
        const day = editor.item.date;
        const series = seriesOf(editor.item);
        if (!series) return;
        const single: Task = {
          ...series,
          ...changed,
          ...details,
          id: crypto.randomUUID(),
          done: editor.item.done,
          repeat: undefined,
        };
        if (
          !save({
            ...plan,
            tasks: [
              ...plan.tasks.map(entry => (entry.id === series.id ? skipDay(series, day) : entry)),
              single,
            ],
          })
        )
          return;
      } else {
        const every = String(fields.get('repeat') ?? 'never') as RepeatChoice;
        const until = String(fields.get('until') ?? '');
        if (every !== 'never' && until && until < changed.date) {
          const input = event.currentTarget.elements.namedItem('until') as HTMLInputElement;
          input.setCustomValidity('Choose an end date on or after the first date');
          checkEditor(event.currentTarget);
          return;
        }
        const previous = editor.item?.repeat;
        const repeat: Repeat | undefined =
          every === 'never'
            ? undefined
            : { skip: previous?.skip, done: previous?.done, every, until: until || undefined };
        const task: Task = {
          ...editor.item,
          ...changed,
          ...details,
          series: undefined,
          repeat,
          done: every === 'never' && !previous ? (editor.item?.done ?? false) : false,
        } as Task;
        if (
          !save({
            ...plan,
            tasks: editor.item
              ? plan.tasks.map(entry => (entry.id === task.id ? task : entry))
              : [...plan.tasks, task],
          })
        )
          return;
      }
    } else {
      if (
        !save({
          ...plan,
          events: editor.item
            ? plan.events.map(entry => (entry.id === changed.id ? changed : entry))
            : [...plan.events, changed],
        })
      )
        return;
      selectDate(changed.date);
    }
    closeEditor();
  }

  /** Saves the habit edit dialog, moving the habit between the two lists when its type changes. */
  function saveHabitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || (editor.kind !== 'habits' && editor.kind !== 'avoidance')) return;
    const { kind, item } = editor;
    if (!checkEditor(event.currentTarget)) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('name')).trim();
    const target = fields.get('kind');
    if (!name || (target !== 'habits' && target !== 'avoidance')) return;
    const moved = target !== kind;
    const id =
      moved && plan[target].some(entry => entry.id === item.id) ? crypto.randomUUID() : item.id;
    const updated = { ...item, id, name, tag: String(fields.get('category')) };
    const next = moved
      ? {
          ...plan,
          [kind]: plan[kind].filter(entry => entry.id !== item.id),
          [target]: [...plan[target], updated],
        }
      : { ...plan, [kind]: plan[kind].map(entry => (entry.id === item.id ? updated : entry)) };
    if (!save(next)) return;
    closeEditor();
    if (moved)
      requestAnimationFrame(() => document.getElementById(`habit-edit-${target}-${id}`)?.focus());
  }
  /** The answer to "only this day or all of them?" for editing or deleting a repeating task. */
  function chooseScope(choice: 'one' | 'all') {
    if (editor?.kind !== 'repeat-scope') return;
    const { action, item, showDetails } = editor;
    const series = seriesOf(item);
    if (!series?.repeat) return;
    if (action === 'delete') {
      const tasks =
        choice === 'one'
          ? plan.tasks.map(entry => (entry.id === series.id ? skipDay(series, item.date) : entry))
          : plan.tasks.filter(entry => entry.id !== series.id);
      if (save({ ...plan, tasks })) closeEditor();
      return;
    }
    setRepeatChoice(choice === 'one' ? 'never' : series.repeat.every);
    setEditor(
      choice === 'one'
        ? { kind: 'task', date: item.date, item, showDetails, scope: 'one' }
        : { kind: 'task', date: series.date, item: series, showDetails, scope: 'all' }
    );
  }
  /** Removes one day of a repeating task: the rest of the series stays. */
  function skipDay(series: Task, day: string) {
    if (!series.repeat) return { ...series };
    return {
      ...series,
      repeat: {
        ...series.repeat,
        skip: [...(series.repeat.skip ?? []), day],
        done: (series.repeat.done ?? []).filter(entry => entry !== day),
      },
    };
  }

  const rowActions = { seriesOf, taskEditor, toggleDone, setEditor, shortDate };
  function row(item: ShownTask | Event, task: boolean, detailed = false) {
    return (
      <PlanRow
        key={(task ? 'task-' : 'event-') + item.id}
        item={item}
        task={task}
        detailed={detailed}
        actions={rowActions}
      />
    );
  }
  const tools: PlanTools = {
    plan,
    date,
    save,
    row,
    dayRows,
    tasksOn,
    eventsOn,
    week,
    shortDate,
    range,
    addTask,
    setEditor,
    openView,
    openCount,
  };

  function dayRows(day: string) {
    return ordered([
      ...eventsOn(day).map(item => ({ ...item, task: false })),
      ...tasksOn(day).map(item => ({ ...item, task: true })),
    ]);
  }

  if (!ready)
    return view ? (
      <section className="planner-section">
        <p>Loading your Plan workspace…</p>
      </section>
    ) : null;
  const workTasks =
    view === 'projects' && !storageError
      ? ordered(
          [
            ...plan.tasks.filter(task => !task.repeat),
            ...repeatingBetween(plan.tasks, date, addDays(date, REPEAT_AHEAD)),
          ].filter(task => task.tag === 'Work' && !task.done)
        )
      : [];
  const content =
    view === null ? null : view === 'projects' ? (
      <ProjectEditor
        today={date}
        taskCount={storageError ? undefined : workTasks.length}
        overdueCount={workTasks.filter(task => task.date && task.date < date).length}
        taskError={storageError}
        taskRows={workTasks.map(task => row(task, true, true))}
      />
    ) : storageError ? (
      <section className="planner-section">
        <p role="alert">{storageError}</p>
      </section>
    ) : (
      {
        today: () => (
          <TodayView
            tools={tools}
            greetingName={greetingName}
            banner={todayBanner}
            checklist={todayChecklist}
          />
        ),
        week: () => (
          <WeekView
            tools={tools}
            weekOffset={weekOffset}
            setWeekOffset={setWeekOffset}
            collapsedDays={collapsedDays}
            setCollapsedDays={setCollapsedDays}
          />
        ),
        calendar: () => (
          <CalendarView
            tools={tools}
            month={month}
            selected={selected}
            selectDate={selectDate}
            changeMonth={changeMonth}
          />
        ),
        tasks: () => (
          <TasksView
            tools={tools}
            filter={filter}
            setFilter={setFilter}
            area={area}
            setArea={setArea}
            showDone={showDone}
            setShowDone={setShowDone}
            quickAdd={quickAdd}
            quickForm={{ error: quickError, check: checkQuick, clear: clearQuick }}
            setCommandOpen={setCommandOpen}
          />
        ),
        habits: () => (
          <HabitsView
            tools={tools}
            habitOffset={habitOffset}
            setHabitOffset={setHabitOffset}
            habitForms={habitForms}
          />
        ),
      }[view]()
    );
  const query = command.trim().toLowerCase();
  return (
    <>
      {content}
      {!storageError && (
        <PlanEditor
          editor={editor}
          editorError={editorError}
          clearEditor={clearEditor}
          closeEditor={closeEditor}
          repeatChoice={repeatChoice}
          setRepeatChoice={setRepeatChoice}
          seriesOf={seriesOf}
          chooseScope={chooseScope}
          confirmDelete={confirmDelete}
          saveEditor={saveEditor}
          saveHabitEdit={saveHabitEdit}
        />
      )}
      {commandOpen && !editor && (
        <Modal title="Search or command" close={closeCommand}>
          <form
            className="plan-form command-form"
            noValidate
            onSubmit={event => {
              event.preventDefault();
              if (quickAdd(command)) closeCommand();
            }}
          >
            <label>
              Search Plan
              <input
                value={command}
                onChange={event => setCommand(event.target.value)}
                data-initial-focus
              />
            </label>
            <div className="command-results">
              {areas
                .filter(({ label }) => label.toLowerCase().includes(query))
                .map(({ view: target, label }) => (
                  <button
                    type="button"
                    className="plan-button"
                    key={target}
                    onClick={() => {
                      closeCommand();
                      openView(target);
                    }}
                  >
                    {label}
                  </button>
                ))}
              {!storageError &&
                query &&
                plan.tasks
                  .filter(task => task.title.toLowerCase().includes(query))
                  .slice(0, 6)
                  .map(task => (
                    <button
                      type="button"
                      className="plan-button"
                      key={task.id}
                      onClick={() => {
                        if (view === null) openView('tasks');
                        closeCommand();
                        taskEditor(task, true);
                      }}
                    >
                      {task.title}
                    </button>
                  ))}
              {!storageError && query && parseQuick(command, date).title && (
                <button className="plan-button primary" type="submit">
                  <Plus size={14} aria-hidden="true" /> Add “{parseQuick(command, date).title}”
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
