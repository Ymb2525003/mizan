'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CalendarEvent, EVENT_KEY, readEvents } from '../_lib/events';

const empty = { title: '', date: '', time: '', description: '' };
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const iso = (date: Date) => date.toISOString().slice(0, 10);
const monthLabel = (month: string) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));

export default function CalendarEditor() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [draft, setDraft] = useState(empty);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [month, setMonth] = useState(() => iso(new Date()).slice(0, 7));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setEvents(readEvents()); setSnapshot(localStorage.getItem(EVENT_KEY)); setReady(true); }
      catch { setError('Event data could not be read. No changes will be saved.'); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function persist(next: CalendarEvent[]) {
    try {
      if (localStorage.getItem(EVENT_KEY) !== snapshot) { setError('Events changed in another tab. Reload before saving; your changes were not saved.'); return false; }
      const serialized = JSON.stringify(next);
      localStorage.setItem(EVENT_KEY, serialized); setSnapshot(serialized); setEvents(next); setError(''); return true;
    } catch { setError('Event changes could not be saved. Please check browser storage.'); return false; }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title || !draft.date) return;
    const fields = { ...draft, title, description: draft.description.trim() };
    const next = editing ? events.map((item) => item.id === editing ? { ...item, ...fields } : item) : [...events, { id: crypto.randomUUID(), ...fields }];
    if (persist(next)) { setDraft(empty); setEditing(null); setMonth(fields.date.slice(0, 7)); }
  }

  const days = useMemo(() => {
    const [year, monthNumber] = month.split('-').map(Number);
    const first = new Date(Date.UTC(year, monthNumber - 1, 1));
    const mondayOffset = (first.getUTCDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, index) => iso(new Date(Date.UTC(year, monthNumber - 1, 1 - mondayOffset + index))));
  }, [month]);
  const byDate = new Map<string, CalendarEvent[]>();
  events.forEach((item) => byDate.set(item.date, [...(byDate.get(item.date) ?? []), item]));
  byDate.forEach((items) => items.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.title.localeCompare(b.title)));
  const ordered = events.slice().sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.title.localeCompare(b.title));
  const shiftMonth = (offset: number) => { const [year, monthNumber] = month.split('-').map(Number); setMonth(iso(new Date(Date.UTC(year, monthNumber - 1 + offset, 1))).slice(0, 7)); };

  return <section className="planner-section" id="calendar" aria-labelledby="calendar-heading">
    <p className="eyebrow">Calendar</p><h2 id="calendar-heading">Events</h2>
    <p>Events are stored separately on this device. They do not read, change, or synchronize with the legacy planner.</p>
    {error && <p role="alert">{error}</p>}
    {ready && <>
      <div className="calendar-controls"><button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)}>Previous</button><h3 aria-live="polite">{monthLabel(month)}</h3><button type="button" aria-label="Next month" onClick={() => shiftMonth(1)}>Next</button></div>
      <div className="calendar-grid" aria-label={`${monthLabel(month)} calendar`}><>{weekdays.map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}</>{days.map((date) => <div className={`calendar-day ${date.slice(0, 7) === month ? '' : 'calendar-day-outside'}`} key={date}><span>{Number(date.slice(8))}</span><ul>{(byDate.get(date) ?? []).slice(0, 3).map((item) => <li key={item.id}>{item.time && `${item.time} `}{item.title}</li>)}</ul></div>)}</div>
      <form onSubmit={save}><label htmlFor="event-title">Event title</label><input id="event-title" required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        <label htmlFor="event-date">Event date</label><input id="event-date" type="date" required value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
        <label htmlFor="event-time">Start time (optional)</label><input id="event-time" type="time" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} />
        <label htmlFor="event-description">Event description (optional)</label><textarea id="event-description" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
        <button type="submit">{editing ? 'Save event' : 'Add event'}</button>{editing && <button type="button" onClick={() => { setEditing(null); setDraft(empty); }}>Cancel editing</button>}</form>
      <ul className="event-list">{ordered.map((item) => <li key={item.id}><strong>{item.title}</strong> — {item.date}{item.time && ` ${item.time}`}{item.description && <p>{item.description}</p>}
        <button type="button" onClick={() => { setEditing(item.id); setDraft({ title: item.title, date: item.date, time: item.time, description: item.description }); }}>Edit {item.title}</button><button type="button" onClick={() => setDeleting(item.id)}>Delete {item.title}</button>
        {deleting === item.id && <div role="group" aria-label={`Confirm deletion of ${item.title}`}><p>Delete {item.title}?</p><button type="button" onClick={() => { if (persist(events.filter((event) => event.id !== item.id))) { setDeleting(null); if (editing === item.id) { setEditing(null); setDraft(empty); } } }}>Confirm delete</button><button type="button" onClick={() => setDeleting(null)}>Cancel deletion</button></div>}</li>)}</ul>
    </>}
  </section>;
}
