export const PROJECT_KEY = 'mizan.preview.projects.v1';
export const projectCategories = [
  'Uncategorized',
  'Work',
  'Health',
  'Soul',
  'Money',
  'Screen',
  'Personal',
] as const;

export type Milestone = { id: string; title: string; done: boolean };
export type Project = {
  id: string;
  name: string;
  outcome: string;
  due: string;
  tag: string;
  milestones: Milestone[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export function isProjectDeadline(value: string) {
  if (!value) return true;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function isMilestone(value: unknown): value is Milestone {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&
    typeof value.done === 'boolean'
  );
}

function isProject(value: unknown): value is Project {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !value.id ||
    typeof value.name !== 'string' ||
    !value.name.trim() ||
    typeof value.outcome !== 'string' ||
    typeof value.due !== 'string' ||
    !isProjectDeadline(value.due) ||
    typeof value.tag !== 'string' ||
    !Array.isArray(value.milestones) ||
    !value.milestones.every(isMilestone)
  )
    return false;
  const milestoneIds = value.milestones.map(milestone => milestone.id);
  return new Set(milestoneIds).size === milestoneIds.length;
}

export function readProjects(): Project[] {
  const raw = localStorage.getItem(PROJECT_KEY);
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || !value.every(isProject)) throw new Error('Invalid project data');
  const ids = value.map(project => project.id);
  if (new Set(ids).size !== ids.length) throw new Error('Invalid project data');
  return value;
}
