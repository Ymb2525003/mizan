import { isCalendarDate } from './finance';
import { monday } from './plan';

export const REVIEW_KEY = 'mizan.preview.reviews.v1';

export type ReviewQuestion = {
  id: string;
  prompt: string;
  archived?: boolean;
  legacy?: Record<string, unknown>;
};
type Response = { note: string; rating: number | null; prompt?: string };
export type ReviewAnswer = Response & { questionId: string; prompt: string };
export type ReviewEntry = {
  week: string;
  at: string;
  answers: ReviewAnswer[];
  score?: number;
  legacy?: Record<string, unknown>;
};
export type ReviewStore = {
  questions: ReviewQuestion[];
  drafts: Record<string, Record<string, Response>>;
  completed: ReviewEntry[];
};

const defaults = [
  { id: 'well', prompt: 'What went well this week?' },
  { id: 'friction', prompt: 'What caused friction?' },
  { id: 'next', prompt: 'Top priority for next week' },
];

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const promptText = (value: unknown): value is string => text(value) && value.length <= 200;
const validRating = (value: unknown) =>
  value === null ||
  (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10);
const validResponse = (value: unknown): value is Response =>
  record(value) &&
  typeof value.note === 'string' &&
  validRating(value.rating) &&
  (value.prompt === undefined || typeof value.prompt === 'string');

function unique<T>(items: T[], key: (item: T) => string) {
  return new Set(items.map(key)).size === items.length;
}

export function readReviews(raw = localStorage.getItem(REVIEW_KEY)): ReviewStore {
  if (raw === null)
    return {
      questions: defaults.map(question => ({ ...question, id: 'legacy:' + question.id })),
      drafts: {},
      completed: [],
    };

  const data: unknown = JSON.parse(raw);
  if (
    !record(data) ||
    !Array.isArray(data.questions) ||
    !record(data.drafts) ||
    !Array.isArray(data.completed)
  )
    throw new Error('Invalid review data');
  const validQuestions = data.questions.every(
    question =>
      record(question) &&
      text(question.id) &&
      promptText(question.prompt) &&
      (question.archived === undefined || typeof question.archived === 'boolean')
  );
  if (!validQuestions || !unique(data.questions, question => question.id))
    throw new Error('Invalid review questions');
  const questionIds = new Set(data.questions.map(question => question.id));
  for (const [week, draft] of Object.entries(data.drafts)) {
    if (
      !isCalendarDate(week) ||
      !record(draft) ||
      !Object.entries(draft).every(([id, answer]) => questionIds.has(id) && validResponse(answer))
    ) {
      throw new Error('Invalid review responses');
    }
  }
  for (const entry of data.completed) {
    if (
      !record(entry) ||
      !isCalendarDate(entry.week) ||
      !isCalendarDate(entry.at) ||
      !Array.isArray(entry.answers) ||
      !entry.answers.every(
        answer =>
          record(answer) &&
          text(answer.questionId) &&
          typeof answer.prompt === 'string' &&
          validResponse(answer)
      ) ||
      !unique(entry.answers, answer => answer.questionId) ||
      (entry.score !== undefined &&
        (typeof entry.score !== 'number' ||
          !Number.isFinite(entry.score) ||
          entry.score < 0 ||
          entry.score > 100))
    ) {
      throw new Error('Invalid saved review');
    }
  }
  if (!unique(data.completed, entry => entry.week)) throw new Error('Duplicate saved review');
  return data as ReviewStore;
}

export function answersForWeek(
  reviews: ReviewStore,
  week: string,
  current: boolean
): ReviewAnswer[] {
  const saved = new Map(
    reviews.completed
      .find(entry => entry.week === week)
      ?.answers.map(answer => [answer.questionId, answer])
  );
  const drafts = new Map(Object.entries(reviews.drafts[week] ?? {}));
  const questions = new Map(reviews.questions.map(question => [question.id, question]));
  const ids = current
    ? reviews.questions.filter(question => !question.archived).map(question => question.id)
    : [...new Set([...saved.keys(), ...drafts.keys()])];
  return ids.map(questionId => {
    const snapshot = saved.get(questionId);
    const draft = drafts.get(questionId);
    const prompt = questions.get(questionId)?.prompt;
    return {
      questionId,
      prompt:
        (current ? prompt : (draft?.prompt ?? snapshot?.prompt ?? prompt)) ?? 'Removed question',
      note: (draft ?? snapshot)?.note ?? '',
      rating: (draft ?? snapshot)?.rating ?? null,
    };
  });
}

export function reflectionRating(answers: ReviewAnswer[]) {
  const rated = answers.flatMap(answer => (answer.rating === null ? [] : [answer.rating]));
  return rated.length
    ? Number((rated.reduce((sum, value) => sum + value, 0) / rated.length).toFixed(2)) + '/10'
    : 'Unrated';
}

export function importLegacyReview(
  raw: string,
  existing: ReviewStore
): { reviews: ReviewStore; added: number } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Enter a valid JSON export.');
  }
  if (!record(data) || data.v !== 2 || !record(data.review))
    throw new Error('Expected a version 2 legacy planner export with a review.');
  const review = data.review;
  const original = review.questions ?? defaults;
  if (!Array.isArray(original))
    throw new Error('The legacy question list is invalid. Nothing was imported.');
  const questions = new Map(existing.questions.map(question => [question.id, question]));
  const seen = new Set<string>();
  const active = new Map<string, string>();
  let added = 0;
  for (const question of original) {
    if (
      !record(question) ||
      !text(question.id) ||
      !promptText(question.prompt) ||
      seen.has(question.id)
    ) {
      throw new Error('A legacy question is invalid or duplicated. Nothing was imported.');
    }
    seen.add(question.id);
    const id = 'legacy:' + question.id;
    active.set(id, question.prompt);
    if (!questions.has(id)) {
      questions.set(id, { id, prompt: question.prompt, legacy: question });
      added++;
    }
  }

  const legacyDone = review.done ?? [];
  if (!Array.isArray(legacyDone))
    throw new Error('The legacy review history is invalid. Nothing was imported.');
  const completed = new Map(existing.completed.map(entry => [entry.week, entry]));
  const incomingWeeks = new Set<string>();
  const historicalPrompts = new Map<string, string>();
  for (const entry of legacyDone) {
    if (
      !record(entry) ||
      !isCalendarDate(entry.week) ||
      !isCalendarDate(entry.at) ||
      incomingWeeks.has(entry.week)
    ) {
      throw new Error('A saved legacy review is invalid or duplicated. Nothing was imported.');
    }
    incomingWeeks.add(entry.week);
    const oldAnswers =
      entry.answers ??
      defaults.map(question => ({ ...question, note: entry[question.id] ?? '', rating: null }));
    if (!Array.isArray(oldAnswers))
      throw new Error('Legacy answers are invalid. Nothing was imported.');
    const answers = oldAnswers.map((answer: unknown): ReviewAnswer => {
      if (
        !record(answer) ||
        !text(answer.id) ||
        typeof answer.prompt !== 'string' ||
        typeof answer.note !== 'string' ||
        !validRating(answer.rating)
      ) {
        throw new Error('A saved legacy answer is invalid. Nothing was imported.');
      }
      const questionId = 'legacy:' + answer.id;
      historicalPrompts.set(questionId, answer.prompt);
      return {
        questionId,
        prompt: answer.prompt,
        note: answer.note,
        rating: answer.rating as number | null,
      };
    });
    if (!unique(answers, answer => answer.questionId))
      throw new Error('A legacy answer is duplicated. Nothing was imported.');
    const previous = completed.get(entry.week);
    if (!previous) {
      const score = typeof entry.score === 'number' ? entry.score : undefined;
      completed.set(entry.week, { week: entry.week, at: entry.at, answers, score, legacy: entry });
      added++;
    } else {
      const known = new Set([
        ...previous.answers.map(answer => answer.questionId),
        ...Object.keys(existing.drafts[entry.week] ?? {}),
      ]);
      const additional = answers.filter(answer => !known.has(answer.questionId));
      if (additional.length) {
        completed.set(entry.week, { ...previous, answers: [...previous.answers, ...additional] });
        added++;
      }
    }
  }

  let incomingDrafts = review.drafts;
  if (
    incomingDrafts === undefined &&
    defaults.some(question => review[question.id] !== undefined)
  ) {
    if (!isCalendarDate(reviewWeekForFlatExport(data)))
      throw new Error(
        'The legacy notes have no dated review. Export them again from the original planner.'
      );
    incomingDrafts = {
      [reviewWeekForFlatExport(data)]: Object.fromEntries(
        defaults.map(question => [question.id, { note: review[question.id] ?? '', rating: null }])
      ),
    };
  }
  if (incomingDrafts !== undefined && !record(incomingDrafts))
    throw new Error('Legacy drafts are invalid. Nothing was imported.');
  const drafts = { ...existing.drafts };
  for (const [week, draft] of Object.entries(incomingDrafts ?? {})) {
    if (!isCalendarDate(week) || !record(draft))
      throw new Error('A legacy draft is invalid. Nothing was imported.');
    const merged = new Map(Object.entries(drafts[week] ?? {}));
    const savedIds = new Set(
      existing.completed
        .find(entry => entry.week === week)
        ?.answers.map(answer => answer.questionId)
    );
    let changed = false;
    for (const [id, answer] of Object.entries(draft)) {
      if (!text(id) || !validResponse(answer))
        throw new Error('A legacy draft answer is invalid. Nothing was imported.');
      const key = 'legacy:' + id;
      const prompt = active.get(key) ?? historicalPrompts.get(key) ?? 'Removed question';
      if (!questions.has(key))
        questions.set(key, {
          id: key,
          prompt: promptText(prompt) ? prompt : 'Removed question',
          archived: true,
        });
      if (merged.has(key) || savedIds.has(key)) continue;
      merged.set(key, { note: answer.note, rating: answer.rating, prompt });
      changed = true;
    }
    if (changed) {
      drafts[week] = Object.fromEntries(merged);
      added++;
    }
  }
  const reviews = {
    questions: [...questions.values()],
    drafts,
    completed: [...completed.values()],
  };
  return { reviews: readReviews(JSON.stringify(reviews)), added };
}

function reviewWeekForFlatExport(data: Record<string, unknown>) {
  const date = data.spiritDay ?? data.day;
  return isCalendarDate(date) ? monday(date) : '';
}

export function writeReviews(reviews: ReviewStore, expected: string | null) {
  try {
    if (localStorage.getItem(REVIEW_KEY) !== expected) throw new Error('stale');
    const next = JSON.stringify(reviews);
    localStorage.setItem(REVIEW_KEY, next);
    return next;
  } catch (error) {
    if (error instanceof Error && error.message === 'stale')
      throw new Error('Reviews changed in another tab. Reopen this page before saving.');
    throw new Error('Review changes could not be saved. Check browser storage and try again.');
  }
}
