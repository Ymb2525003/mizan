import 'server-only';
import { MongoServerError, type Db } from 'mongodb';
import { getDb } from './db';
import {
  MAX_ACCOUNT_LENGTH,
  PLANNER_KEYS,
  type PlannerKey,
  type PlannerSnapshot,
  type StoredSection,
} from './planner-keys';

/**
 * Planner data in MongoDB (milestone 006): one document per account and section,
 * `{ userId, key, value, version, size, updatedAt }`. Every read and write is filtered by the
 * signed-in user's id, so one account can never see or change another account's data.
 */
type SectionDoc = {
  userId: string;
  key: PlannerKey;
  value: string | null;
  version: number;
  /** Length of `value`, stored on save so the account total is quick to add up. */
  size?: number;
  updatedAt: Date;
};

/**
 * Characters the account holds now: in all its sections, and in `key` alone. Sections saved before
 * `size` was stored are measured in the same query.
 */
async function storedLength(userId: string, key: PlannerKey) {
  const collection = await sections();
  const [totals] = await collection
    .aggregate<{ all: number; section: number }>([
      { $match: { userId } },
      {
        $project: {
          key: 1,
          size: { $ifNull: ['$size', { $strLenCP: { $ifNull: ['$value', ''] } }] },
        },
      },
      {
        $group: {
          _id: null,
          all: { $sum: '$size' },
          section: { $sum: { $cond: [{ $eq: ['$key', key] }, '$size', 0] } },
        },
      },
    ])
    .toArray();
  return totals ?? { all: 0, section: 0 };
}

// The index is made once per database client; a replaced client (BUG-037) makes it again.
let index: { db: Db; ready: Promise<unknown> } | undefined;
function sections() {
  const db = getDb();
  const collection = db.collection<SectionDoc>('planner_sections');
  if (index?.db !== db) {
    const entry: { db: Db; ready: Promise<unknown> } = {
      db,
      ready: collection.createIndex({ userId: 1, key: 1 }, { unique: true }),
    };
    entry.ready.catch(() => {
      if (index === entry) index = undefined;
    });
    index = entry;
  }
  return index.ready.then(() => collection);
}

export async function loadPlanner(userId: string): Promise<PlannerSnapshot> {
  const docs = await (
    await sections()
  )
    .find(
      { userId, key: { $in: [...PLANNER_KEYS] } },
      { projection: { _id: 0, key: 1, value: 1, version: 1 } }
    )
    .toArray();
  return Object.fromEntries(docs.map(doc => [doc.key, { value: doc.value, version: doc.version }]));
}

export type SaveResult =
  { ok: true; version: number } | { ok: false; current: StoredSection } | { ok: false; full: true };

/**
 * Saves one section only if nobody saved it since `baseVersion` (the version this device last
 * saw). Otherwise nothing changes and the current copy is returned, so a newer change made on
 * another device is never overwritten. A null value clears the section.
 * A change that makes a section bigger is refused (`full`) when the account would then hold more
 * than MAX_ACCOUNT_LENGTH characters; a change that keeps it the same size or smaller is always saved.
 * Two saves at the same moment can each pass the check, so the total can go over by one section.
 */
export async function saveSection(
  userId: string,
  key: PlannerKey,
  value: string | null,
  baseVersion: number
): Promise<SaveResult> {
  const collection = await sections();
  const updatedAt = new Date();
  const size = value?.length ?? 0;
  const stored = await storedLength(userId, key);
  if (size > stored.section && stored.all - stored.section + size > MAX_ACCOUNT_LENGTH)
    return { ok: false, full: true };
  if (baseVersion === 0) {
    try {
      await collection.insertOne({ userId, key, value, version: 1, size, updatedAt });
      return { ok: true, version: 1 };
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
    }
  } else {
    const saved = await collection.findOneAndUpdate(
      { userId, key, version: baseVersion },
      { $set: { value, size, updatedAt }, $inc: { version: 1 } },
      { returnDocument: 'after', projection: { version: 1 } }
    );
    if (saved) return { ok: true, version: saved.version };
  }
  const current = await collection.findOne(
    { userId, key },
    { projection: { value: 1, version: 1 } }
  );
  return {
    ok: false,
    current: current
      ? { value: current.value, version: current.version }
      : { value: null, version: 0 },
  };
}

/** Removes every planner section of an account (used when the account is deleted). */
export async function deletePlanner(userId: string) {
  await (await sections()).deleteMany({ userId });
}
