'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import {
  isProjectDeadline,
  type Project,
  projectCategories,
  PROJECT_KEY,
  readProjects,
} from '../_lib/projects';
import { Check, FolderKanban, Plus } from 'lucide-react';

const emptyProject = { name: '', outcome: '', due: '', tag: 'Work' };

function dueLabel(due: string, today: string) {
  if (!due) return 'No deadline';
  const difference = (Date.parse(due) - Date.parse(today)) / 86_400_000;
  return difference < 0
    ? `${-difference}d late`
    : difference === 0
      ? 'Due today'
      : `${difference}d left`;
}

type Props = {
  today: string;
  taskCount?: number;
  overdueCount: number;
  taskError: string;
  taskRows: ReactNode[];
};

export default function ProjectEditor({
  today,
  taskCount,
  overdueCount,
  taskError,
  taskRows,
}: Props) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(emptyProject);
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const { error: projectError, check: checkProject, clear: clearProject } = useFieldError();
  const { error: milestoneError, check: checkMilestone, clear: clearMilestone } = useFieldError();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setProjects(readProjects());
        setSnapshot(localStorage.getItem(PROJECT_KEY));
        setReady(true);
      } catch {
        setError('Project data could not be read. No changes will be saved.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function persist(next: Project[]) {
    try {
      if (localStorage.getItem(PROJECT_KEY) !== snapshot) {
        setError(
          'Projects changed in another tab. Reload before saving; your changes were not saved.'
        );
        return false;
      }
      const serialized = JSON.stringify(next);
      localStorage.setItem(PROJECT_KEY, serialized);
      setSnapshot(serialized);
      setProjects(next);
      setError('');
      return true;
    } catch {
      setError('Project changes could not be saved. Please check browser storage.');
      return false;
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkProject(event.currentTarget)) return;
    const name = draft.name.trim();
    if (!name || !isProjectDeadline(draft.due)) {
      setError('Enter a project name and a valid deadline if needed.');
      return;
    }
    const fields = { ...draft, name, outcome: draft.outcome.trim() };
    const next =
      editing && editing !== 'new'
        ? projects.map(project => (project.id === editing.id ? { ...project, ...fields } : project))
        : [...projects, { id: crypto.randomUUID(), ...fields, milestones: [] }];
    if (persist(next)) {
      setDraft(emptyProject);
      setEditing(null);
    }
  }

  function updateProject(id: string, updater: (project: Project) => Project) {
    return persist(projects.map(project => (project.id === id ? updater(project) : project)));
  }

  function openEditor(project: Project | 'new') {
    setError('');
    setEditing(project);
    setDraft(
      project === 'new'
        ? emptyProject
        : { name: project.name, outcome: project.outcome, due: project.due, tag: project.tag }
    );
  }

  function addMilestone(event: FormEvent<HTMLFormElement>, project: Project) {
    event.preventDefault();
    if (!checkMilestone(event.currentTarget)) return;
    const title = (milestoneDrafts[project.id] ?? '').trim();
    if (!title) return;
    const milestone = { id: crypto.randomUUID(), title, done: false };
    if (
      updateProject(project.id, item => ({ ...item, milestones: [...item.milestones, milestone] }))
    ) {
      setMilestoneDrafts(previous => ({ ...previous, [project.id]: '' }));
    }
  }

  const projectToDelete = projects.find(project => project.id === deleting);
  const closeDialog = () => {
    setEditing(null);
    setDeleting(null);
    setError('');
    clearProject();
  };
  return (
    <section
      className="plan-page life-page projects-page"
      id="projects"
      aria-labelledby="projects-heading"
    >
      <header className="plan-header">
        <div>
          <p>Work &amp; Projects</p>
          <h1 id="projects-heading">Deep work, shipped</h1>
        </div>
        <button
          className="plan-button primary"
          type="button"
          disabled={!ready}
          onClick={() => openEditor('new')}
        >
          <Plus size={14} aria-hidden="true" /> New project
        </button>
      </header>
      {error && !editing && !projectToDelete && <p role="alert">{error}</p>}
      <div className="life-stats">
        <section className="life-card life-stat">
          <div>
            <span>Active projects</span>
            <span aria-hidden="true">
              <FolderKanban size={16} aria-hidden="true" />
            </span>
          </div>
          <strong>{ready ? projects.length : '—'}</strong>
          <p>in progress</p>
        </section>
        <section className="life-card life-stat">
          <div>
            <span>Open work tasks</span>
            <span aria-hidden="true">
              <Check size={16} aria-hidden="true" />
            </span>
          </div>
          <strong>{taskCount ?? '—'}</strong>
          <p>{taskError ? 'Tasks unavailable' : `${overdueCount} overdue`}</p>
        </section>
      </div>
      <div className="life-columns">
        <div className="life-stack">
          {ready && projects.length === 0 && (
            <div className="life-card life-empty empty-action">
              <p>
                No projects yet. Give each piece of deep work an outcome, a deadline and milestones.
              </p>
              <button
                className="plan-button compact"
                type="button"
                onClick={() => openEditor('new')}
              >
                Add first project
              </button>
            </div>
          )}
          {projects.map(project => {
            const complete = project.milestones.filter(milestone => milestone.done).length;
            const total = project.milestones.length;
            return (
              <article className="life-card" key={project.id}>
                <header className="life-card-heading">
                  <div>
                    <h2>{project.name}</h2>
                    {project.outcome && <p>{project.outcome}</p>}
                  </div>
                  <span
                    className={
                      'life-badge' + (project.due && project.due < today ? ' overdue' : '')
                    }
                  >
                    {dueLabel(project.due, today)}
                  </span>
                  <button
                    className="plan-button compact"
                    type="button"
                    aria-label={`Edit ${project.name}`}
                    onClick={() => openEditor(project)}
                  >
                    Edit
                  </button>
                </header>
                <div className="life-progress-line">
                  <progress
                    aria-label={`Milestones for ${project.name}`}
                    value={complete}
                    max={total || 1}
                  />
                  <span aria-label={`${complete} of ${total} milestones complete`}>
                    {complete}/{total}
                  </span>
                </div>
                <ul className="life-milestones">
                  {project.milestones.map(milestone => (
                    <li key={milestone.id}>
                      <button
                        className={'plan-check' + (milestone.done ? ' checked' : '')}
                        type="button"
                        aria-label={`Mark ${milestone.title} ${milestone.done ? 'incomplete' : 'complete'}`}
                        aria-pressed={milestone.done}
                        onClick={() =>
                          updateProject(project.id, item => ({
                            ...item,
                            milestones: item.milestones.map(value =>
                              value.id === milestone.id ? { ...value, done: !value.done } : value
                            ),
                          }))
                        }
                      >
                        {milestone.done ? <Check size={12} aria-hidden="true" /> : null}
                      </button>
                      <span className={milestone.done ? 'done' : undefined}>{milestone.title}</span>
                      <button
                        className="plan-icon-button"
                        type="button"
                        aria-label={`Delete milestone ${milestone.title}`}
                        onClick={() =>
                          updateProject(project.id, item => ({
                            ...item,
                            milestones: item.milestones.filter(value => value.id !== milestone.id),
                          }))
                        }
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
                <form
                  className="life-inline-form"
                  noValidate
                  onInput={clearMilestone}
                  onSubmit={event => addMilestone(event, project)}
                >
                  <input
                    name={'milestone-' + project.id}
                    maxLength={200}
                    required
                    pattern={String.raw`.*\S.*`}
                    data-error="Enter a milestone name"
                    placeholder="Add milestone"
                    aria-label={`New milestone for ${project.name}`}
                    value={milestoneDrafts[project.id] ?? ''}
                    onChange={event =>
                      setMilestoneDrafts({ ...milestoneDrafts, [project.id]: event.target.value })
                    }
                    {...fieldProps(milestoneError, 'milestone-' + project.id)}
                  />
                  <button className="plan-button" type="submit" aria-label="Add milestone">
                    <Plus size={14} aria-hidden="true" /> Add
                  </button>
                  <FieldMessage error={milestoneError} name={'milestone-' + project.id} />
                </form>
              </article>
            );
          })}
        </div>
        <section className="life-card work-task-card" aria-labelledby="work-tasks-heading">
          <h2 id="work-tasks-heading">Open work tasks</h2>
          {taskError ? (
            <p role="alert">{taskError}</p>
          ) : taskRows.length ? (
            taskRows
          ) : (
            <div className="empty empty-action">
              <p>Open tasks in the Work category show here.</p>
              <a className="plan-button compact" href="/dashboard?view=tasks">
                Add a work task
              </a>
            </div>
          )}
        </section>
      </div>
      {editing && (
        <PlannerDialog
          title={editing === 'new' ? 'New project' : 'Edit project'}
          close={closeDialog}
        >
          <form noValidate onInput={clearProject} onSubmit={save}>
            <div className="plan-form">
              {error && <p role="alert">{error}</p>}
              <label>
                Project name
                <input
                  name="name"
                  maxLength={200}
                  required
                  pattern={String.raw`.*\S.*`}
                  data-error="Enter a project name"
                  data-initial-focus
                  value={draft.name}
                  onChange={event => setDraft({ ...draft, name: event.target.value })}
                  {...fieldProps(projectError, 'name')}
                />
                <FieldMessage error={projectError} name="name" />
              </label>
              <label>
                Outcome (optional)
                <textarea
                  rows={3}
                  value={draft.outcome}
                  onChange={event => setDraft({ ...draft, outcome: event.target.value })}
                />
              </label>
              <div className="plan-form-pair">
                <label>
                  Due date
                  <input
                    type="date"
                    value={draft.due}
                    onChange={event => setDraft({ ...draft, due: event.target.value })}
                  />
                </label>
                <label>
                  Tag
                  <select
                    value={draft.tag}
                    onChange={event => setDraft({ ...draft, tag: event.target.value })}
                  >
                    {projectCategories.map(category => (
                      <option key={category}>{category}</option>
                    ))}
                    {!projectCategories.some(category => category === draft.tag) && (
                      <option>{draft.tag}</option>
                    )}
                  </select>
                </label>
              </div>
            </div>
            <footer>
              {editing !== 'new' && (
                <button
                  className="plan-button danger life-dialog-delete"
                  type="button"
                  onClick={() => {
                    setDeleting(editing.id);
                    setEditing(null);
                  }}
                >
                  Delete project
                </button>
              )}
              <button className="plan-button" type="button" onClick={closeDialog}>
                Cancel
              </button>
              <button className="plan-button primary" type="submit">
                {editing === 'new' ? 'Add project' : 'Save project'}
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {projectToDelete && (
        <PlannerDialog title="Delete project" close={closeDialog}>
          <p className="plan-dialog-message">Delete {projectToDelete.name} and its milestones?</p>
          {error && (
            <p className="plan-dialog-message" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button
              type="button"
              className="plan-button"
              onClick={() => {
                setDeleting(null);
                openEditor(projectToDelete);
              }}
            >
              Cancel deletion
            </button>
            <button
              type="button"
              className="plan-button danger"
              onClick={() => {
                if (persist(projects.filter(item => item.id !== deleting))) closeDialog();
              }}
            >
              Confirm delete
            </button>
          </footer>
        </PlannerDialog>
      )}
    </section>
  );
}
