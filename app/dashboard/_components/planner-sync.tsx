'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PlannerKey, PlannerSnapshot } from '../../_lib/planner-keys';
import {
  forgetAccount,
  openAccount,
  pushSection,
  SYNC_BACKUP_KEY,
  unsentSections,
  type OpenResult,
} from '../_lib/sync';

type SyncProblem = '' | 'offline' | 'conflict' | 'refused' | 'full';
type SyncContext = {
  opened: OpenResult | null;
  problem: SyncProblem;
  signOutCleanup: () => Promise<void>;
};
const Context = createContext<SyncContext>({
  opened: null,
  problem: '',
  signOutCleanup: async () => {},
});
export const usePlannerSync = () => useContext(Context);

const PUSH_EVERY_MS = 1500;
/** A section the account refused as too large is tried again after this long, not every round. */
const FULL_RETRY_MS = 60_000;

/**
 * Milestone 006: the planner opens only after the browser copy matches the signed-in account
 * (`initial` is what MongoDB holds, read on the server for this request). Afterwards every change
 * the planner saves in the browser is sent to the account.
 */
export default function PlannerSync({
  userId,
  initial,
  children,
}: {
  userId: string;
  initial: PlannerSnapshot;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState<OpenResult | null>(null);
  const [openError, setOpenError] = useState(false);
  const [problem, setProblem] = useState<SyncProblem>('');
  const conflicted = useRef(new Set<PlannerKey>());
  const fullUntil = useRef(new Map<PlannerKey, number>());
  const running = useRef<Promise<void> | null>(null);
  const stopped = useRef(false);
  const openedOnce = useRef(false);

  const pushAll = useCallback(() => {
    // One round at a time, so a section is never sent twice with the same base version.
    running.current ??= (async () => {
      let next: SyncProblem = '';
      for (const key of unsentSections()) {
        if (stopped.current || conflicted.current.has(key)) continue;
        if ((fullUntil.current.get(key) ?? 0) > Date.now()) {
          next = next || 'full';
          continue;
        }
        const outcome = await pushSection(key);
        if (outcome === 'full') fullUntil.current.set(key, Date.now() + FULL_RETRY_MS);
        else fullUntil.current.delete(key);
        if (outcome === 'full' && (!next || next === 'offline')) next = 'full';
        if (outcome === 'conflict') conflicted.current.add(key);
        if (outcome === 'offline' && !next) next = 'offline';
        if (outcome === 'refused') next = 'refused';
      }
      if (conflicted.current.size) next = 'conflict';
      if (!stopped.current) setProblem(next);
    })().finally(() => {
      running.current = null;
    });
    return running.current;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      // Only once per page: a later server refresh must not replace what the planner already shows.
      if (openedOnce.current) return;
      openedOnce.current = true;
      try {
        setOpened(openAccount(userId, initial));
      } catch {
        setOpenError(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userId, initial]);

  useEffect(() => {
    if (!opened) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden') void pushAll();
    };
    const interval = window.setInterval(() => void pushAll(), PUSH_EVERY_MS);
    void pushAll();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', pushAll);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', pushAll);
    };
  }, [opened, pushAll]);

  const signOutCleanup = useCallback(async () => {
    // Send the last changes first. If they cannot be sent, they stay in this browser and are
    // sent the next time this account opens here, so the copy is only removed once it is safe.
    try {
      await running.current;
      await pushAll();
    } catch {
      /* checked below */
    }
    stopped.current = true;
    if (unsentSections().length === 0) forgetAccount();
  }, [pushAll]);

  if (openError)
    return (
      <main className="sync-gate">
        <p role="alert">
          Your planner could not be opened in this browser. Check that site storage is allowed, then
          reload.
        </p>
      </main>
    );
  if (!opened)
    return (
      <main className="sync-gate">
        <p role="status">Opening your planner…</p>
      </main>
    );
  return (
    <Context.Provider value={{ opened, problem, signOutCleanup }}>{children}</Context.Provider>
  );
}

/** Messages about account saving, shown at the top of the planner. */
export function SyncNotice() {
  const { opened, problem } = usePlannerSync();
  const [dismissed, setDismissed] = useState(false);
  const imported = opened?.imported.length ?? 0;
  const kept = opened?.kept.length ?? 0;
  const downloadBackup = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([localStorage.getItem(SYNC_BACKUP_KEY) ?? '[]'], { type: 'application/json' })
    );
    link.download = 'mizan-browser-copy-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <>
      {problem === 'offline' && (
        <p className="sync-notice" role="status">
          Not saved to your account yet. Your changes are kept in this browser and will be sent when
          the connection is back.
        </p>
      )}
      {problem === 'conflict' && (
        <p className="sync-notice warn" role="alert">
          Some data was changed on another device. Reload to see the latest copy; your change from
          here will be kept as a backup.
        </p>
      )}
      {problem === 'full' && (
        <p className="sync-notice warn" role="alert">
          Your account is full (about 5 MB), so the last change was not saved to it. It is kept in
          this browser. Delete old entries you no longer need and it will be saved.
        </p>
      )}
      {problem === 'refused' && (
        <p className="sync-notice warn" role="alert">
          Your account did not accept the last change. Sign in again, then reload.
        </p>
      )}
      {!dismissed && (imported > 0 || kept > 0) && (
        <div className="sync-notice" role="status">
          <p>
            {imported > 0 &&
              `Moved ${imported} planner ${imported === 1 ? 'section' : 'sections'} from this browser into your account. `}
            {kept > 0 &&
              'This browser also had different data than your account. Your account copy is shown, and the browser copy was kept.'}
          </p>
          <div>
            {kept > 0 && (
              <button type="button" className="plan-button" onClick={downloadBackup}>
                Download browser copy
              </button>
            )}
            <button type="button" className="plan-button" onClick={() => setDismissed(true)}>
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}
