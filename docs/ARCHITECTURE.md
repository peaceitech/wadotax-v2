# Architecture

Status: the target structure below is **proposed**. What exists today is in [PROGRESS.md](PROGRESS.md).

## Ownership

| Area                                                       | Owner           |
| ---------------------------------------------------------- | --------------- |
| Frontend, customer experience, admin portal, UI components | Developer 2     |
| Backend APIs and Azure SQL Database                        | Developer 1     |
| Authentication and authorization                           | Developer 1     |
| Business logic and automation                              | Developer 1     |
| External integrations and cloud infrastructure             | Developer 1     |
| API contracts, shared dependencies, root config            | Agreed together |

The frontend may calculate values for display, such as a checklist preview. The server's result is always authoritative.

Azure SQL is the primary operational database. Only Developer 1's backend connects to it; the frontend never does.

## Access modes

| Mode           | Who uses the screen                     | Entry point           |
| -------------- | --------------------------------------- | --------------------- |
| Staff-assisted | Staff, on behalf of 65–70% of customers | Staff workspace       |
| Guest          | Customer, without an account            | Secure temporary link |
| Registered     | Customer, with an account               | Full customer portal  |

All three work on the same customer and engagement records through the same workflow. The mode changes the screens, permitted actions and wording. It does not change the record, its ID, its status rules or its required documents. Changing a customer's mode must not create a new case.

```text
Staff workspace ─┐
Guest link ──────┼─> services layer ─> Developer 1's API ─> one set of customers,
Customer portal ─┘   (mock for now)                         engagements, documents
```

## Core concepts

- **Customer**: a person or corporation. Exists once, whatever the access mode.
- **Engagement**: one service for one customer and period, such as a Personal T1 for a tax year. Intake, documents, tasks and invoices attach to it.
- **Relationship**: links customers, such as family members, or a person and their corporation.

Customer and engagement IDs are separate. The prototype merges them into one case record, so new code must not copy its data shape.

## Business modules

Phases are a recommendation based on the staff-first rule. The owner has not confirmed them.

| Module                | Staff  | Guest   | Portal | Phase |
| --------------------- | ------ | ------- | ------ | ----- |
| Dashboard             | Yes    |         | Yes    | 1     |
| Customer 360          | Yes    |         |        | 1     |
| Customer registration | Yes    |         | Yes    | 1     |
| Dynamic intake        | Yes    | Yes     | Yes    | 1     |
| Service engagements   | Yes    | Limited | Yes    | 1     |
| Document management   | Yes    | Limited | Yes    | 1     |
| Tasks and follow-ups  | Yes    |         |        | 1     |
| Family relationships  | Yes    |         | View   | 2     |
| Corporate management  | Yes    |         | View   | 2     |
| CRA authorization     | Yes    | Limited | Yes    | 2     |
| Appointments          | Yes    | Limited | Yes    | 2     |
| Communications        | Yes    |         | Yes    | 2     |
| Invoices and payments | Yes    | Limited | Yes    | 2     |
| Guest access          | Manage | Yes     |        | 3     |
| Customer portal       | Manage |         | Yes    | 3     |
| Support tickets       | Yes    |         | Yes    | 3     |
| Bookkeeping           | Yes    |         | View   | 4     |
| Loyalty and referrals | Yes    |         | Yes    | 4     |
| Reports               | Yes    |         |        | 4     |
| User administration   | Admin  |         |        | 4     |

"Limited" means only the items a specific guest link permits.

## Folder structure

```text
src/
  app/
    layout.js             Root layout: font, global styles, metadata
    globals.css           Tailwind import, brand tokens, base styles
    (staff)/              Staff workspace and admin; shared staff layout
      dashboard/page.js
      customers/page.js
      customers/[customerId]/page.js
      engagements/[engagementId]/page.js
    (portal)/portal/      Registered customers; portal layout
    welcome/page.js       Customer landing page, for all access modes
    dev/components/       Component showcase, development only
    (guest)/guest/        Guest links; minimal layout
  components/
    ui/                   shadcn/ui components
    motion/               Reusable animated artwork
    layout/               Sidebar, top bar, page header
    shared/               Status badge, data table, empty state, form fields
  features/               One folder per module
    intake/
      components/
      schemas.js          Zod schemas
      ...
  services/               Only place that reads or writes data
  mocks/                  Fictional fixtures and mock service behaviour
  hooks/
  lib/                    Small pure helpers
tests/
  unit/                   node:test
  e2e/                    Playwright
public/brand/             Approved brand assets
```

Create folders when they are first needed, not in advance.

Dependencies run one way: `app` → `features` → `components`, with `features` → `services` → `mocks` or API.

- Route files stay thin and compose features.
- Components in `components/` know nothing about tax workflows or data sources.
- Only `services/` imports `mocks/`.
- Features used by several access modes, such as intake, live once in `features/` and take the mode as configuration.

## Next.js conventions

Checked against the documentation bundled with Next.js 16.5.2. Recheck after an upgrade.

- `params` is a promise: `await params` in Server Components, `use(params)` in Client Components.
- `middleware.js` is deprecated and renamed `proxy.js`. It affects authentication, so it is Developer 1's decision.
- `error.js` must be a Client Component. It receives `error` and `retry`.
- `forbidden.js` is experimental. Do not depend on it without agreement.
- Route groups do not appear in URLs, so two groups cannot define the same path. That is why portal and guest routes have their own `portal/` and `guest/` segments.
- Pages and layouts are Server Components by default. Add `"use client"` only to the smallest part that needs interactivity.

## Security boundaries

- Anything passed to a Client Component is visible in the browser. Pass only the fields the screen displays, never a complete customer record or list.
- Keep secrets on the server. Variables prefixed `NEXT_PUBLIC_` are public.
- Do not store customer data or tokens in `localStorage` or `sessionStorage`. The language choice is the only value stored there.
- Do not put personal information in URLs, page titles, analytics or logs.
- The prototype's role selector is a display preview and provides no protection.
