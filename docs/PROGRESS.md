# Progress

Last updated: 2026-12-16

Update this file after each completed milestone. Keep the current state accurate and add a line to the milestone log.

## Current state

The repository contains a single-page staff workspace prototype with in-memory fictional data. There is no backend, sign-in, storage, upload, payment or filing.

Checked on 2026-12-16 with Node.js 26.13.1: `npm test` passes 6 of 6 tests and `npm run build` succeeds.

### Installed

Next.js 16.5.2, React 19.3.1, Tailwind CSS 4.3.5, Base UI 1.9.0, Lucide React 1.93.0 and Lexend.

### Working in the prototype

- Work queue with status counts, search and an access mode filter
- Case drawer with profile, questions, documents and sample invoice tabs
- Intake questions that change with the service and earlier answers
- Document checklist and a calculated case status
- Preview of four staff roles (display only)
- Responsive layout and invoice printing

### Prototype limitations

- All UI is in `src/components/Workspace.jsx` (535 lines), on one route.
- `src/components/demo.mjs` mixes fixtures with workflow rules and is imported directly by the UI.
- Customer and engagement are one record.
- Tailwind is configured but unused. Unlayered element styles in `globals.css` would override shadcn/ui and Tailwind classes. See [FRONTEND.md](FRONTEND.md#styling).
- Guest and portal are only labels on a case.
- There is no form library, schema validation, loading state or error state.
- Tests cover `demo.mjs` logic only, not the interface.

## Module status

| Module                                        | Status                        |
| --------------------------------------------- | ----------------------------- |
| Dashboard                                     | Prototype (work queue counts) |
| Dynamic intake                                | Prototype                     |
| Service engagements                           | Prototype                     |
| Document management                           | Prototype (checklist only)    |
| Invoices and payments                         | Prototype (sample invoice)    |
| CRA authorization                             | Prototype (one status field)  |
| Customer registration                         | Prototype (name and contact channel) |
| Customer 360                                  | Not started                   |
| Family relationships                          | Not started                   |
| Corporate management                          | Not started                   |
| Appointments                                  | Not started                   |
| Tasks and follow-ups                          | Not started                   |
| Support tickets                               | Not started                   |
| Communications                                | Not started                   |
| Bookkeeping                                   | Not started (service type only) |
| Loyalty and referrals                         | Not started                   |
| Reports                                       | Not started                   |
| User administration                           | Not started                   |
| Customer portal                               | Not started                   |
| Guest access                                  | Not started                   |

## Missing setup

Packages:

- [ ] shadcn/ui and its supporting packages
- [ ] `react-hook-form`, `zod`, `@hookform/resolvers`
- [ ] `eslint`, `eslint-config-next`
- [ ] `prettier`
- [ ] `@playwright/test` and its browsers

Configuration:

- [ ] `jsconfig.json` with the `@/*` alias
- [ ] `components.json` with `tsx: false`
- [ ] `eslint.config.mjs`
- [ ] Prettier configuration and ignore file
- [ ] `playwright.config.js`
- [ ] `lint`, `format`, `format:check` and `test:e2e` scripts
- [ ] Full brand tokens mapped to Tailwind and shadcn/ui
- [ ] Approved logo and icons in `public/brand`

## Next step

Frontend tooling and design foundation, with no new business features:

1. Agree the dependency list with Developer 1.
2. Install and configure the items above.
3. Scope the prototype's global styles and add brand tokens.
4. Add the services and mocks layers, moving fixtures out of `src/components`.
5. Build the staff application shell and first shared components.
6. Cover the existing intake walkthrough with Playwright.

Then rebuild the staff-assisted path as separate routes: customer search and registration, engagement, intake, documents.

## Open decisions

| # | Decision                                                                 | Recommendation                              | Who         |
| - | ------------------------------------------------------------------------ | ------------------------------------------- | ----------- |
| 1 | Approve the missing dependencies                                         | Approve as listed                           | Owner, Dev 1 |
| 2 | Keep the prototype during the rebuild                                    | Keep as a reference, remove once replaced   | Owner       |
| 3 | Main button colour: yellow (prototype) or navy (website)                 | Yellow with navy text, one per view         | Owner       |
| 4 | Which logo files are approved for reuse                                  | `wadotax-logo.svg` and the footer version   | Owner       |
| 5 | Interface languages at launch                                            | English first, French-ready                 | Owner       |
| 6 | Staff roles and their permissions                                        | Start from the four prototype roles         | Owner, Dev 1 |
| 7 | Module phases in [ARCHITECTURE.md](ARCHITECTURE.md#business-modules)     | Accept as listed                            | Owner       |
| 8 | Where the API runs, and the sign-in method                               | Developer 1 to propose                      | Dev 1       |
| 9 | Fees, intake questions and document lists, which are samples for now     | Owner review before customer use            | Owner       |
| 10 | Build with webpack or Turbopack. `dev` and `build` use different bundlers | Use one for both                           | Dev 1       |

The README cites a project blueprint (pages 5 and 14–15) that is not in this repository. Intake questions and roles should be checked against it.

## Milestone log

| Date       | Milestone                                                                 |
| ---------- | ------------------------------------------------------------------------- |
| 2026-12-16 | Initial commit of the staff workspace prototype                           |
| 2026-12-16 | Project documentation and AI instructions written (not yet committed)     |
