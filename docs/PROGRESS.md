# Progress

Last updated: 2026-12-16

Update this file after each completed milestone. Keep the current state accurate and add a line to the milestone log.

## Current state

The frontend foundation is in place: tooling, brand design system, reusable components and a development-only showcase at `/dev/components`. Step 9, customer registration and service creation, is built and waits for the owner's review. It is not committed. The work is on the branch `feature/frontend-data-layer`. The product screens are the staff workspace at `/staff/dashboard`, the customer welcome page at `/welcome`, and the original staff prototype at `/`. All use in-memory fictional data. There is no backend, sign-in, storage, upload, payment or filing.

Checked on 2026-12-16 with Node.js 26.13.1: 77 of 77 unit and integration tests, 362 of 362 applicable browser tests in Chromium (13 more are skipped where they do not apply to the device), formatting and the production build pass. ESLint reports no errors or warnings.

### Foundation

- shadcn/ui on Base UI, React Hook Form, Zod, ESLint 10, Prettier and Playwright, all configured
- `@/*` import alias
- Brand and semantic tokens in `src/app/globals.css`
- Components in `src/components/ui`: alert, badge, button, card, checkbox, dialog, dropdown menu, input, label, popover, select, separator, sheet, skeleton, spinner, table, tabs, textarea and tooltip
- Shared components in `src/components/shared`: data table with mobile cards, record page sections, form dialog, preview drawer, pager, identity, search input, empty state, and card and form skeletons
- Logos and browser icons copied unchanged from the website

### Data and services

- Service layer in `src/services` with a replaceable provider and one error type
- Mock provider in `src/mocks` with separate customers, engagements, intake submissions, document requirements, documents, invoices and staff users
- One customer can have several engagements across services and years
- Registered, guest and staff-assisted customers use the same operations and status rules
- Workflow rules, Zod schemas, codes and labels in `src/lib`
- `useRequest` for loading, empty, success and error states
- The staff prototype now runs on these services, with the same appearance

See [ARCHITECTURE.md](ARCHITECTURE.md#services-and-providers).

### Staff workspace

Built to the approved Dashboard V3 design, at desktop, tablet and mobile sizes:

- Shell: navy sidebar with one open section at a time, icon-only mode, drawer on small screens, customer search with Ctrl+K, priority alerts, and light and dark themes
- Dashboard: four summary cards, trend over 7, 14 or 30 days, work by service, work by access mode, and the work queue. Every number opens the list it counts
- Customize: reorder cards and sections by dragging, touch, buttons or keyboard, and hide charts. The layout is saved in the browser
- Work lists at `/staff/work`: search, sorting, filters, pages, and All work, My tasks and Due today. Urgent work comes first, then the earliest deadline
- Settings at `/staff/settings`: photo, display name, work phone, appearance, list length and alert indicator. Email and role are read-only
- Role preview in Help, marked as a demonstration. Each role sees only the actions it is allowed

### Start service and registration

Built to the approved Start service design:

- One flow in three steps: customer, service and review. It has its own page at `/staff/start`, and opens at the service step over Customer 360
- Returning customers are found by name, ID, phone or email and skip registration
- New customers need a name, language, preferred contact and one address. A phone alone is enough, and no account is needed
- Staff-assisted is the default. Guest link and registered portal use the same steps and create no link or account
- Possible matches are shown masked. Staff choose one or confirm that this is someone else. The check runs again when saving
- One T1 for each customer and year, filed or not. The existing case is offered instead
- A T2 needs a company with verified authority and its own fiscal dates. GST/HST and bookkeeping can be for the person or their company
- Nothing is saved before the review is confirmed. If only the service fails, a retry uses the customer already saved

### Customer directory and Customer 360

Built to the approved Customer 360 V2 design:

- Directory at `/staff/customers`: search by name, ID, phone or email, filters for access, language and type, pages, and masked contact details. Going back keeps the search and page
- One page for each customer at `/staff/customers/{id}`, the same for staff-assisted, guest and registered customers
- Sticky header with name, ID, language, contact restrictions, CRA access and common actions. The next step, its owner and deadline come first
- Six tabs: Overview, Services, Documents, Messages, Billing and Relationships
- Notes, language, preferred contact and access mode edited in place. WhatsApp and SMS conversations, calls, emails, file requests and follow-ups are recorded, but nothing is sent
- Contact is blocked when it is restricted, or when the recipient is not verified or has not agreed to that channel
- Case page at `/staff/engagements/{id}`: progress, owner, deadline, priority, period, documents, notes and activity. Finished cases are read-only

Limits: the signed-in person and role are a demonstration, the trend history is invented, and everything except display preferences resets on refresh.

These need a later module and are not in the menu, so that no menu item leads nowhere:

| Destination                                          | Module it waits for        |
| ---------------------------------------------------- | -------------------------- |
| Intake questions on the case page                    | Dynamic intake             |
| Uploading and opening files                          | Document management        |
| Editing a customer's name, phone and email           | Customer registration      |
| Message centre, sending and notifications            | Communications             |
| Adding and editing tickets, family and company links | The modules of those names |
| List of every follow-up                              | Tasks and follow-ups       |
| Appointments, invoices, reports and user admin       | The modules of those names |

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

- It is in `src/features/staff-prototype`, on one route, with its own stylesheet instead of the shared components.
- It edits a customer, engagement, intake and documents together as one "case". `case-records.js` joins and saves the separate records. New screens must not copy this shape.
- It loads the whole queue and filters in the browser. Real screens should use the list filters.
- The role selector only changes the display.

## Module status

| Module                | Status                                        |
| --------------------- | --------------------------------------------- |
| Dashboard             | Built on fictional data                       |
| Dynamic intake        | Prototype                                     |
| Service engagements   | Started (work lists and case page)            |
| Document management   | Started (checklist, review and file requests) |
| Invoices and payments | Started (list only)                           |
| CRA authorization     | Started (status only)                         |
| Customer registration | Built for staff on fictional data, in review  |
| Customer 360          | Built on fictional data                       |
| Family relationships  | Started (view only)                           |
| Corporate management  | Started (view only)                           |
| Appointments          | Not started                                   |
| Tasks and follow-ups  | Started (follow-ups for a customer)           |
| Support tickets       | Started (view only)                           |
| Communications        | Started (demonstration, nothing is sent)      |
| Bookkeeping           | Not started (service type only)               |
| Loyalty and referrals | Started (view only)                           |
| Reports               | Not started                                   |
| User administration   | Not started                                   |
| Customer portal       | Welcome page only                             |
| Guest access          | Welcome page only                             |

## Next step

1. Owner review of Step 9.
2. Add dynamic intake to the case page.
3. Agree the open contract questions with Developer 1.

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
- WadoTax Dashboard V3 as the visual reference for the staff workspace
- WadoTax Customer 360 V2 as the reference for customer and case pages, with the [interaction map](FRONTEND.md#interaction-map)
- One original T1 per customer and tax year. Self-employment and rideshare belong in that T1
- A T2 belongs to a corporation and its fiscal period
- GST/HST and bookkeeping belong to a reporting or service period
- A customer may have several CRA letters and forms
- Sample prices and intake requirements stay provisional
- `package.json` is not changed to `"type": "module"` for now

## Open decisions

| #   | Decision                                                                  | Recommendation                                             | Who          |
| --- | ------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------ |
| 2   | Keep the prototype during the rebuild                                     | Keep as a reference, remove once replaced                  | Owner        |
| 5   | Which languages follow English, and when                                  | French first                                               | Owner        |
| 6   | Staff roles and their permissions                                         | Start from the four prototype roles                        | Owner, Dev 1 |
| 7   | Module phases in [ARCHITECTURE.md](ARCHITECTURE.md#business-modules)      | Accept as listed                                           | Owner        |
| 8   | Where the API runs, and the sign-in method                                | Developer 1 to propose                                     | Dev 1        |
| 9   | Fees, intake questions and document lists, which are samples for now      | Owner review before customer use                           | Owner        |
| 10  | Build with webpack or Turbopack. `dev` and `build` use different bundlers | Use one for both                                           | Dev 1        |
| 11  | Wording of the French welcome page                                        | Review by a French speaker                                 | Owner        |
| 13  | Public address of the welcome page, and whether `/` should open it        | Decide with sign-in                                        | Owner, Dev 1 |
| 14  | Reuse terms for the source the welcome illustration was adapted from      | Confirm before public launch                               | Owner        |
| 15  | Assumptions in the mock server, listed in API-CONTRACT.md                 | Review together before API work                            | Dev 1        |
| 18  | How to record an adjustment to a T1 that was already filed                | A linked engagement of its own type                        | Owner, Dev 1 |
| 19  | Who may start, reassign or mark work urgent                               | Proposed permissions in API-CONTRACT.md                    | Owner, Dev 1 |
| 20  | Statuses for preparation, approval and filing                             | Proposed progression in API-CONTRACT.md                    | Owner, Dev 1 |
| 21  | Whether the staff workspace replaces the prototype at `/`                 | After sign-in and acceptance testing                       | Owner, Dev 1 |
| 22  | Who confirms a fiscal or reporting period                                 | Staff enter it, a tax lead or authorized preparer confirms | Owner, Dev 1 |
| 23  | How a customer's phone, email and consent are verified and recorded       | Decide before any message is sent                          | Owner, Dev 1 |
| 24  | What staff see about a linked family member or company                    | Name and link only, unless authorized                      | Owner, Dev 1 |
| 25  | Whether reception may record paper documents as received                  | Stay blocked for now. Later "received, pending review"     | Owner        |
| 26  | Who may act for a company, and who verifies it                            | Directors first, verified by a supervisor                  | Owner, Dev 1 |
| 27  | Whether "Appointment" and "Referral" become contact channels              | Keep them separate: a visit type and a source              | Owner, Dev 1 |

The project blueprint is confidential and is kept in `docs/reference/`, which Git ignores. Sample intake questions still need an owner review against it.

## Milestone log

| Date       | Milestone                                                               |
| ---------- | ----------------------------------------------------------------------- |
| 2026-12-16 | Initial commit of the staff workspace prototype                         |
| 2026-12-16 | Project documentation and AI instructions written                       |
| 2026-12-16 | Step 5: frontend foundation and branding                                |
| 2026-12-16 | Step 5.1: refined buttons, tables, tabs and loading states              |
| 2026-12-16 | Step 5.2: customer welcome page                                         |
| 2026-12-16 | Step 5.3: language preference saved and frontend work committed locally |
| 2026-12-16 | Step 6: frontend data and service layer                                 |
| 2026-12-16 | Step 7: staff workspace and dashboard                                   |
| 2026-12-16 | Step 8: customer directory, Customer 360 and case page                  |
| 2026-12-16 | Step 9: customer registration and service creation, ready for review    |
