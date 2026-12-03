# Front-end fix plan (review of 2026-12-03)

Front-end score at review time: 7.5/10. Backend and database are out of scope for now.
Owner said: "Yes, fix top 5". Nothing built yet. Local demo: `npm run dev` -> http://127.0.0.1:35561/dashboard

## Top 5 (in this order)
1. **Each area gets its own address.** Today every page is `/dashboard` (view state only), so
   Back leaves the app, refresh resets to Today, nothing can be bookmarked. Give each area a URL
   (e.g. `/dashboard/expenses` or `?view=expenses`) and keep Back/refresh working. Read the Next 16
   docs in `node_modules/next/dist/docs/` first (AGENTS.md: this Next version differs).
   Main file: `app/dashboard/_components/dashboard-shell.tsx`.
2. **Search box covers all 14 areas + common actions.** Today it only lists Today, Week planner,
   Calendar, Tasks, Habits; typing "expenses" only offers "+ Add 'expenses'" as a task. Also the
   dialog touches the top edge of the screen. Button label "OPEN" -> show "Ctrl K".
3. **Empty states.** Work, Habits, Debt, Fitness show rows of 0 / "—" / "No ... yet" with no
   button there. Add one line of purpose + an in-place "add first" button. Fitness shows a
   "Steady" badge with no weigh-ins: hide it until there is data.
4. **Styled form errors.** Empty Add expense shows the browser's grey "Please fill in this field".
   Replace with an inline red message under the field, same style in every form.
5. **Real icon set.** Sidebar and phone tabs use text symbols (✽ ▦ ◧ ⌂ ☾) that render differently
   per device. Swap for one icon set (e.g. lucide-react), same size everywhere.

## Smaller polish (after the top 5)
- Diagonal line on every page is deliberate (`app/globals.css:243`); fainter or remove.
- Calendar task chips cut off ("Test task f…"): full name on hover/tap.
- Debt: "You owe RM 0.00" is green; use neutral. "Money I gave" next to "Borrowed" is confusing.
- Habits: good and bad tables look identical; tint the bad one.
- Page title always "Mizan"; make it "<Area> · Mizan". Add a "Skip to content" link.

## Already good (don't break)
Phone bottom bar + "All areas" sheet, quick-add parsing on Tasks, delete confirmation dialogs,
light/dark themes, keyboard focus outline, reduced-motion support, no small tap targets.

## Checks after each fix
`npm run lint`, `npm run typecheck`, `npm test` (Playwright, 17 spec files), then open the page
on desktop and phone width. Follow AGENTS.md: update ROADMAP/PROGRESS/CHANGELOG/BUGS/NEXT_SESSION.
