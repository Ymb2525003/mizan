'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import WeeklyReviewEditor from './weekly-review-editor';
import ReviewImport from './review-import';
import FitnessEditor from './fitness-editor';
import SpiritualityEditor from './spirituality-editor';
import ScreenTimeEditor from './screen-time-editor';
import FinanceEditor from './finance-editor';
import DebtEditor from './debt-editor';
import PlanWorkspace, { type PlanView } from './plan-workspace';

type View = PlanView | 'fitness' | 'spirituality' | 'screen-time' | 'finance' | 'debt' | 'review' | 'settings';
type Settings = { name: string; greeting: string; location: string; currency: string };
const SETTINGS_KEY = 'mizan.preview.settings.v1';
const THEME_KEY = 'mizan.preview.theme.v1';
const defaults: Settings = { name: 'Demo user', greeting: 'Demo', location: '', currency: 'MYR' };
const currencies = ['AED', 'EUR', 'GBP', 'MYR', 'USD'];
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
  const [dark, setDark] = useState(true);
  const [settings, setSettings] = useState<Settings>(defaults);
  const [taskCount, setTaskCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [visited, setVisited] = useState<Set<View>>(() => new Set(['today']));
  useEffect(() => { const timer = window.setTimeout(() => {
    try {
      const theme = localStorage.getItem(THEME_KEY);
      if (theme === 'light' || theme === 'dark') setDark(theme === 'dark');
      const saved: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        const value = saved as Partial<Settings>;
        if (typeof value.name === 'string' && typeof value.greeting === 'string' && typeof value.location === 'string' && typeof value.currency === 'string') {
          setSettings({ ...value as Settings, currency: currencies.includes(value.currency) ? value.currency : defaults.currency });
        }
      }
    } catch { /* Preserve malformed stored values. */ }
  }, 0); return () => window.clearTimeout(timer); }, []);
  useEffect(() => { if (!moreOpen) return; const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMoreOpen(false); }; window.addEventListener('keydown', closeOnEscape); return () => window.removeEventListener('keydown', closeOnEscape); }, [moreOpen]);
  const openView = (next: View) => { setVisited(previous => new Set(previous).add(next)); setView(next); setMoreOpen(false); setCommandOpen(false); window.scrollTo({ top: 0 }); };
  const toggleTheme = () => { const next = !dark; setDark(next); localStorage.setItem(THEME_KEY, next ? 'dark' : 'light'); };
  const updateSettings = (field: keyof Settings, value: string) => { const next = { ...settings, [field]: value }; setSettings(next); localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); };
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
      if (!isPlan) setView('tasks');
      setMoreOpen(false);
      setCommandOpen(true);
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [isPlan]);
  const initials = settings.name.trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase() || 'DU';
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Device local time';

  return <main className="mizan-dashboard" data-theme={dark ? 'dark' : 'light'}>
    <aside className="dashboard-sidebar">
      <Link className="dashboard-brand" href="/"><span className="dashboard-mark" aria-hidden="true" /><span>Mizan</span></Link>
      <button type="button" className="command-hint" aria-label="Search or command" onClick={() => { if (!isPlan) openView('tasks'); setCommandOpen(true); }}><span aria-hidden="true">⌕</span><span>Search or command</span><b aria-hidden="true">Open</b></button>
      <nav aria-label="Planner navigation"><ul className="dashboard-nav">{navigation.map(item => <li key={item.view}>
        {item.group && <p className="nav-group">{item.group}</p>}
        <button type="button" className={view === item.view ? 'active' : ''} aria-label={item.label} aria-description={item.view === 'tasks' && taskCount > 0 ? taskCount + ' open today and overdue' : undefined} aria-current={view === item.view ? 'page' : undefined} onClick={() => openView(item.view)}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}{item.view === 'tasks' && taskCount > 0 && <span className="nav-count">{taskCount}</span>}</button>
      </li>)}</ul></nav>
      <div className="sidebar-bottom"><span className="profile-avatar">{initials}</span><span><strong>{settings.name || 'Demo user'}</strong><small>Local preview profile</small></span></div>
    </aside>
    <div className="dashboard-content">
      {isPlan ? <PlanWorkspace view={view as PlanView} openView={openView} onTaskCount={setTaskCount} commandOpen={commandOpen} setCommandOpen={setCommandOpen} /> : view === 'settings' ? <section className="settings-page">
        <header className="plan-header"><div><p>Settings</p><h1>Make it yours</h1></div></header>
        <section className="settings-card appearance-card"><div className="appearance-head"><div><h2>Appearance</h2><p>Switch between warm light and dark mode.</p></div><button className={`appearance-switch ${dark ? 'on' : ''}`} type="button" role="switch" aria-checked={dark} aria-label="Toggle dark mode" onClick={toggleTheme}><span>☀</span><span>☾</span></button></div><div className="appearance-choice"><div><strong>{dark ? 'Dark mode' : 'Warm light mode'}</strong><p>{dark ? 'Obsidian glass with ember accents' : 'Cream glass with terracotta accents'}</p></div><i aria-hidden="true" /></div></section>
        <div className="settings-columns"><section className="settings-card"><h2>Profile</h2><label>Full name<input value={settings.name} onChange={event => updateSettings('name', event.target.value)} /></label><label>Greeting name<input value={settings.greeting} onChange={event => updateSettings('greeting', event.target.value)} /></label><label>Location<input value={settings.location} onChange={event => updateSettings('location', event.target.value)} /></label></section>
        <section className="settings-card"><h2>Preferences</h2><label>Currency<select value={settings.currency} onChange={event => updateSettings('currency', event.target.value)}>{['AED', 'EUR', 'GBP', 'MYR', 'USD'].map(code => <option key={code} value={code}>{code} · {new Intl.DisplayNames(['en'], { type: 'currency' }).of(code)}</option>)}</select></label><p>Existing amounts keep their numeric values when you switch currency.</p><div className="settings-field"><span>Time zone</span><strong>{timeZone}</strong><p>Follows your device automatically. Daily tracking resets at local midnight.</p></div><div className="settings-field"><span>Keyboard</span><p><kbd>Esc</kbd> closes dialogs. Use Ctrl+K or ⌘K to open Plan search.</p></div></section></div>
        <section className="settings-card"><h2>Your data</h2><ReviewImport /></section>
        <p className="settings-footnote">These settings are stored only in this preview. Legacy planner settings and financial records are unchanged.</p>
      </section> : view === 'review' ? <WeeklyReviewEditor currency={settings.currency} /> : Object.entries(editors).map(([name, editor]) => visited.has(name as View) && <section hidden={view !== name} key={name}>{editor}</section>)}
    </div>
    <nav className="mobile-tabbar" aria-label="Mobile planner navigation">{([
      ['today', 'Today'], ['tasks', 'Tasks'], ['fitness', 'Fitness'],
      ['spirituality', 'Spirit'], ['finance', 'Money'],
    ] as [View, string][]).map(([target, label]) => <button key={target} type="button" aria-label={label} aria-description={target === 'tasks' && taskCount > 0 ? taskCount + ' open today and overdue' : undefined} aria-current={view === target ? 'page' : undefined} className={view === target ? 'active' : ''} onClick={() => openView(target)}><span aria-hidden="true"><Icon view={target} /></span>{label}{target === 'tasks' && taskCount > 0 && <small>{taskCount}</small>}</button>)}<button type="button" className={moreOpen || !['today', 'tasks', 'fitness', 'spirituality', 'finance'].includes(view) ? 'active' : ''} onClick={() => setMoreOpen(true)}><span aria-hidden="true">▦</span>More</button></nav>
    {moreOpen && <div className="mobile-more-backdrop" onClick={() => setMoreOpen(false)}><section className="mobile-more" role="dialog" aria-modal="true" aria-labelledby="mobile-more-title" onClick={event => event.stopPropagation()}><div className="mobile-more-head"><h2 id="mobile-more-title">All areas</h2><button type="button" aria-label="Close all areas" onClick={() => setMoreOpen(false)}>×</button></div><div className="mobile-more-grid">{navigation.map(item => <button type="button" key={item.view} onClick={() => openView(item.view)}><span aria-hidden="true"><Icon view={item.view} /></span>{item.label}</button>)}</div><div className="mobile-more-profile"><span className="profile-avatar">{initials}</span><strong>{settings.name || 'Demo user'}</strong><small>Local preview profile</small></div></section></div>}
  </main>;
}
