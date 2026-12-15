# Mizan

A personal planner for tasks, habits, money, debt, fitness and weekly reviews. Everything is saved to your account, so it is the same on every device.

![The Today screen](docs/progress/screenshots/2026-12-10/live/today-1440.png)

## What it does

- **Plan:** Today, Week planner, Calendar, Tasks (with repeating tasks) and Habits.
- **Life areas:** Work and projects, Fitness and energy, Spirituality, Screen time.
- **Money:** Expenses and Debt.
- **Reflect:** a weekly review and settings, with light and dark themes.
- **Accounts:** email and password sign-in, password reset by email, and account deletion.

## Built with

Next.js 16, React 19 and TypeScript; Better Auth for accounts; MongoDB (Atlas in production); Gmail SMTP for reset emails. Hosted on Vercel.

## Run it locally

You need Node.js 26 (the version the live site and CI use; 22 or newer works) and a MongoDB database (a local one or a free Atlas cluster).

```bash
npm ci
cp .env.example .env.local   # then fill in the values; never commit .env.local
npm run dev                  # http://127.0.0.1:35561
```

`.env.example` explains every setting. Password reset is offered only when the Gmail settings are filled in.

## Checks

```bash
npm run format:check   # Prettier
npm run lint           # ESLint
npm run typecheck      # TypeScript
npm run test:unit      # fast logic tests (tests/unit)
npm run build
npm test               # Playwright browser tests; needs MONGODB_URI (uses the mizan_test database)
```

CI runs all of these on every pull request.

## Docs

- [docs/DEPLOY.md](docs/DEPLOY.md): putting Mizan online with Vercel and MongoDB Atlas.
- [docs/progress/](docs/progress/): roadmap, progress, changelog, bug log and notes for the next session.
- [DESIGN.md](DESIGN.md): the design system.
- [AGENTS.md](AGENTS.md): the development workflow.

## Licence

All rights reserved. The code is public to read, but no licence is granted to copy, change or reuse it.
