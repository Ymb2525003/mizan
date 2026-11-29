'use client';

import { FormEvent, useEffect, useState } from 'react';
import { HABIT_KEY, Habit, HabitStore, habitCategories, importLegacyHabits, readHabits } from '../_lib/habits';

const empty = { name: '', tag: 'Uncategorized' };
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function HabitEditor() {
  const [habits, setHabits] = useState<HabitStore>({ positive: [], avoidance: [] });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [importText, setImportText] = useState('');
  const [draft, setDraft] = useState(empty);
  const [kind, setKind] = useState<'positive' | 'avoidance'>('positive');
  const [editing, setEditing] = useState<{ kind: 'positive' | 'avoidance'; id: string } | null>(null);
  const [deleting, setDeleting] = useState<{ kind: 'positive' | 'avoidance'; id: string } | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setHabits(readHabits()); setSnapshot(localStorage.getItem(HABIT_KEY)); setReady(true); }
      catch { setError('Habit data could not be read. No changes will be saved.'); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function persist(next: HabitStore) {
    try {
      if (localStorage.getItem(HABIT_KEY) !== snapshot) { setError('Habits changed in another tab. Reload before saving; your changes were not saved.'); return false; }
      const serialized = JSON.stringify(next);
      localStorage.setItem(HABIT_KEY, serialized); setSnapshot(serialized); setHabits(next); setError(''); return true;
    } catch { setError('Habit changes could not be saved. Please check browser storage.'); return false; }
  }

  function update(kindToUpdate: 'positive' | 'avoidance', updater: (items: Habit[]) => Habit[]) {
    return persist({ ...habits, [kindToUpdate]: updater(habits[kindToUpdate]) });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) return;
    if (editing) {
      if (update(editing.kind, (items) => items.map((habit) => habit.id === editing.id ? { ...habit, name, tag: draft.tag } : habit))) { setEditing(null); setDraft(empty); }
    } else if (update(kind, (items) => [...items, { id: crypto.randomUUID(), name, tag: draft.tag, days: {} }])) setDraft(empty);
  }

  function toggle(kindToUpdate: 'positive' | 'avoidance', habit: Habit) {
    const date = today();
    update(kindToUpdate, (items) => items.map((item) => item.id !== habit.id ? item : { ...item, days: item.days[date] ? Object.fromEntries(Object.entries(item.days).filter(([key]) => key !== date)) : { ...item.days, [date]: true } }));
  }

  const renderCollection = (collectionKind: 'positive' | 'avoidance', heading: string, note: string) => <section className="habit-collection" aria-labelledby={`${collectionKind}-habits-heading`}>
    <h3 id={`${collectionKind}-habits-heading`}>{heading}</h3><p>{note}</p>
    <ul>{habits[collectionKind].map((habit) => <li key={habit.id}><strong>{habit.name}</strong> — {habit.tag} {habit.days[today()] && '(checked today)'}
      <button type="button" aria-pressed={!!habit.days[today()]} onClick={() => toggle(collectionKind, habit)}>Mark {habit.name} {habit.days[today()] ? 'not done today' : 'done today'}</button>
      <button type="button" onClick={() => { setEditing({ kind: collectionKind, id: habit.id }); setDraft({ name: habit.name, tag: habit.tag }); }}>Edit {habit.name}</button>
      <button type="button" onClick={() => setDeleting({ kind: collectionKind, id: habit.id })}>Delete {habit.name}</button>
      {deleting?.kind === collectionKind && deleting.id === habit.id && <div role="group" aria-label={`Confirm deletion of ${habit.name}`}><p>Delete {habit.name}?</p><button type="button" onClick={() => { if (update(collectionKind, (items) => items.filter((item) => item.id !== habit.id))) { setDeleting(null); if (editing?.id === habit.id && editing.kind === collectionKind) { setEditing(null); setDraft(empty); } } }}>Confirm delete</button><button type="button" onClick={() => setDeleting(null)}>Cancel deletion</button></div>}
    </li>)}</ul>
  </section>;

  return <section className="planner-section" id="habits" aria-labelledby="habits-heading">
    <p className="eyebrow">Habits</p><h2 id="habits-heading">Daily check-ins</h2>
    <p>Habits are stored separately on this device. Importing creates copies and never changes or synchronizes your legacy planner.</p>
    {error && <p role="alert">{error}</p>}
    {ready && <>
      <details><summary>Import legacy habits</summary><p>In the legacy planner, open Settings and choose Copy data as JSON. Paste the version 2 export here; positive and avoidance habits are copied separately.</p><label htmlFor="legacy-habit-export">Legacy habit planner JSON</label><textarea id="legacy-habit-export" value={importText} onChange={(event) => setImportText(event.target.value)} /><button type="button" onClick={() => { try { const result = importLegacyHabits(importText, habits); if (persist(result.habits)) { setMessage(`Imported ${result.added} habits. Legacy data was not changed.`); setImportText(''); } } catch (cause) { setError(cause instanceof Error ? cause.message : 'Import failed; nothing was changed.'); } }}>Import habit copies</button>{message && <p role="status">{message}</p>}</details>
      {renderCollection('positive', 'Positive habits', 'Mark a day when you completed the habit.')}
      {renderCollection('avoidance', 'Avoidance habits', 'Mark a day when you successfully avoided the habit.')}
      <form onSubmit={save}><label htmlFor="habit-kind">Habit type</label><select id="habit-kind" value={editing?.kind ?? kind} disabled={!!editing} onChange={(event) => setKind(event.target.value as 'positive' | 'avoidance')}><option value="positive">Positive habit</option><option value="avoidance">Habit to avoid</option></select><label htmlFor="habit-name">Habit name</label><input id="habit-name" required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /><label htmlFor="habit-category">Category</label><select id="habit-category" value={draft.tag} onChange={(event) => setDraft({ ...draft, tag: event.target.value })}>{!habitCategories.some((category) => category === draft.tag) && <option>{draft.tag}</option>}{habitCategories.map((category) => <option key={category}>{category}</option>)}</select><button type="submit">{editing ? 'Save habit' : 'Add habit'}</button>{editing && <button type="button" onClick={() => { setEditing(null); setDraft(empty); }}>Cancel editing</button>}</form>
    </>}
  </section>;
}
