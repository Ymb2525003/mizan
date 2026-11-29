export const REVIEW_KEY = 'mizan.preview.reviews.v1';

export type ReviewQuestion = { id: string; prompt: string; legacy?: Record<string, unknown> };
export type ReviewAnswer = { questionId: string; prompt: string; note: string; rating: number | null };
export type ReviewEntry = { week: string; at: string; answers: ReviewAnswer[]; legacy?: Record<string, unknown> };
export type ReviewStore = { questions: ReviewQuestion[]; drafts: Record<string, Record<string, { note: string; rating: number | null }>>; completed: ReviewEntry[] };

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const validRating = (value: unknown) => value === null || (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10);

function validateQuestions(value: unknown): ReviewQuestion[] {
  if (!Array.isArray(value) || !value.every((question) => isRecord(question) && typeof question.id === 'string' && question.id && typeof question.prompt === 'string' && question.prompt.trim() && question.prompt.length <= 200)) throw new Error('Invalid review data');
  const ids = value.map((question) => question.id);
  if (new Set(ids).size !== ids.length) throw new Error('Invalid review data');
  return value as ReviewQuestion[];
}

function validateDrafts(value: unknown, questions: ReviewQuestion[]) {
  if (!isRecord(value)) throw new Error('Invalid review data');
  const questionIds = new Set(questions.map((question) => question.id));
  for (const [week, draft] of Object.entries(value)) {
    if (!isDate(week) || !isRecord(draft)) throw new Error('Invalid review data');
    for (const [id, answer] of Object.entries(draft)) if (!questionIds.has(id) || !isRecord(answer) || typeof answer.note !== 'string' || !validRating(answer.rating)) throw new Error('Invalid review data');
  }
  return value as ReviewStore['drafts'];
}

function validateCompleted(value: unknown): ReviewEntry[] {
  if (!Array.isArray(value)) throw new Error('Invalid review data');
  const weeks = new Set<string>();
  return value.map((entry) => {
    if (!isRecord(entry) || typeof entry.week !== 'string' || !isDate(entry.week) || weeks.has(entry.week) || typeof entry.at !== 'string' || !isDate(entry.at) || !Array.isArray(entry.answers)) throw new Error('Invalid review data');
    weeks.add(entry.week); const seen = new Set<string>();
    const answers = entry.answers.map((answer) => {
      if (!isRecord(answer) || typeof answer.questionId !== 'string' || !answer.questionId || seen.has(answer.questionId) || typeof answer.prompt !== 'string' || typeof answer.note !== 'string' || !validRating(answer.rating)) throw new Error('Invalid review data');
      seen.add(answer.questionId); return answer as ReviewAnswer;
    });
    return { week: entry.week, at: entry.at, answers };
  });
}

export function readReviews(): ReviewStore {
  const raw = localStorage.getItem(REVIEW_KEY); if (raw === null) return { questions: [], drafts: {}, completed: [] };
  const data: unknown = JSON.parse(raw); if (!isRecord(data)) throw new Error('Invalid review data');
  const questions = validateQuestions(data.questions);
  return { questions, drafts: validateDrafts(data.drafts, questions), completed: validateCompleted(data.completed) };
}

function legacyQuestions(review: Record<string, unknown>): ReviewQuestion[] {
  if (Array.isArray(review.questions)) return review.questions.map((question) => {
    if (!isRecord(question) || typeof question.id !== 'string' || !question.id || typeof question.prompt !== 'string' || !question.prompt.trim() || question.prompt.length > 200) throw new Error('A legacy review question is invalid; nothing was imported.');
    return { id: `legacy:${question.id}`, prompt: question.prompt, legacy: question };
  });
  return [['well', 'What went well this week?'], ['friction', 'What caused friction?'], ['next', 'Top priority for next week']].map(([id, prompt]) => ({ id: `legacy:${id}`, prompt, legacy: { id, prompt } }));
}

export function importLegacyReview(raw: string, existing: ReviewStore): { reviews: ReviewStore; added: number } {
  const data: unknown = JSON.parse(raw); if (!isRecord(data) || data.v !== 2 || !isRecord(data.review)) throw new Error('Expected a version 2 legacy planner export with a review.');
  const review = data.review; const incomingQuestions = legacyQuestions(review);
  if (new Set(incomingQuestions.map((question) => question.id)).size !== incomingQuestions.length) throw new Error('A legacy review has duplicate question IDs; nothing was imported.');
  const byLegacyId = new Map(incomingQuestions.map((question) => [question.id.replace('legacy:', ''), question])); const incomingDrafts: ReviewStore['drafts'] = {};
  if (review.drafts != null) { if (!isRecord(review.drafts)) throw new Error('A legacy review draft is invalid; nothing was imported.'); for (const [week, draft] of Object.entries(review.drafts)) { if (!isDate(week) || !isRecord(draft)) throw new Error('A legacy review draft is invalid; nothing was imported.'); incomingDrafts[week] = {}; for (const [id, answer] of Object.entries(draft)) { if (!byLegacyId.has(id) || !isRecord(answer) || typeof answer.note !== 'string' || !validRating(answer.rating)) throw new Error('A legacy review draft is invalid; nothing was imported.'); incomingDrafts[week][`legacy:${id}`] = { note: answer.note, rating: answer.rating as number | null }; } } }
  const legacyDone = review.done ?? []; if (!Array.isArray(legacyDone)) throw new Error('A completed legacy review is invalid; nothing was imported.');
  const incomingCompleted = legacyDone.map((entry) => { if (!isRecord(entry) || typeof entry.week !== 'string' || !isDate(entry.week) || typeof entry.at !== 'string' || !isDate(entry.at) || !Array.isArray(entry.answers)) throw new Error('A completed legacy review is invalid; nothing was imported.'); const answers = entry.answers.map((answer) => { if (!isRecord(answer) || typeof answer.id !== 'string' || !byLegacyId.has(answer.id) || typeof answer.prompt !== 'string' || typeof answer.note !== 'string' || !validRating(answer.rating)) throw new Error('A completed legacy review is invalid; nothing was imported.'); return { questionId: `legacy:${answer.id}`, prompt: answer.prompt, note: answer.note, rating: answer.rating as number | null }; }); return { week: entry.week, at: entry.at, answers, legacy: entry }; });
  const currentQuestionIds = new Set(existing.questions.map((question) => question.id)); const questions = [...existing.questions, ...incomingQuestions.filter((question) => !currentQuestionIds.has(question.id))]; const completedWeeks = new Set(existing.completed.map((entry) => entry.week)); const completed = [...existing.completed, ...incomingCompleted.filter((entry) => !completedWeeks.has(entry.week))]; const drafts = { ...existing.drafts }; let addedDrafts = 0; for (const [week, draft] of Object.entries(incomingDrafts)) if (!drafts[week]) { drafts[week] = draft; addedDrafts += 1; }
  return { reviews: { questions, drafts, completed }, added: questions.length - existing.questions.length + completed.length - existing.completed.length + addedDrafts };
}
