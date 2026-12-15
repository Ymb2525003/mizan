'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Briefcase,
  LogOut,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  Dumbbell,
  HandCoins,
  LayoutGrid,
  Moon,
  Repeat,
  Search,
  Settings as SettingsIcon,
  Smartphone,
  SquareCheckBig,
  Sun,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import WeeklyReviewEditor from './weekly-review-editor';
import SettingsPage from './settings-page';
import {
  defaultSettings,
  readSettings,
  SETTINGS_KEY,
  THEME_KEY,
  type Settings,
  type Theme,
} from '../_lib/settings';
import FitnessEditor from './fitness-editor';
import SpiritualityEditor from './spirituality-editor';
import ScreenTimeEditor from './screen-time-editor';
import FinanceEditor from './finance-editor';
import DebtEditor from './debt-editor';
import PlanWorkspace, { type PlanView } from './plan-workspace';
import { closeOnBackdrop, useModal } from './planner-dialog';
import { authClient } from '../../_lib/auth-client';
import { SyncNotice, usePlannerSync } from './planner-sync';
import WelcomeBar from './welcome-bar';
import GettingStarted, { ChecklistHidden } from './getting-started';
import {
  CHECKLIST_STEPS,
  checklistOn,
  hasPlannerData,
  readWelcome,
  recordWelcome,
  stepsDoneNow,
  WELCOME_KEY,
  welcomeStart,
  type ChecklistStep,
  type WelcomeState,
} from '../_lib/welcome';

// The welcome cards are only downloaded when they are shown, so the planner opens as fast as before.
const WelcomeTour = dynamic(() => import('./welcome-tour'));

export type View =
  | PlanView
  | 'fitness'
  | 'spirituality'
  | 'screen-time'
  | 'finance'
  | 'debt'
  | 'review'
  | 'settings';
const navigation: { view: View; label: string; group?: string; icon: LucideIcon }[] = [
  { view: 'today', label: 'Today', group: 'Plan', icon: Sun },
  { view: 'week', label: 'Week planner', icon: CalendarRange },
  { view: 'calendar', label: 'Calendar', icon: CalendarDays },
  { view: 'tasks', label: 'Tasks', icon: SquareCheckBig },
  { view: 'habits', label: 'Habits', icon: Repeat },
  { view: 'projects', label: 'Work & projects', group: 'Life areas', icon: Briefcase },
  { view: 'fitness', label: 'Fitness & energy', icon: Dumbbell },
  { view: 'spirituality', label: 'Spirituality', icon: Moon },
  { view: 'screen-time', label: 'Screen time', icon: Smartphone },
  { view: 'finance', label: 'Expenses', group: 'Financial', icon: Wallet },
  { view: 'debt', label: 'Debt', icon: HandCoins },
  { view: 'review', label: 'Weekly review', group: 'Reflect', icon: ClipboardCheck },
  { view: 'settings', label: 'Settings', icon: SettingsIcon },
];
const isView = (value: string | null): value is View =>
  navigation.some(item => item.view === value);
/** Unknown ?view= values go to the area whose name or label starts with it (screen → screen-time, expenses → finance), else Today. */
const nearestView = (value: string | null): View => {
  const text = (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^money$/, 'finance');
  if (!text) return 'today';
  return (
    navigation.find(
      item =>
        item.view.startsWith(text) ||
        item.label.toLowerCase().startsWith(text) ||
        text.startsWith(item.view)
    )?.view ?? 'today'
  );
};
export default function DashboardShell({ user }: { user: { name: string; email: string } }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const { signOutCleanup } = usePlannerSync();
  const signOut = async () => {
    setSigningOut(true);
    try {
      await signOutCleanup();
      await authClient.signOut();
    } finally {
      router.replace('/');
      router.refresh();
    }
  };
  const requested = useSearchParams().get('view');
  const view: View = isView(requested) ? requested : nearestView(requested);
  useEffect(() => {
    // A bad ?view= (typo, old link) is replaced so the address bar shows the area actually open.
    if (requested !== null && requested !== view)
      window.history.replaceState(
        null,
        '',
        view === 'today' ? '/dashboard' : '/dashboard?view=' + view
      );
  }, [requested, view]);
  const [theme, setTheme] = useState<Theme>('light');
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [settingsError, setSettingsError] = useState('');
  const settingsSnapshot = useRef<string | null | undefined>(undefined);
  const [taskCount, setTaskCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [barOpen, setBarOpen] = useState(false);
  const [welcome, setWelcome] = useState<WelcomeState>({});
  const [checklistJustHidden, setChecklistJustHidden] = useState(false);
  const [visited, setVisited] = useState<Set<View>>(() => new Set([view]));
  if (!visited.has(view)) setVisited(new Set(visited).add(view));
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedTheme = localStorage.getItem(THEME_KEY);
        if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
        const raw = localStorage.getItem(SETTINGS_KEY);
        setSettings(readSettings(raw));
        settingsSnapshot.current = raw;
        // Milestone 011: a new account gets the welcome cards once; an existing one the NEW bar.
        const saved = readWelcome(localStorage.getItem(WELCOME_KEY));
        setWelcome(saved);
        const start = welcomeStart(
          saved,
          hasPlannerData(key => localStorage.getItem(key))
        );
        setTourOpen(start === 'tour');
        setBarOpen(start === 'bar');
      } catch {
        setSettingsError('Saved settings could not be read. The saved copy was preserved.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const openView = (next: View) => {
    // Native history calls are synced with useSearchParams by Next, so Back/Forward and refresh keep the area.
    if (next !== view)
      window.history.pushState(
        null,
        '',
        next === 'today' ? '/dashboard' : '/dashboard?view=' + next
      );
    setMoreOpen(false);
    setCommandOpen(false);
    window.scrollTo({ top: 0 });
  };
  /** Saves welcome or checklist events and shows the result. */
  const saveWelcome = (patch: WelcomeState) => {
    recordWelcome(patch);
    try {
      setWelcome(readWelcome(localStorage.getItem(WELCOME_KEY)));
    } catch {
      /* storage blocked: keep what is shown */
    }
  };
  const closeTour = () => {
    // The checklist starts the first time the cards close (also for existing accounts that take the tour).
    const now = Date.now();
    saveWelcome({ tour: now, list: { start: welcome.list?.start ?? welcome.tour ?? now } });
    setTourOpen(false);
    setBarOpen(false);
    openView('today'); // the cards always end on Today
    // The button that opened the cards may be gone (the NEW bar): start from the page instead.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body)
        document.getElementById('main-content')?.focus();
    });
  };
  const focusPage = () => document.getElementById('main-content')?.focus();
  const showChecklist = () => {
    saveWelcome({ list: { shown: Date.now() } });
    setChecklistJustHidden(false);
    openView('today');
  };
  const listOn = checklistOn(welcome);
  const allDone = CHECKLIST_STEPS.every(step => welcome.list?.done?.[step]);
  useEffect(() => {
    if (!listOn || allDone) return;
    // Steps tick themselves once the planner data shows them done, wherever that happened.
    const check = () => {
      let found: ChecklistStep[] = [];
      try {
        const saved = readWelcome(localStorage.getItem(WELCOME_KEY));
        found = stepsDoneNow(key => localStorage.getItem(key)).filter(
          step => !saved.list?.done?.[step]
        );
      } catch {
        return;
      }
      if (!found.length) return;
      const now = Date.now();
      recordWelcome({ list: { done: Object.fromEntries(found.map(step => [step, now])) } });
      setWelcome(readWelcome(localStorage.getItem(WELCOME_KEY)));
    };
    const first = window.setTimeout(check, 0);
    const timer = window.setInterval(check, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [listOn, allDone]);
  const todayChecklist = (addTask: () => void) =>
    listOn ? (
      <GettingStarted
        state={welcome}
        show={step => {
          if (step === 'task' || step === 'repeat') addTask();
          else openView(step === 'habit' ? 'habits' : step === 'expense' ? 'finance' : 'settings');
        }}
        hide={() => {
          saveWelcome({ list: { hidden: Date.now() } });
          setChecklistJustHidden(true);
          focusPage();
        }}
        close={() => {
          saveWelcome({ list: { closed: Date.now() } });
          focusPage();
        }}
        replay={() => setTourOpen(true)}
      />
    ) : (
      checklistJustHidden && <ChecklistHidden replay={() => setTourOpen(true)} />
    );
  const dismissBar = () => {
    saveWelcome({ bar: Date.now() });
    setBarOpen(false);
    focusPage();
  };
  const changeTheme = (next: Theme) => {
    try {
      localStorage.setItem(THEME_KEY, next);
      setTheme(next);
    } catch {
      setSettingsError('Appearance could not be saved. Check browser storage.');
    }
  };
  const updateSettings = (field: keyof Settings, value: string) => {
    try {
      if (
        settingsSnapshot.current === undefined ||
        localStorage.getItem(SETTINGS_KEY) !== settingsSnapshot.current
      ) {
        setSettingsError('Settings could not be saved. Reload to read the latest saved settings.');
        return;
      }
      const next = { ...settings, [field]: value };
      const raw = JSON.stringify(next);
      localStorage.setItem(SETTINGS_KEY, raw);
      settingsSnapshot.current = raw;
      setSettings(next);
      setSettingsError('');
    } catch {
      setSettingsError('Settings could not be saved. Check browser storage.');
    }
  };
  const editors: Partial<Record<View, ReactNode>> = {
    fitness: <FitnessEditor />,
    spirituality: <SpiritualityEditor location={settings.location} currency={settings.currency} />,
    'screen-time': <ScreenTimeEditor />,
    finance: (
      <FinanceEditor
        currency={settings.currency}
        openSpirituality={() => openView('spirituality')}
      />
    ),
    debt: <DebtEditor currency={settings.currency} />,
  };
  const isPlan = ['today', 'week', 'calendar', 'tasks', 'habits', 'projects'].includes(view);
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (
        (!event.metaKey && !event.ctrlKey) ||
        event.key.toLowerCase() !== 'k' ||
        document.querySelector('dialog[open]')
      )
        return;
      event.preventDefault();
      setMoreOpen(false);
      setCommandOpen(true);
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);
  const areaLabel = navigation.find(item => item.view === view)?.label;
  const displayName = settings.name.trim() || user.name.trim() || 'Mizan';
  const initials =
    displayName
      .split(/\s+/)
      .map(word => word[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'M';

  return (
    <div className="mizan-dashboard" data-theme={theme}>
      <title>{areaLabel + ' · Mizan'}</title>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="dashboard-sidebar">
        <Link className="dashboard-brand" href="/">
          <span className="dashboard-mark" aria-hidden="true" />
          <span>Mizan</span>
        </Link>
        <button
          type="button"
          className="command-hint"
          aria-label="Search or command"
          onClick={() => setCommandOpen(true)}
        >
          <Search size={18} strokeWidth={2.5} aria-hidden="true" />
          <span>Search</span>
        </button>
        <nav aria-label="Planner navigation">
          <ul className="dashboard-nav">
            {navigation.map(item => (
              <li key={item.view}>
                {item.group && <p className="nav-group">{item.group}</p>}
                <button
                  type="button"
                  className={view === item.view ? 'active' : ''}
                  aria-label={item.label}
                  aria-description={
                    item.view === 'tasks' && taskCount > 0
                      ? taskCount + ' open today and overdue'
                      : undefined
                  }
                  aria-current={view === item.view ? 'page' : undefined}
                  onClick={() => openView(item.view)}
                >
                  <span className="nav-icon" aria-hidden="true">
                    <item.icon size={16} />
                  </span>
                  {item.label}
                  {item.view === 'tasks' && taskCount > 0 && (
                    <span className="nav-count">{taskCount}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-bottom">
          <span className="profile-avatar">{initials}</span>
          <span className="profile-text">
            <strong>{displayName}</strong>
            <small>{user.email}</small>
          </span>
          <button
            type="button"
            className="sign-out-button"
            aria-label="Sign out"
            title="Sign out"
            disabled={signingOut}
            onClick={signOut}
          >
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </aside>
      <main className="dashboard-content" id="main-content" tabIndex={-1}>
        <SyncNotice />
        {(isPlan || commandOpen) && (
          <PlanWorkspace
            view={isPlan ? (view as PlanView) : null}
            areas={navigation}
            openView={openView}
            onTaskCount={setTaskCount}
            commandOpen={commandOpen}
            setCommandOpen={setCommandOpen}
            greetingName={settings.greeting}
            todayChecklist={todayChecklist}
            todayBanner={
              barOpen && <WelcomeBar show={() => setTourOpen(true)} dismiss={dismissBar} />
            }
          />
        )}
        {view === 'settings' && (
          <SettingsPage
            theme={theme}
            settings={settings}
            error={settingsError}
            changeTheme={changeTheme}
            updateSettings={updateSettings}
            replayWelcome={() => setTourOpen(true)}
            showChecklist={showChecklist}
          />
        )}
        {view === 'review' && <WeeklyReviewEditor currency={settings.currency} />}
        {!isPlan &&
          view !== 'settings' &&
          view !== 'review' &&
          Object.entries(editors).map(
            ([name, editor]) =>
              visited.has(name as View) && (
                <section hidden={view !== name} key={name}>
                  {editor}
                </section>
              )
          )}
      </main>
      <nav className="mobile-tabbar" aria-label="Mobile planner navigation">
        {(
          [
            ['today', 'Today', Sun],
            ['tasks', 'Tasks', SquareCheckBig],
            ['fitness', 'Fitness', Dumbbell],
            ['spirituality', 'Spirit', Moon],
            ['finance', 'Money', Wallet],
          ] as [View, string, LucideIcon][]
        ).map(([target, label, TabIcon]) => (
          <button
            key={target}
            type="button"
            aria-label={label}
            aria-description={
              target === 'tasks' && taskCount > 0
                ? taskCount + ' open today and overdue'
                : undefined
            }
            aria-current={view === target ? 'page' : undefined}
            className={view === target ? 'active' : ''}
            onClick={() => openView(target)}
          >
            <span aria-hidden="true">
              <TabIcon size={20} />
            </span>
            {label}
            {target === 'tasks' && taskCount > 0 && <small>{taskCount}</small>}
          </button>
        ))}
        <button
          type="button"
          className={
            moreOpen || !['today', 'tasks', 'fitness', 'spirituality', 'finance'].includes(view)
              ? 'active'
              : ''
          }
          onClick={() => setMoreOpen(true)}
        >
          <span aria-hidden="true">
            <LayoutGrid size={20} />
          </span>
          More
        </button>
      </nav>
      {tourOpen && <WelcomeTour close={closeTour} />}
      {moreOpen && (
        <MoreSheet close={() => setMoreOpen(false)}>
          <div className="mobile-more-head">
            <h2 id="mobile-more-title">All areas</h2>
            <button type="button" aria-label="Close all areas" onClick={() => setMoreOpen(false)}>
              ×
            </button>
          </div>
          <button
            type="button"
            className="command-hint mobile-search"
            aria-label="Search or command"
            onClick={() => {
              setMoreOpen(false);
              setCommandOpen(true);
            }}
          >
            <Search size={18} strokeWidth={2.5} aria-hidden="true" />
            <span>Search</span>
          </button>
          <div className="mobile-more-grid">
            {navigation.map(item => (
              <button type="button" key={item.view} onClick={() => openView(item.view)}>
                <span aria-hidden="true">
                  <item.icon size={20} />
                </span>
                {item.label}
              </button>
            ))}
          </div>
          <div className="mobile-more-profile">
            <span className="profile-avatar">{initials}</span>
            <strong>{displayName}</strong>
            <small>{user.email}</small>
            <button
              type="button"
              className="sign-out-button"
              disabled={signingOut}
              onClick={signOut}
            >
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </MoreSheet>
      )}
    </div>
  );
}

/** The phone All areas sheet: a native modal dialog, so focus stays inside, Escape closes and focus returns to More. */
function MoreSheet({ close, children }: { close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useModal(dialog);
  return (
    <dialog
      className="mobile-more"
      ref={dialog}
      aria-modal="true"
      aria-labelledby="mobile-more-title"
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onClick={event => closeOnBackdrop(event, close)}
    >
      {children}
    </dialog>
  );
}
