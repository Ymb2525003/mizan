'use client';

import { FormEvent, useEffect, useState } from 'react';
import { categories, importLegacyTasks, readTasks, TASK_KEY, Task } from '../_lib/tasks';

const empty = { title: '', date: '', time: '', tag: 'Uncategorized', description: '' };

export default function TaskEditor() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState(empty);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [message, setMessage] = useState('');
  const [snapshot, setSnapshot] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setTasks(readTasks()); setSnapshot(localStorage.getItem(TASK_KEY)); setReady(true); }
      catch { setError('Task data could not be read. No changes will be saved.'); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function persist(next: Task[]) {
    try {
      if (localStorage.getItem(TASK_KEY) !== snapshot) { setError('Tasks changed in another tab. Reload before saving; your changes were not saved.'); return false; }
      const serialized = JSON.stringify(next);
      localStorage.setItem(TASK_KEY, serialized); setSnapshot(serialized); setTasks(next); setError(''); return true;
    }
    catch { setError('Task changes could not be saved. Please check browser storage.'); return false; }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title || !draft.date) return;
    const fields = { ...draft, title, description: draft.description.trim() };
    const next = editing ? tasks.map((task) => task.id === editing ? { ...task, ...fields } : task) : [...tasks, { id: crypto.randomUUID(), ...fields, done: false }];
    if (persist(next)) { setDraft(empty); setEditing(null); }
  }

  return <section className="planner-section" id="tasks" aria-labelledby="tasks-heading">
    <h2 id="tasks-heading">Tasks</h2>
    <p>Tasks are stored separately on this device. Imported tasks are copies and do not sync with the legacy planner.</p>
    {error && <p role="alert">{error}</p>}
    {ready && <>
      <details><summary>Import legacy tasks</summary>
        <p>In the legacy planner, open Settings and choose Copy data as JSON. Paste it here. Existing imported IDs are skipped; changes in the legacy planner are not synchronized.</p>
        <label htmlFor="legacy-export">Legacy planner JSON</label><textarea id="legacy-export" value={importText} onChange={(event) => setImportText(event.target.value)} />
        <button type="button" onClick={() => { try { const result = importLegacyTasks(importText, tasks); if (persist(result.tasks)) { setMessage(`Imported ${result.added} tasks. Legacy data was not changed.`); setImportText(''); } } catch (cause) { setError(cause instanceof Error ? cause.message : 'Import failed; nothing was changed.'); } }}>Import task copies</button>
        {message && <p role="status">{message}</p>}
      </details>
      <form onSubmit={save}>
        <label htmlFor="task-title">Title</label><input id="task-title" required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <label htmlFor="task-date">Date</label><input id="task-date" type="date" required value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        <label htmlFor="task-time">Time (optional)</label><input id="task-time" type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
        <label htmlFor="task-category">Category</label><select id="task-category" value={draft.tag} onChange={(e) => setDraft({ ...draft, tag: e.target.value })}>{!categories.some((category) => category === draft.tag) && <option>{draft.tag}</option>}{categories.map((category) => <option key={category}>{category}</option>)}</select>
        <label htmlFor="task-description">Description (optional)</label><textarea id="task-description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
        <button type="submit">{editing ? 'Save task' : 'Add task'}</button>
        {editing && <button type="button" onClick={() => { setEditing(null); setDraft(empty); }}>Cancel editing</button>}
      </form>
      <ul>{tasks.slice().sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99')).map((task) => <li key={task.id}>
        <strong>{task.title}</strong> — {task.date}{task.time && ` ${task.time}`} · {task.tag} {task.done && '(completed)'}
        {task.description && <p>{task.description}</p>}
        <button type="button" aria-pressed={task.done} onClick={() => persist(tasks.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))}>Mark {task.title} {task.done ? 'incomplete' : 'complete'}</button>
        <button type="button" onClick={() => { setEditing(task.id); setDraft({ title: task.title, date: task.date, time: task.time, tag: task.tag, description: task.description }); }}>Edit {task.title}</button>
        <button type="button" onClick={() => setDeleting(task.id)}>Delete {task.title}</button>
        {deleting === task.id && <div role="group" aria-label={`Confirm deletion of ${task.title}`}><p>Delete {task.title}?</p><button type="button" onClick={() => { if (persist(tasks.filter((item) => item.id !== task.id))) { setDeleting(null); if (editing === task.id) { setEditing(null); setDraft(empty); } } }}>Confirm delete</button><button type="button" onClick={() => setDeleting(null)}>Cancel deletion</button></div>}
      </li>)}</ul>
    </>}
  </section>;
}
