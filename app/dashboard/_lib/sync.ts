import {
  PLANNER_KEYS,
  type PlannerKey,
  type PlannerSnapshot,
  type StoredSection,
} from '../../_lib/planner-keys';
import { THEME_KEY } from './settings';
import { mergeWelcome, WELCOME_KEY } from './welcome';

/**
 * Account sync (milestone 006). The planner keeps working on its browser copy (localStorage);
 * this module makes that copy belong to the signed-in account:
 * - on open, the account's saved data from MongoDB replaces the browser copy;
 * - changes made in the browser are sent to the account a moment later;
 * - the first time an account opens in a browser that already has planner data from before
 *   accounts existed, that data is imported into the account so nothing is lost.
 * The sync record remembers, per section, a fingerprint of the last copy the account confirmed
 * and its version, so an unsent change (closed tab, offline) is still sent on the next visit.
 */
export const SYNC_STATE_KEY = 'mizan.sync.v1';
/** Browser copies that lost to a newer account copy, kept so they can still be recovered. */
export const SYNC_BACKUP_KEY = 'mizan.sync.backup.v1';

/**
 * `sending` lists the saves sent on top of version `base` whose answer has not come back yet
 * (BUG-038). A reload or a dropped connection can lose the answer although the server stored
 * the save; the account copy is then recognised as this browser's own save, not another device's.
 */
type Entry = { hash: string; version: number; sending?: { base: number; hashes: string[] } };

/** Treats the account copy as confirmed when it is this browser's own text: the confirmed one, or a save whose answer was lost. */
function adoptOwnSave(entry: Entry | undefined, remote: StoredSection): Entry | undefined {
  if (!entry) return entry;
  const remoteHash = fingerprint(remote.value);
  const sent = entry.sending;
  if (
    sent &&
    sent.base === entry.version &&
    remote.version === sent.base + 1 &&
    sent.hashes.includes(remoteHash)
  )
    return { hash: remoteHash, version: remote.version };
  return entry;
}
type SyncState = { userId: string; sections: Partial<Record<PlannerKey, Entry>> };

/** Short fingerprint of a section's text (cyrb53). Only compared with itself, never sent. */
export function fingerprint(value: string | null) {
  if (value === null) return 'none';
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i++) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36) + ':' + value.length;
}

function readState(): SyncState | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SYNC_STATE_KEY) ?? 'null');
    return parsed &&
      typeof parsed.userId === 'string' &&
      parsed.sections &&
      typeof parsed.sections === 'object'
      ? parsed
      : null;
  } catch {
    return null;
  }
}
const writeState = (state: SyncState) =>
  localStorage.setItem(SYNC_STATE_KEY, JSON.stringify(state));

function writeLocal(key: PlannerKey, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
}

function keepBackup(copies: Partial<Record<PlannerKey, string>>, reason: string) {
  const entries = Object.entries(copies).filter(([key]) => key !== THEME_KEY);
  if (!entries.length) return;
  let previous: unknown[] = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(SYNC_BACKUP_KEY) ?? '[]');
    if (Array.isArray(parsed)) previous = parsed;
  } catch {
    /* replace a damaged backup list */
  }
  // The newest five are kept; older ones would crowd out the planner's own storage.
  const next = [
    { savedAt: new Date().toISOString(), reason, stores: Object.fromEntries(entries) },
    ...previous,
  ].slice(0, 5);
  try {
    localStorage.setItem(SYNC_BACKUP_KEY, JSON.stringify(next));
  } catch {
    /* storage full: the account copy still stands */
  }
}

export type OpenResult = { imported: PlannerKey[]; kept: PlannerKey[]; pending: PlannerKey[] };

/**
 * Makes the browser copy match the account before any planner area reads it.
 * `server` is what MongoDB holds for this account right now.
 */
export function openAccount(userId: string, server: PlannerSnapshot): OpenResult {
  const previous = readState();
  const firstVisit = previous === null; // browser data from before accounts (or a fresh browser)
  const sameAccount = previous?.userId === userId;
  const state: SyncState = { userId, sections: {} };
  const result: OpenResult = { imported: [], kept: [], pending: [] };
  const lost: Partial<Record<PlannerKey, string>> = {};

  // Another account used this browser last: its copy is not ours, so it is removed first.
  if (previous && !sameAccount)
    for (const key of PLANNER_KEYS) if (key !== THEME_KEY) localStorage.removeItem(key);

  for (const key of PLANNER_KEYS) {
    const remote: StoredSection = server[key] ?? { value: null, version: 0 };
    const local = localStorage.getItem(key);
    const confirmed = sameAccount ? adoptOwnSave(previous.sections[key], remote) : undefined;

    if (local === remote.value) {
      state.sections[key] = { hash: fingerprint(local), version: remote.version };
      continue;
    }
    if (key === WELCOME_KEY) {
      // The welcome record never conflicts: both copies merge, and what the account lacks is sent.
      const merged = mergeWelcome(local, remote.value);
      writeLocal(key, merged);
      state.sections[key] = { hash: fingerprint(remote.value), version: remote.version };
      if (merged !== remote.value) result.pending.push(key);
      continue;
    }
    if (!sameAccount && local !== null && remote.value === null) {
      // One-time import: this browser has data the account does not have yet.
      state.sections[key] = { hash: fingerprint(null), version: remote.version };
      result.imported.push(key);
      continue;
    }
    const changedHere =
      sameAccount && (confirmed ? fingerprint(local) !== confirmed.hash : local !== null);
    if (changedHere && remote.version === (confirmed?.version ?? 0)) {
      // A change made here was not sent yet (tab closed or offline), and nothing newer is on the account.
      state.sections[key] = confirmed ?? { hash: fingerprint(null), version: 0 };
      result.pending.push(key);
      continue;
    }
    // The account copy wins. A browser copy that differs is kept as a backup instead of being lost.
    if (local !== null && (firstVisit || changedHere)) {
      lost[key] = local;
      result.kept.push(key);
    }
    writeLocal(key, remote.value);
    state.sections[key] = { hash: fingerprint(remote.value), version: remote.version };
  }
  keepBackup(
    lost,
    firstVisit
      ? 'This browser had different data than your account.'
      : 'Changed on another device before this browser could save.'
  );
  writeState(state);
  return result;
}

export type PushOutcome = 'saved' | 'conflict' | 'offline' | 'refused' | 'full';

/** Sends one section if it changed since the account last confirmed it. */
export async function pushSection(
  key: PlannerKey,
  retry = true
): Promise<PushOutcome | 'unchanged'> {
  const state = readState();
  const entry = state?.sections[key];
  if (!state || !entry) return 'unchanged';
  const value = localStorage.getItem(key);
  const hash = fingerprint(value);
  if (hash === entry.hash) return 'unchanged';
  // Remember this save before sending it, so a lost answer can be recognised later.
  // The first save on this base is the one most likely stored with its answer lost, so it is always kept.
  const sent =
    entry.sending?.base === entry.version ? entry.sending.hashes.filter(item => item !== hash) : [];
  const hashes = sent.length < 20 ? [...sent, hash] : [sent[0], ...sent.slice(-18), hash];
  const sending = { ...entry, sending: { base: entry.version, hashes } };
  state.sections[key] = sending;
  writeState(state);
  let response: Response;
  try {
    response = await fetch('/api/planner', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key, value, baseVersion: entry.version }),
    });
  } catch {
    return 'offline';
  }
  const body = await response.json().catch(() => ({}));
  const latest = readState();
  if (!latest || latest.userId !== state.userId) return 'refused';
  if (response.ok && typeof body.version === 'number') {
    latest.sections[key] = { hash, version: body.version };
    writeState(latest);
    return 'saved';
  }
  if (response.status === 409 && body.current && typeof body.current.version === 'number') {
    // Another tab of this browser may have sent the very same text a moment earlier.
    if (body.current.value === value) {
      latest.sections[key] = { hash, version: body.current.version };
      writeState(latest);
      return 'saved';
    }
    if (key === WELCOME_KEY) {
      // Another device saved its welcome record first: merge both and send the result on top.
      const merged = mergeWelcome(localStorage.getItem(key), body.current.value);
      writeLocal(key, merged);
      latest.sections[key] = {
        hash: fingerprint(body.current.value),
        version: body.current.version,
      };
      writeState(latest);
      if (merged === body.current.value) return 'saved';
      return retry ? pushSection(key, false) : 'unchanged'; // tried again on the next round
    }
    // The account holds this browser's own earlier save whose answer was lost (reload or dropped
    // connection, BUG-038): count it as confirmed and send the newer change on top of it.
    // Another tab may have moved this section on meanwhile: then start again from its record.
    const current = latest.sections[key];
    if (current?.version !== entry.version) return retry ? pushSection(key, false) : 'conflict';
    const own = adoptOwnSave(current, body.current);
    if (own && own !== current) {
      latest.sections[key] = own;
      writeState(latest);
      return retry ? pushSection(key, false) : 'conflict';
    }
    return 'conflict';
  }
  // Too large for the account (5 MB in all) or for one section: kept in this browser for now.
  if (response.status === 413) return 'full';
  return response.status >= 500 ? 'offline' : 'refused';
}

/** Sections whose browser copy differs from what the account last confirmed. */
export function unsentSections(): PlannerKey[] {
  const state = readState();
  if (!state) return [];
  return PLANNER_KEYS.filter(key => {
    const entry = state.sections[key];
    return entry && fingerprint(localStorage.getItem(key)) !== entry.hash;
  });
}

/** After sign-out: remove this account's planner copy from the browser (the theme stays for the sign-in page). */
export function forgetAccount() {
  for (const key of PLANNER_KEYS) if (key !== THEME_KEY) localStorage.removeItem(key);
  // A record with no account (not none at all): if another open tab writes the old planner back,
  // the next account to sign in here removes it instead of importing it as old browser data.
  writeState({ userId: '', sections: {} });
}
