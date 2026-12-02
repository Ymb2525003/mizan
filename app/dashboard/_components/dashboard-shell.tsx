'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import WeeklyReviewEditor from './weekly-review-editor';
import SettingsPage from './settings-page';
import { defaultSettings, readSettings, SETTINGS_KEY, THEME_KEY, type Settings, type Theme } from '../_lib/settings';
import FitnessEditor from './fitness-editor';
import SpiritualityEditor from './spirituality-editor';
import ScreenTimeEditor from './screen-time-editor';
import FinanceEditor from './finance-editor';
import DebtEditor from './debt-editor';
import PlanWorkspace, { type PlanView } from './plan-workspace';

type View = PlanView | 'fitness' | 'spirituality' | 'screen-time' | 'finance' | 'debt' | 'review' | 'settings';
const navigation: { view: View; label: string; group?: string; icon: string }[] = [
  { view: 'today', label: 'Today', group: 'Plan', icon: '✽' }, { view: 'week', label: 'Week planner', icon: '▦' },
  { view: 'calendar', label: 'Calendar', icon: '▫' }, { view: 'tasks', label: 'Tasks', icon: '◧' }, { view: 'habits', label: 'Habits', icon: '▦' },
  { view: 'projects', label: 'Work & projects', group: 'Life areas', icon: '▣' }, { view: 'fitness', label: 'Fitness & energy', icon: '⌂' },
  { view: 'spirituality', label: 'Spirituality', icon: '☾' }, { view: 'screen-time', label: 'Screen time', icon: '▯' },
  { view: 'finance', label: 'Expenses', group: 'Financial', icon: '▤' }, { view: 'debt', label: 'Debt', icon: '◉' },
  { view: 'review', label: 'Weekly review', group: 'Reflect', icon: '✓' }, { view: 'settings', label: 'Settings', icon: '⚙' },
];
const iconPaths: Record<View, string> = {
  today: 'M12 3v2m0 14v2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M3 12h2m14 0h2M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  week: 'M3 6h18v15H3zM7 3v6m10-6v6M3 10h18M7 14h2m3 0h2m3 0h2M7 18h2m3 0h2',
  calendar: 'M3 6h18v15H3zM7 3v6m10-6v6M3 10h18M7 14h2m3 0h2m3 0h2M7 18h2m3 0h2',
  tasks: 'M4 4h16v16H4zM8 12l2.5 2.5L16 9', habits: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  projects: 'M3 7h18v14H3zM8 7V4h8v3M3 12h18', fitness: 'M3 9l3-3 3 3m6 0 3-3 3 3M6 6v12m12-12v12M3 15l3 3 3-3m6 0 3 3 3-3M9 12h6',
  spirituality: 'M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5Z', 'screen-time': 'M7 2h10v20H7zM11 18h2',
  finance: 'M3 6h18v14H3zM3 10h18M16 16h3', debt: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v10m3-8H9m6 6H9',
  review: 'M8 3h8l1 3h3v15H4V6h3zM8 12l2 2 5-5M8 18h8', settings: 'M12 3l1 2 2 .5 2-1 2 2-1 2 .5 2 2 1v3l-2 1-.5 2 1 2-2 2-2-1-2 .5-1 2h-3l-1-2-2-.5-2 1-2-2 1-2-.5-2-2-1v-3l2-1 .5-2-1-2 2-2 2 1 2-.5 1-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
};
function Icon({ view }: { view: View }) { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[view]} /></svg>; }

export default function DashboardShell() {
  const [view, setView] = useState<View>('today');
  const [theme, setTheme] = useState<Theme>('dark');
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [settingsError, setSettingsError] = useState('');
  const settingsSnapshot = useRef<string | null | undefined>(undefined);
  const [taskCount, setTaskCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [visited, setVisited] = useState<Set<View>>(() => new Set(['today']));
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedTheme = localStorage.getItem(THEME_KEY);
        if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
        const raw = localStorage.getItem(SETTINGS_KEY);
        setSettings(readSettings(raw));
        settingsSnapshot.current = raw;
      } catch {
        setSettingsError('Saved settings could not be read. The saved copy was preserved.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => { if (!moreOpen) return; const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMoreOpen(false); }; window.addEventListener('keydown', closeOnEscape); return () => window.removeEventListener('keydown', closeOnEscape); }, [moreOpen]);
  const openView = (next: View) => { setVisited(previous => new Set(previous).add(next)); setView(next); setMoreOpen(false); setCommandOpen(false); window.scrollTo({ top: 0 }); };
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
      if (settingsSnapshot.current === undefined || localStorage.getItem(SETTINGS_KEY) !== settingsSnapshot.current) {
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
    fitness: <FitnessEditor />, spirituality: <SpiritualityEditor location={settings.location} currency={settings.currency} />,
    'screen-time': <ScreenTimeEditor />, finance: <FinanceEditor currency={settings.currency} openSpirituality={() => openView('spirituality')} />,
    debt: <DebtEditor currency={settings.currency} />,
  };
  const isPlan = ['today', 'week', 'calendar', 'tasks', 'habits', 'projects'].includes(view);
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((!event.metaKey && !event.ctrlKey) || event.key.toLowerCase() !== 'k' || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      setMoreOpen(false);
      setCommandOpen(true);
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);
  const initials = settings.name.trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase() || 'M';

  return <main className="mizan-dashboard" data-theme={theme}>
    <aside className="dashboard-sidebar">
      <Link className="dashboard-brand" href="/"><span className="dashboard-mark" aria-hidden="true" /><span>Mizan</span></Link>
      <button type="button" className="command-hint" aria-label="Search or command" onClick={() => setCommandOpen(true)}><span aria-hidden="true">⌕</span><span>Search or command</span><b aria-hidden="true">Open</b></button>
      <nav aria-label="Planner navigation"><ul className="dashboard-nav">{navigation.map(item => <li key={item.view}>
        {item.group && <p className="nav-group">{item.group}</p>}
        <button type="button" className={view === item.view ? 'active' : ''} aria-label={item.label} aria-description={item.view === 'tasks' && taskCount > 0 ? taskCount + ' open today and overdue' : undefined} aria-current={view === item.view ? 'page' : undefined} onClick={() => openView(item.view)}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}{item.view === 'tasks' && taskCount > 0 && <span className="nav-count">{taskCount}</span>}</button>
      </li>)}</ul></nav>
      <div className="sidebar-bottom"><span className="profile-avatar">{initials}</span><span><strong>{settings.name.trim() || 'Mizan'}</strong><small>Local preview profile</small></span></div>
    </aside>
    <div className="dashboard-content">
      {(isPlan || commandOpen) && <PlanWorkspace view={isPlan ? view as PlanView : null} openView={openView} onTaskCount={setTaskCount} commandOpen={commandOpen} setCommandOpen={setCommandOpen} greetingName={settings.greeting} />}
      {view === 'settings' && <SettingsPage theme={theme} settings={settings} error={settingsError} changeTheme={changeTheme} updateSettings={updateSettings} />}
      {view === 'review' && <WeeklyReviewEditor currency={settings.currency} />}
      {!isPlan && view !== 'settings' && view !== 'review' && Object.entries(editors).map(([name, editor]) => visited.has(name as View) && <section hidden={view !== name} key={name}>{editor}</section>)}
    </div>
    <nav className="mobile-tabbar" aria-label="Mobile planner navigation">{([
      ['today', 'Today'], ['tasks', 'Tasks'], ['fitness', 'Fitness'],
      ['spirituality', 'Spirit'], ['finance', 'Money'],
    ] as [View, string][]).map(([target, label]) => <button key={target} type="button" aria-label={label} aria-description={target === 'tasks' && taskCount > 0 ? taskCount + ' open today and overdue' : undefined} aria-current={view === target ? 'page' : undefined} className={view === target ? 'active' : ''} onClick={() => openView(target)}><span aria-hidden="true"><Icon view={target} /></span>{label}{target === 'tasks' && taskCount > 0 && <small>{taskCount}</small>}</button>)}<button type="button" className={moreOpen || !['today', 'tasks', 'fitness', 'spirituality', 'finance'].includes(view) ? 'active' : ''} onClick={() => setMoreOpen(true)}><span aria-hidden="true">▦</span>More</button></nav>
    {moreOpen && <div className="mobile-more-backdrop" onClick={() => setMoreOpen(false)}><section className="mobile-more" role="dialog" aria-modal="true" aria-labelledby="mobile-more-title" onClick={event => event.stopPropagation()}><div className="mobile-more-head"><h2 id="mobile-more-title">All areas</h2><button type="button" aria-label="Close all areas" onClick={() => setMoreOpen(false)}>×</button></div><div className="mobile-more-grid">{navigation.map(item => <button type="button" key={item.view} onClick={() => openView(item.view)}><span aria-hidden="true"><Icon view={item.view} /></span>{item.label}</button>)}</div><div className="mobile-more-profile"><span className="profile-avatar">{initials}</span><strong>{settings.name.trim() || 'Mizan'}</strong><small>Local preview profile</small></div></section></div>}
  </main>;
}
