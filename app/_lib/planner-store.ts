import 'server-only';
import { MongoServerError } from 'mongodb';
import { getDb } from './db';
import { PLANNER_KEYS, type PlannerKey, type PlannerSnapshot, type StoredSection } from './planner-keys';

/**
 * Planner data in MongoDB (milestone 006): one document per account and section,
 * `{ userId, key, value, version, updatedAt }`. Every read and write is filtered by the
 * signed-in user's id, so one account can never see or change another account's data.
 */
type SectionDoc = { userId: string; key: PlannerKey; value: string | null; version: number; updatedAt: Date };

let indexReady: Promise<unknown> | undefined;
function sections() {
  const collection = getDb().collection<SectionDoc>('planner_sections');
  indexReady ??= collection.createIndex({ userId: 1, key: 1 }, { unique: true }).catch(error => { indexReady = undefined; throw error; });
  return indexReady.then(() => collection);
}

export async function loadPlanner(userId: string): Promise<PlannerSnapshot> {
  const docs = await (await sections()).find({ userId, key: { $in: [...PLANNER_KEYS] } }, { projection: { _id: 0, key: 1, value: 1, version: 1 } }).toArray();
  return Object.fromEntries(docs.map(doc => [doc.key, { value: doc.value, version: doc.version }]));
}

export type SaveResult = { ok: true; version: number } | { ok: false; current: StoredSection };

/**
 * Saves one section only if nobody saved it since `baseVersion` (the version this device last
 * saw). Otherwise nothing changes and the current copy is returned, so a newer change made on
 * another device is never overwritten. A null value clears the section.
 */
export async function saveSection(userId: string, key: PlannerKey, value: string | null, baseVersion: number): Promise<SaveResult> {
  const collection = await sections();
  const updatedAt = new Date();
  if (baseVersion === 0) {
    try {
      await collection.insertOne({ userId, key, value, version: 1, updatedAt });
      return { ok: true, version: 1 };
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
    }
  } else {
    const saved = await collection.findOneAndUpdate({ userId, key, version: baseVersion }, { $set: { value, updatedAt }, $inc: { version: 1 } }, { returnDocument: 'after', projection: { version: 1 } });
    if (saved) return { ok: true, version: saved.version };
  }
  const current = await collection.findOne({ userId, key }, { projection: { value: 1, version: 1 } });
  return { ok: false, current: current ? { value: current.value, version: current.version } : { value: null, version: 0 } };
}
