# Progress

Last updated: 2026-12-16

Update this file after each completed milestone. Keep the current state accurate and add a line to the milestone log.

## Current state

The frontend foundation is in place: tooling, brand design system, reusable components and a development-only showcase at `/dev/components`. There are two product screens: the customer welcome page at `/welcome`, and the single-page staff prototype at `/` with in-memory fictional data. There is no backend, sign-in, storage, upload, payment or filing.

Checked on 2026-12-16 with Node.js 26.13.1: 6 of 6 unit tests, 92 of 92 applicable browser tests (7 more are skipped where they do not apply to the device), formatting and the production build pass. ESLint reports no errors and two warnings in the prototype.

### Foundation

- shadcn/ui on Base UI, React Hook Form, Zod, ESLint 10, Prettier and Playwright, all configured
- `@/*` import alias
- Brand and semantic tokens in `src/app/globals.css`
- Components in `src/components/ui`: alert, badge, button, card, checkbox, dialog, dropdown menu, input, label, select, separator, sheet, skeleton, spinner, table, tabs, textarea and tooltip
- Shared components in `src/components/shared`: data table with mobile cards, identity, search input, empty state, and card and form skeletons
- Logos and browser icons copied unchanged from the website

### Welcome page

The approved customer landing page, in English and French, with no backend behind it:

- Three ways in: Talk to our team (staff-assisted, the only yellow action), Send documents (guest) and, in the header, Sign in (registered). Check status is also available.
- Interactive five-step filing guide with hover, tap and keyboard support
- Send documents, Check status and Sign in open a panel with contact links. Real uploads, status links and sign-in wait for Developer 1. See [API-CONTRACT.md](API-CONTRACT.md#welcome-page-proposed).
- The language choice is remembered in the browser. A returning French customer may briefly see English, because the server does not know the choice.
- Nothing links to `/welcome` yet, and `/` still opens the staff prototype.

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
- It uses its own scoped stylesheet, `src/components/workspace.css`, not the new components.
- Guest and portal are only labels on a case.
- It has no schema validation, loading state or error state.
- ESLint warns about one `useEffect` dependency list. It was left alone to preserve behaviour.

## Module status

| Module                | Status                               |
| --------------------- | ------------------------------------ |
| Dashboard             | Prototype (work queue counts)        |
| Dynamic intake        | Prototype                            |
| Service engagements   | Prototype                            |
| Document management   | Prototype (checklist only)           |
| Invoices and payments | Prototype (sample invoice)           |
| CRA authorization     | Prototype (one status field)         |
| Customer registration | Prototype (name and contact channel) |
| Customer 360          | Not started                          |
| Family relationships  | Not started                          |
| Corporate management  | Not started                          |
| Appointments          | Not started                          |
| Tasks and follow-ups  | Not started                          |
| Support tickets       | Not started                          |
| Communications        | Not started                          |
| Bookkeeping           | Not started (service type only)      |
| Loyalty and referrals | Not started                          |
| Reports               | Not started                          |
| User administration   | Not started                          |
| Customer portal       | Welcome page only                    |
| Guest access          | Welcome page only                    |

## Next step

1. Build the staff application shell: sidebar, top bar and page header, using the approved logo.
2. Add the `services` and `mocks` layers, with separate customer and engagement records as proposed in [API-CONTRACT.md](API-CONTRACT.md).
3. Rebuild the staff-assisted path as separate routes: customer search and registration, engagement, intake, documents.

The existing `demo.mjs` stays with the prototype until it is replaced.

## Confirmed decisions

Confirmed by the owner on 2026-12-16:

- JavaScript, Next.js App Router, Tailwind CSS v4
- shadcn/ui on Base UI, matching the website
- English first, with a multilingual-ready architecture
- Azure SQL as the primary operational database
- Staff-assisted workflow as the highest priority
- Yellow primary action buttons with navy text
- The office address is written "Suite 300". The website footer still says "Unit 300"
- The `WadoTax_Welcome` design as the visual direction for the customer landing page
- Reuse of the website's two logos and browser icons

## Open decisions

| #   | Decision                                                                  | Recommendation                            | Who          |
| --- | ------------------------------------------------------------------------- | ----------------------------------------- | ------------ |
| 2   | Keep the prototype during the rebuild                                     | Keep as a reference, remove once replaced | Owner        |
| 5   | Which languages follow English, and when                                  | French first                              | Owner        |
| 6   | Staff roles and their permissions                                         | Start from the four prototype roles       | Owner, Dev 1 |
| 7   | Module phases in [ARCHITECTURE.md](ARCHITECTURE.md#business-modules)      | Accept as listed                          | Owner        |
| 8   | Where the API runs, and the sign-in method                                | Developer 1 to propose                    | Dev 1        |
| 9   | Fees, intake questions and document lists, which are samples for now      | Owner review before customer use          | Owner        |
| 10  | Build with webpack or Turbopack. `dev` and `build` use different bundlers | Use one for both                          | Dev 1        |
| 11  | Wording of the French welcome page                                        | Review by a French speaker                | Owner        |
| 13  | Public address of the welcome page, and whether `/` should open it        | Decide with sign-in                       | Owner, Dev 1 |
| 14  | Reuse terms for the source the welcome illustration was adapted from      | Confirm before public launch              | Owner        |

The README cites a project blueprint (pages 5 and 14–15) that is not in this repository. Intake questions and roles should be checked against it.

## Milestone log

| Date       | Milestone                                                               |
| ---------- | ----------------------------------------------------------------------- |
| 2026-12-16 | Initial commit of the staff workspace prototype                         |
| 2026-12-16 | Project documentation and AI instructions written                       |
| 2026-12-16 | Step 5: frontend foundation and branding                                |
| 2026-12-16 | Step 5.1: refined buttons, tables, tabs and loading states              |
| 2026-12-16 | Step 5.2: customer welcome page                                         |
| 2026-12-16 | Step 5.3: language preference saved and frontend work committed locally |
