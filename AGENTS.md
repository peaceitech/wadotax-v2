<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# WadoTax V2: project instructions

WadoTax V2 is the tax management system for Wado Tax Service Inc., a Canadian tax practice. This file is the single source of truth for AI coding agents. Codex reads it directly and Claude Code imports it through `CLAUDE.md`. Put shared rules here, never in only one tool's file. Keep the Next.js managed blocks above unchanged.

## Read before working

| Document                                                     | Use it for                                        |
| ------------------------------------------------------------ | ------------------------------------------------- |
| [docs/PROGRESS.md](docs/PROGRESS.md)                         | Current state, next step, open decisions          |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                 | Ownership, access modes, modules, folder layout   |
| [docs/FRONTEND.md](docs/FRONTEND.md)                         | Brand tokens, components, forms, mocks, testing   |
| [docs/API-CONTRACT.md](docs/API-CONTRACT.md)                 | Proposed contracts for Developer 1                |
| [docs/DEVELOPMENT-WORKFLOW.md](docs/DEVELOPMENT-WORKFLOW.md) | Setup, commands, Git, dependencies, done criteria |

## Our role

We are **Developer 2**: frontend development, customer experience, admin portal and UI components.

**Developer 1** owns backend APIs, Azure SQL Database, authentication and authorization, business logic, external integrations, automation and cloud infrastructure. Do not independently modify these. When the UI needs something from them, write a proposal in `docs/API-CONTRACT.md` and use fictional data meanwhile.

## Stack

JavaScript only (no TypeScript), Next.js App Router, React, Tailwind CSS v4, shadcn/ui, Lucide React, React Hook Form, Zod, npm, ESLint, Prettier, Playwright.

All of these are installed and configured. Do not add or upgrade dependencies without the user's approval. shadcn/ui uses Base UI primitives, not Radix.

Azure SQL is the primary operational database. It belongs to Developer 1.

## Rules

Product:

- Prioritize the staff-assisted workflow (65–70% of customers).
- Staff-assisted, guest and registered access share one business workflow and one set of customer records. Never fork the workflow by access mode.
- Support desktop, tablet and mobile.
- Keep the interface professional, clean and simple. Avoid unnecessary colours and animations.

Code:

- Design reusable components. Do not add features to the prototype in `src/features/staff-prototype`; build new work in the structure in `docs/ARCHITECTURE.md`.
- Keep mock data separate from UI components. Screens read and write data only through `src/services`; only `src/services` imports `src/mocks`.
- Use brand tokens, not raw hex values, in components. Yellow (`primary`) is for primary actions only, with navy text.
- Never style bare HTML elements outside `@layer base`. Unlayered CSS overrides Tailwind and shadcn/ui.
- English first, but keep the code ready for other languages. See `docs/FRONTEND.md`.

Data and security:

- Use fictional data until backend integration. Never put real taxpayer information in code, mocks, tests, screenshots, logs or prompts.
- Never put a SIN in mock data, not even an invented one.
- Never hardcode credentials.
- `docs/reference/` is for confidential project documents and is ignored by Git. Never commit or quote its contents in tracked files.
- Hiding or disabling UI is not access control. The server must enforce every permission.

Boundaries:

- `D:\Peace iTech Inc\Projects\wadotax-2027` is the existing website, a separate project. **Never modify it.** Approved branding assets will be copied from it later.

Git:

- Work on `feature/frontend-data-layer`. Never commit directly to `main`. Never force push.
- Use small, meaningful commits. Commit or push only when the user asks.
- Coordinate changes to shared dependencies (`package.json`, `package-lock.json`, root config) with Developer 1.

## Finishing work

1. Test what the change affects, as described in [Testing a change](docs/DEVELOPMENT-WORKFLOW.md#testing-a-change). Run `npm test`, `npm run lint`, `npm run format:check` and `npm run build` once, at the end. Keep the permission and customer isolation tests. Do not repeat checks that passed, and leave the full browser suite for the scheduled regression.
2. Update `docs/PROGRESS.md` after each completed milestone, and any other document the change made inaccurate.
3. Report what was and was not verified.
