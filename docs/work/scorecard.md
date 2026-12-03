# Front-end final scorecard (FROZEN 2026-12-03)

Written before any Phase 2 testing. This file never changes after this commit.
Score = items passed / total x 10, rounded down to one decimal. Total items: 60.
Areas (13): Today, Week planner, Calendar, Tasks, Habits, Work & projects, Fitness & energy,
Spirituality, Screen time, Expenses, Debt, Weekly review, Settings. Plus the sign-in page `/`.

## A. Works (every button, form and link) - 14 items
- A1 Today: every button and link does what its label says.
- A2 Week planner: add, edit, complete, move and delete work; week back/forward works.
- A3 Calendar: month/week switching, add, edit and delete event work.
- A4 Tasks: add (dialog + quick-add), edit, complete, delete, filters and search work.
- A5 Habits: add, check a day, edit, delete for positive and avoid habits work.
- A6 Work & projects: add project, milestones, edit, delete work.
- A7 Fitness & energy: log weight, hydration, routines, goals work.
- A8 Spirituality: practices add/edit/delete, prayer settings, good deeds work.
- A9 Screen time: add app, log time, stop tracking work.
- A10 Expenses: add/edit/delete expense, categories, income, filter work.
- A11 Debt: add balance, payments, edit, delete work.
- A12 Weekly review: answer, save question, import work.
- A13 Settings: name, greeting, location, currency, theme, copy data, reset work.
- A14 Navigation: sidebar, phone tab bar, More sheet, Ctrl K command finds areas, Back/Forward, unknown ?view= redirects.

## B. Looks - 12 items
- B1 Every area at desktop 1280 in light mode has no overflow or clipped text.
- B2 Every area at desktop 1280 in dark mode has no overflow or clipped text.
- B3 Every area at phone 390 in light mode: page never scrolls sideways.
- B4 Every area at phone 390 in dark mode: page never scrolls sideways.
- B5 No empty boxes: every empty list has a purpose line and an action (Tasks "Add first task", Screen time "Track your first app").
- B6 Tasks filters are hidden while there are no tasks.
- B7 One icon style across the app (lucide line icons; no mixed emoji/glyph icons except the deliberate worship emoji).
- B8 Habits and Expenses tables at 390 scroll in their own box with a visible cue.
- B9 Every heading matches the button under it (Spirituality good deed included).
- B10 Dialogs fit the screen at 390 and 1280 (no off-screen buttons).
- B11 Sign-in page looks right at 390 and 1280, light and dark.
- B12 Dark mode has no light-only colours left (no white boxes, readable text).

## C. Speed - 6 items
- C1 Lighthouse performance >= 90 on /dashboard (desktop).
- C2 Lighthouse performance >= 90 on /dashboard (mobile).
- C3 Lighthouse performance >= 90 on / (sign-in).
- C4 /dashboard loads (load event) in under 2 s on the production build locally.
- C5 Switching areas shows the new area in under 300 ms.
- C6 No layout shift above 0.1 (Lighthouse CLS) on /dashboard.

## D. Accessibility - 12 items
- D1 Every area can be used with keyboard only (Tab reaches every control, visible focus ring).
- D2 Every form field has a label (visible or aria).
- D3 No browser grey validation bubble in any form (all forms noValidate + inline error).
- D4 Error text names the field ("Enter a project name"), in every form.
- D5 After a failed submit, focus goes to the first bad field and it has aria-invalid="true".
- D6 Every dialog: role dialog, aria-modal, accessible name.
- D7 Every dialog: focus trapped, Escape closes, focus returns to the opener.
- D8 Lighthouse accessibility = 100 on /dashboard.
- D9 Lighthouse accessibility = 100 on /.
- D10 axe: zero violations on every area, light and dark.
- D11 Colour contrast passes AA in light and dark (axe color-contrast clean).
- D12 Skip link works and the page title names the open area.

## E. Errors - 8 items
- E1 Console has no errors or warnings on every area (light, dark, desktop, phone).
- E2 No hydration error on any area (Settings currency included).
- E3 Bad input in every form is handled inline (empty, negative, too long).
- E4 Broken stored data (invalid JSON) in each area shows a message and is not overwritten.
- E5 Wrong-shape stored data in each area shows a message and is not overwritten.
- E6 Unknown ?view= goes to the nearest area (screen -> screen-time) else Today, and the URL is replaced.
- E7 No failed network requests (4xx/5xx) while using the app.
- E8 Storage blocked or full shows a message, not a crash.

## F. Code - 8 items
- F1 `npm run build` passes.
- F2 `npm test` (full Playwright suite) passes, 0 failed.
- F3 `npm run typecheck` passes.
- F4 `npm run lint` passes with 0 warnings.
- F5 No dead files (task-editor, calendar-editor, habit-editor gone; nothing unused under app/).
- F6 One inline-error helper only (use-field-error.tsx); no second copy.
- F7 Code review, simplify, ponytail-review and security-review: no open finding.
- F8 CI on the PR: all checks green.
