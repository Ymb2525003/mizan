'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Project, projectCategories, PROJECT_KEY, readProjects } from '../_lib/projects';

const emptyProject = { name: '', outcome: '', due: '', tag: 'Work' };

function dueLabel(due: string) {
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [year, month, day] = due.split('-').map(Number);
  const difference = Math.round((Date.UTC(year, month - 1, day) - todayUtc) / 86_400_000);
  return difference < 0 ? `${-difference}d late` : difference === 0 ? 'Due today' : `${difference}d left`;
}

export default function ProjectEditor() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(emptyProject);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});
  const [snapshot, setSnapshot] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setProjects(readProjects()); setSnapshot(localStorage.getItem(PROJECT_KEY)); setReady(true); }
      catch { setError('Project data could not be read. No changes will be saved.'); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function persist(next: Project[]) {
    try {
      if (localStorage.getItem(PROJECT_KEY) !== snapshot) { setError('Projects changed in another tab. Reload before saving; your changes were not saved.'); return false; }
      const serialized = JSON.stringify(next);
      localStorage.setItem(PROJECT_KEY, serialized); setSnapshot(serialized); setProjects(next); setError(''); return true;
    } catch { setError('Project changes could not be saved. Please check browser storage.'); return false; }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name || !draft.due) return;
    const fields = { ...draft, name, outcome: draft.outcome.trim() };
    const next = editing ? projects.map((project) => project.id === editing ? { ...project, ...fields } : project) : [...projects, { id: crypto.randomUUID(), ...fields, milestones: [] }];
    if (persist(next)) { setDraft(emptyProject); setEditing(null); }
  }

  function updateProject(id: string, updater: (project: Project) => Project) {
    return persist(projects.map((project) => project.id === id ? updater(project) : project));
  }

  return <section className="planner-section" id="projects" aria-labelledby="projects-heading">
    <p className="eyebrow">Work</p><h2 id="projects-heading">Projects</h2>
    <p>Projects are stored separately on this device. They do not read, change, or synchronize the legacy planner.</p>
    {error && <p role="alert">{error}</p>}
    {ready && <>
      <form onSubmit={save}>
        <label htmlFor="project-name">Project name</label><input id="project-name" required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        <label htmlFor="project-outcome">Outcome (optional)</label><textarea id="project-outcome" value={draft.outcome} onChange={(event) => setDraft({ ...draft, outcome: event.target.value })} />
        <label htmlFor="project-due">Due date</label><input id="project-due" required type="date" value={draft.due} onChange={(event) => setDraft({ ...draft, due: event.target.value })} />
        <label htmlFor="project-category">Tag</label><select id="project-category" value={draft.tag} onChange={(event) => setDraft({ ...draft, tag: event.target.value })}>{!projectCategories.some((category) => category === draft.tag) && <option>{draft.tag}</option>}{projectCategories.map((category) => <option key={category}>{category}</option>)}</select>
        <button type="submit">{editing ? 'Save project' : 'Add project'}</button>
        {editing && <button type="button" onClick={() => { setEditing(null); setDraft(emptyProject); }}>Cancel editing</button>}
      </form>
      {projects.length === 0 ? <p>No projects yet.</p> : <ul className="project-list">{projects.slice().sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name)).map((project) => {
        const complete = project.milestones.filter((milestone) => milestone.done).length;
        return <li key={project.id}><article>
          <div className="section-heading"><div><h3>{project.name}</h3>{project.outcome && <p>{project.outcome}</p>}</div><p><strong>{dueLabel(project.due)}</strong><br />{project.due} · {project.tag}</p></div>
          <p>{complete}/{project.milestones.length} milestones complete</p>
          <button type="button" onClick={() => { setEditing(project.id); setDraft({ name: project.name, outcome: project.outcome, due: project.due, tag: project.tag }); }}>Edit {project.name}</button>
          <button type="button" onClick={() => setDeleting(project.id)}>Delete {project.name}</button>
          {deleting === project.id && <div role="group" aria-label={`Confirm deletion of ${project.name}`}><p>Delete {project.name} and its milestones?</p><button type="button" onClick={() => { if (persist(projects.filter((item) => item.id !== project.id))) { setDeleting(null); if (editing === project.id) { setEditing(null); setDraft(emptyProject); } } }}>Confirm delete</button><button type="button" onClick={() => setDeleting(null)}>Cancel deletion</button></div>}
          <ul>{project.milestones.map((milestone) => <li key={milestone.id}><span>{milestone.title} {milestone.done && '(completed)'}</span><button type="button" aria-pressed={milestone.done} onClick={() => updateProject(project.id, (item) => ({ ...item, milestones: item.milestones.map((value) => value.id === milestone.id ? { ...value, done: !value.done } : value) }))}>Mark {milestone.title} {milestone.done ? 'incomplete' : 'complete'}</button><button type="button" onClick={() => updateProject(project.id, (item) => ({ ...item, milestones: item.milestones.filter((value) => value.id !== milestone.id) }))}>Delete milestone {milestone.title}</button></li>)}</ul>
          <form onSubmit={(event) => { event.preventDefault(); const title = (milestoneDrafts[project.id] ?? '').trim(); if (title && updateProject(project.id, (item) => ({ ...item, milestones: [...item.milestones, { id: crypto.randomUUID(), title, done: false }] }))) setMilestoneDrafts({ ...milestoneDrafts, [project.id]: '' }); }}><label htmlFor={`milestone-${project.id}`}>New milestone for {project.name}</label><input id={`milestone-${project.id}`} required value={milestoneDrafts[project.id] ?? ''} onChange={(event) => setMilestoneDrafts({ ...milestoneDrafts, [project.id]: event.target.value })} /><button type="submit">Add milestone</button></form>
        </article></li>;
      })}</ul>}
    </>}
  </section>;
}
