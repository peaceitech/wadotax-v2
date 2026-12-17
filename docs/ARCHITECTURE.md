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
- **Relationship**: links two customers, such as family members.
- **Organization**: a company, with its own ID. People join it through memberships that staff verify.

A relationship or membership is only a link. It never gives access to the other record by itself.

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
| Case preparation      | Yes    |         |        | 1     |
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
    staff/                Staff workspace and admin; shared staff layout
      dashboard/page.js
      work/page.js        Any filtered list of open work
      inbox/page.js       Conversations of the whole team
      tasks/page.js       Every staff task
      appointments/page.js   The schedule, one day at a time
      start/page.js       Start a service and register a customer
      customers/page.js
      customers/[customerId]/page.js          Customer 360
      engagements/[engagementId]/page.js      One engagement, called a case
      engagements/[engagementId]/intake/page.js   Its intake
      engagements/[engagementId]/preparation/page.js   Its checks and review
      engagements/[engagementId]/signature/page.js     Its signature request
      tickets/[ticketId]/page.js   One question or CRA letter
      preparation/page.js   Cases to prepare and review
      invoices/page.js    Invoices, with new, [invoiceId] and edit below it
      payments/page.js    Every recorded payment
      documents/page.js   All documents, with lists and folders below it
      documents/[documentId]/page.js          Review of one document
      documents/folders/[engagementId]/page.js   Files of one engagement
      reports/page.js     Practice reports and CSV export
      admin/team/page.js  Staff accounts and proposed role permissions
      admin/settings/page.js   Office information and defaults
      admin/activity/page.js   Practice changes in this session
      settings/page.js    Own profile and display settings
    portal/page.js        Home of a registered customer
    portal/[section]/page.js   Actions, documents, services, more, intake,
                          sign and questions
    guest/page.js         What a guest link opens
    sign/page.js          What a signing invitation opens
    welcome/page.js       Customer landing page, for all access modes
    dev/components/       Component showcase, development only
    dev/intake/           Intake as customers see it, development only
    dev/customer/         Portal and guest links with sample sessions,
                          development only
  components/
    ui/                   shadcn/ui components
    motion/               Reusable animated artwork
    shared/               Data table, form dialog, preview drawer, page
                          sections, empty state, error notice, form fields
  features/               One folder per module
    intake/               Dynamic intake: one form for staff and customers
    staff-shell/          Sidebar, top bar, page header, navigation list
    staff-panels/         Centred forms: find a customer, help
    start-service/        Registration and the service and review steps
    dashboard/            Cards, charts and layout editing
    work-queue/           List of open work with filters
    customers/            Customer directory
    customer-360/         Customer page: header, six tabs and their forms
    engagements/          Case page and its form
    documents/            Document workspace, review, forms, and the checklist
                          shared by the two pages above
    preparation/          Queue, check cards, review and authorization
    signatures/           Request, evidence and the sample form
    tickets/              One request, and the form to record it
    billing/              Invoices, payments, the editor and the paper invoice
    inbox/                Conversations, message form and drafts
    tasks/                Task list and form, and choosing a case
    appointments/         Schedule, booking and changes
    guest-links/          Making and revoking links, for staff
    customer-access/      Portal and guest pages
    reports/              Case report, filtered charts, rows and export
    practice/             Staff administration, settings and practice activity
    profile/              Personal settings page
    staff-prototype/      The original prototype, until it is replaced
    welcome/
  services/               Only place that reads or writes data
    index.js              What staff screens import
    customer.js           What the portal and guest pages import
    source.js             The choice of provider
    prototype.js          The same services with the prototype's own records
    customer-preview.js   Limited customer sessions, for /dev/intake only
    create-services.js    The operations every provider must supply
    errors.js             ServiceError and its codes
  mocks/                  Stands in for the server
    provider.js           Mock operations and server rules
    records.js            Builds complete records from short fixtures
    permissions.js        What each role may do, as a proposal
    store.js              Records in memory
    data/                 One file of fictional records per entity
  hooks/                  useRequest, useSave, usePagedList, useListState,
                          usePreferences, useLocale
  lib/                    Pure code shared by features and mocks
    constants.js          Stable codes
    labels.js             English text for the codes
    schemas.js            Zod schemas
    dates.js              Today in Toronto, date formats, deadlines
    money.js              Cents to text and back
    preferences.js        Staff display settings kept in the browser
    workflow/             Questionnaires, intake rules, checklist, status,
                          engagement rules, contact rules and work lists
tests/
  *.mjs                   node:test
  e2e/                    Playwright
public/brand/             Approved brand assets
```

Create folders when they are first needed, not in advance.

Dependencies run one way: `app` → `features` → `components`, with `features` → `services` → `mocks` or API.

- Route files stay thin and compose features.
- Components in `components/` know nothing about tax workflows or data sources.
- Only `services/` imports `mocks/`. Tests may import both.
- `lib/` imports nothing from the other folders. Workflow rules and schemas live there because both screens and the mock server need them.
- Features used by several access modes, such as intake, live once in `features/` and take the mode as configuration.

## Services and providers

```text
screen ─> useRequest ─> services (one interface, one error type) ─> provider
                                                                     ├─ mock (now)
                                                                     └─ API (later)
```

- Screens import functions such as `engagements.list()` from `@/services`. They cannot tell which provider answers.
- A provider is an object with the operations listed in `create-services.js`. Each takes `(input, { signal })` and returns a promise.
- The provider validates, calculates status and checks versions, as the server will. Forms may validate first with the same schemas, to help the user.
- `services/source.js` selects the provider. An unknown provider or missing operation fails with `not_configured`. Nothing falls back to fictional data.
- The mock provider is loaded on demand, in the browser. Never call it from server code: its records would be shared by all visitors.

To connect the API: write `src/services/api-provider.js`, which turns each operation into a request and each failure into a `ServiceError`. Register it in `services/source.js` and change `source`. If the agreed API differs from the proposal, convert the shapes in that file, not in the screens.

### Staff workspace

- `StaffShell` loads the current person and the dashboard summary once and shares them through `useStaff()`. The menu, cards and alerts therefore show the same counts.
- `refresh()` from `useStaff()` reloads every list and count after a change.
- `lib/workflow/work-queue.js` holds the only definition of each work list. Counts and lists both use it, so they cannot disagree. The server must apply the same rules.
- `/staff/work` takes `view`, `service` and `accessMode` from the address. These are codes only. Search text and names never go in the address.
- A customer and a case each have one page, at `/staff/customers/{id}` and `/staff/engagements/{id}`. Search, the directory, the dashboard and alerts all link to them, for every access mode.
- `/staff/start` takes `service` and `existing` from the address, as codes only. The service and review steps are one component, `ServiceDialog`. Customer 360 opens it with `openPanel({ kind: "start", customerId })`.
- Shared forms open with `openPanel({ kind, … })`. They have no address of their own.
- `can(permission)` from `useStaff()` decides whether to offer an action. The provider checks the same permission again, as the server must.
- The intake of a case is at `/staff/engagements/{id}/intake`, from its first question to its submission. `intakeHref` is the only link to it.
- `previewRole` from `@/services` changes the demonstration role. Only the mock provider has it.
- `lib/workflow/contact.js` holds the only rule for whether a customer may be contacted on a channel.
- The staff workspace and the prototype keep separate fictional records. A change in one does not appear in the other.

### Dynamic intake

- `lib/workflow/questionnaires.js` holds the questions and document rules of each service. Only the mock server imports it, because the server will own them. `lib/workflow/intake.js` holds the rules that work for any definition, shared by the form and the server.
- `IntakeForm` in `features/intake` serves every access mode. `audience` changes a few words. It receives its services and the page around it, so it knows nothing about staff pages.
- `draft-store.js` saves one case at a time, outside React. A save that is still running when the page closes finishes, and can reach only its own case. Answers stay in memory.
- The document list on screen is calculated from the same rules as the server's. The server's list decides after saving.
- On desktop the sidebar shows the intake steps instead of the menu, through `sidebarSlot` in the staff context.

### Documents

- Every document operation is keyed by engagement and requirement. No screen or service matches a document by name, sender or file name.
- `lib/workflow/document-files.js` holds the only definition of each list and of a requirement's status. The status is calculated from the documents and never stored.
- `mocks/document-operations.js` holds the server rules for documents. Staff arrivals and customer uploads use the same path.
- `/staff/documents` takes `view` from the address, as a code. `documentHref` and `folderHref` are the only links to a document and a folder.
- Receiving and requesting are shared forms: `openPanel({ kind: "receive-document" | "request-documents", engagementId })`.

### Preparation and billing

- `lib/workflow/preparation-checks.js` derives the checks of a case. Only the mock server imports it, like the questionnaires. `lib/workflow/preparation.js` holds the states and lists, shared by screens and server.
- A preparation stores decisions, not checks. Each decision carries the stamp of its evidence, and `mocks/preparation-operations.js` compares the two on every read.
- `mayReview` and `reviewers` come from the server. A screen never works out who may approve.
- `previewPerson` from `@/services` continues as a colleague, to show a review. Only the mock provider has it.
- `lib/workflow/billing.js` holds the only arithmetic and status rules of an invoice. The live preview and the mock server both use it.
- `Paper` in `features/billing` is the invoice on screen, in the preview and in print.
- `mocks/billing-operations.js` cannot reach the stage, the preparation or the filing of a case, and `mocks/preparation-operations.js` cannot reach billing. Keep it that way.
- The prototype keeps its own, older invoice shape (`createSampleInvoice`).

### Inbox, tasks and appointments

- A conversation is not a record. `mocks/conversation-operations.js` reads it from the activity and stores only how far the team has read.
- `MessageForm` writes every message, call and note, in the inbox and in Customer 360.
- `followUps` is the only store of tasks. `mocks/task-operations.js` owns it, and the intake, preparation, document and appointment operations add and close tasks through it. Do not give a module its own tasks.
- `lib/workflow/tasks.js` holds what a task belongs to, who may complete it, and its lists. `getTaskHref` is the only link to the work behind it.
- `lib/workflow/appointments.js` holds the opening hours. Times are Toronto times on screen and instants in storage, through `toInstant`.
- An appointment finds its preparation task by `appointmentId`, never by its text.
- Shared forms: `openPanel({ kind: "task" | "appointment", customer, openWork, engagementId })`, `"manage-appointment"` and `"guest-link"`.

### Customer relationships and practice management

- The Relationships tab of Customer 360 uses the existing directory picker. `mocks/relationship-operations.js` projects one family link from either side. The same membership appears on the person and the organization. Its proof must still match on each use. Only company service authority can satisfy the existing checks for starting or accessing company work.
- `mocks/report-operations.js` selects engagements by opening date in the practice zone. It reads allocated cents from billing and uses the same filtered cases for both charts, pagination and export. The dashboard charts still link to work lists on the dashboard.
- `mocks/practice-operations.js` uses the staff records, office settings and practice events in the shared in-memory store. Role preview still selects a fixed permission set. Suspension leaves earlier assignments in place.
- The practice log is separate from customer conversations and document activity. No event is editable. Only the proposed server can enforce retention, session revocation and authorization.

### Signatures, released copies and questions

- `lib/workflow/signatures.js`, `delivery.js` and `tickets.js` hold the rules. The mock server calculates each state on reading, so an old record never looks current.
- `mocks/signature-operations.js` authorizes a return only through `recordSignature` of the preparation. There is no second authorization record.
- `mocks/delivery-operations.js` lists what may be released. A screen never chooses from all documents.
- A ticket's notes and events are removed in the mock server, before the customer's answer is built.
- `SignDocument` is the one signing screen, for the portal and the invitation. `SecretLink` shows a one-time address for both kinds of links.
- Their tasks are normal `followUps`, found by `signatureId` or `ticketId`.

### Portal and guest pages

- `PortalPage` shows every section from one answer, `access.getHome`. `PortalProvider` keeps the last answer while the customer changes section. Short steps are in `portal-dialogs.jsx`.
- `lib/workflow/customer-actions.js` is the only rule for what a customer has to do. The portal and Customer 360 use it. Do not count or sort actions in a component.
- `CustomerThemeButton` sets the theme of these pages. It does not read or change the staff choice.
- These pages import `services/customer.js` only, never the staff services. No operation there takes a customer ID.
- `mocks/customer-access-operations.js` builds the answers for customers field by field. Never pass on a staff record.
- `/portal` and `/guest` have no sample session. Only `/dev/customer` can open one, with `previewPortal`. Its "Sample situations" use `previewScenario`, which only the mock provider has.
- `CustomerIntake` shows the shared intake to customers, in the portal and at `/dev/intake`.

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
- Do not store customer data or tokens in `localStorage` or `sessionStorage`. Only two things are stored there: the language choice, and staff display preferences (theme, list length, alert indicator and dashboard layout).
- Do not put personal information in URLs, page titles, analytics or logs.
- The prototype's role selector is a display preview and provides no protection.
