# Progress

Last updated: 2026-12-17

Update this file after each completed milestone. Keep the current state accurate and add a line to the milestone log.

## Current state

The frontend foundation is in place: tooling, brand design system, reusable components and a development-only showcase at `/dev/components`. Steps 5 to 11 are committed locally; Step 11, document management, is `a4833ea`. Steps 12 and 13, case preparation and invoicing, are accepted and committed as `8eda674`. Steps 14 to 17, the inbox, the portal and guest links, and tasks and appointments, are accepted and committed as `f755caa`. Steps 18 to 20, relationships, practice reports and administration, are committed as `2a08402`. Steps 21 to 25, one integration pass over these screens, are committed after them. The work is on the branch `feature/frontend-data-layer`, and nothing is pushed. The product screens are the staff workspace at `/staff/dashboard`, the customer portal at `/portal`, guest links at `/guest`, the welcome page at `/welcome`, and the original staff prototype at `/`. All use in-memory fictional data. There is no backend, sign-in, storage, upload, payment or filing.

The scheduled full browser regression ran on 2026-12-17 after Step 12, at three screen sizes: 517 passed and 2 failed, for one cause in the new workspace, which was fixed and passed again. Later steps were checked with targeted tests. For Steps 14 to 17 these are their own browser tests on desktop and phone, with one walkthrough from a note to a cancelled visit, and the customer, staff, intake, preparation and document tests on desktop. Their tablet and dark theme checks followed with Steps 18 to 20. Those steps have their own browser tests at three sizes, and the customer, staff, start, preparation and connected-work tests ran again on desktop. Steps 21 to 25 add `journey.spec.js`, a staff-assisted customer from the phone call to a partial payment. It passes at three sizes. `filing-journey.spec.js` takes one case from the phone call to Ready to file, on desktop and phone. All 184 unit and integration tests, lint and the build pass. The next full regression, at three sizes, is due before the branch is merged.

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
- Work lists at `/staff/work`: search, sorting, filters, pages, and All work, My cases and Due today. My cases was called My tasks, and keeps its address. Urgent work comes first, then the earliest deadline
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

### Dynamic intake

Built to the approved intake design, at `/staff/engagements/{id}/intake`:

- Five steps for every service: details, situation, activity, documents and review. The case page, Customer 360 and the end of Start service lead to it as Start intake, Continue intake or View submission
- Questions for all six services that change with the answers, the year, and whether the customer is new or returning. The last T1 is shown as a suggestion and never filled in
- The document checklist follows the answers. Files already received stay
- Every question accepts "I'm not sure". It becomes a follow-up for staff, with the question and not the answer
- Answers save by themselves. A failed save keeps them and can be repeated. Leaving the page saves first, and a newer version is never overwritten
- A submission is confirmed, sent once and then read-only. Staff can correct it, and every version is kept
- Guests and portal customers will use the same form. `/dev/intake` shows this in development, with limited sessions: guest, portal and upload-only

Intake limits:

| Limit                                                | Waits for                           |
| ---------------------------------------------------- | ----------------------------------- |
| Drafts and submissions reset on refresh              | The API                             |
| Guest links, the portal and uploads are not real     | Developer 1                         |
| Questions and document lists are samples             | Owner review                        |
| Changed contact details and addresses are only noted | Editing a customer's name and phone |
| CRA deadlines and periods need a separate check      | Staff, on the case page             |
| Intake is in English only                            | Choice of languages                 |

### Document management

Built to the approved documents design, at `/staff/documents`:

- One workspace for every source: search, source filter, sorting, list or grid, and cards on phones. Needs review, Unmatched, Missing items and Verified each open the list they count
- A folder for each case, so two years or services of one customer never mix
- Paper: pages, location, person and time are recorded first. The scan is added to the same record and must have as many pages. Receiving is not verifying
- WhatsApp, email, portal and guest arrivals are simulated. An unknown sender stays in Unmatched, outside every customer record, until a person links the file
- Review on its own page, with the document beside its case. Verifying needs a confirmation, and rejecting needs a reason
- A rejected file stays on record. Its item is missing again only when no other file answers it
- Unsupported files go on hold, with no preview and no way to approve them
- Missing items, replacements, requests with their channel, and an activity log with actor, reason and time
- The case page, Customer 360 and the intake checklist use the same files and statuses
- `/dev/intake?view=upload` and `?view=portal-upload` show what a customer sees: only the requested items

Document limits:

| Limit                                                     | Waits for      |
| --------------------------------------------------------- | -------------- |
| No real file is chosen, opened, scanned or stored         | Developer 1    |
| Requests are logged, and no link or message is sent       | Developer 1    |
| "On hold" depends only on the sample type, not on a scan  | Developer 1    |
| Reception sees the lists but cannot record paper receipts | Owner decision |
| Records reset on refresh                                  | The API        |

### Case preparation and review

Built to the approved preparation design, at `/staff/preparation` and `/staff/engagements/{id}/preparation`:

- A queue of cases that are ready, in preparation, in review or approved, with search and stages
- Checks derived from the service, the company, the period, the intake and the documents of each case. The whole checklist is always visible
- A card for each check, with the question in front and the evidence behind. Turning the card decides nothing. It also works with the keyboard alone and with reduced motion
- A check cannot be confirmed while a document is not verified or an answer is uncertain
- "Needs correction" and "Follow up" need a reason, an owner and a date, and become a task. Confirming one later needs an explanation
- Every decision keeps its evidence. If a document or answer changes, only the affected checks reopen, and an earlier approval no longer counts
- Review by a chosen colleague. Nobody can approve work they prepared, attached or submitted
- Customer authorization for one revision, recorded with how and when it was given. A request is not an approval
- Ready to file, filed and completed are separate facts. Nothing is sent to the CRA
- The case page, the next step in Customer 360 and the customer's history show the same state

### Invoices and payments

Built to the approved billing design, at `/staff/invoices` and `/staff/payments`:

- Invoiced, received, outstanding and overdue amounts. Drafts are never counted
- Search, status filter, sorting, pages and row count, with cards on phones and a text summary to download
- New invoice with a live preview: several items, tax added, included or none, and a warning when the case already has a draft
- Drafts can be incomplete and changed. An issued invoice keeps its names, items and tax, and never changes
- Partial and full payments, never above the balance. The same reference, a repeated request or an older version cannot record money twice
- A branded invoice that prints alone, without the workspace around it
- Amounts are whole cents everywhere
- Invoices and payments on the case page, in preparation and in Customer 360. They never change the stage, review or filing of a case

Limits of both:

| Limit                                                          | Waits for            |
| -------------------------------------------------------------- | -------------------- |
| Check lists and the working file are samples                   | Owner, tax lead      |
| "Continue as" a colleague and sample authorization are demos   | Sign-in, Developer 1 |
| No authorization form is stored, and nothing is filed          | Developer 1          |
| Prices, the 13% tax and invoice numbers are samples            | Owner                |
| Invoices are not sent, and no payment is processed             | Developer 1          |
| No refunds, credit notes, cancelled invoices or wrong payments | Owner decision       |
| A payment belongs to one invoice                               | Owner decision       |
| Records reset on refresh                                       | The API              |

### Inbox

Built to the approved connected-work design, at `/staff/inbox`:

- One list of conversations for the team, with search and an unread filter. Phones show the list, then one conversation with a way back
- WhatsApp, SMS, email, calls and private notes of a customer in one history. The case stays chosen when staff return from a task
- Each message names the recipient, a masked address and the permission to use it. Private notes stay possible when contact is restricted
- A draft belongs to one customer, case and channel, and never moves to another
- WhatsApp accepts approved templates only when the customer last wrote more than 24 hours ago
- A failed save keeps the text, and trying again records it once
- New task, booking, document receipt and guest link start from the conversation with its case

### Portal and guest links

- `/portal`: the next action, progress, missing documents, appointments, issued invoices and intake of a registered customer. Nothing staff-only is in the answer
- `/guest`: a link is for one purpose, either one missing document or the status of one service. The secret leaves the address at once
- Staff create a link on the case page or in the inbox, for 1, 3, 7 or 14 days, copy it once and can revoke it. An expired, revoked or wrong link explains how to reach the office
- A document from either waits for review and makes one review task. Using a link never changes the access mode
- `/dev/customer` shows both with sample sessions on the same records as the staff workspace. It does not exist in production

### Tasks and appointments

- One store for every task at `/staff/tasks`: staff tasks, uncertain intake answers, corrections from Step 12, document reviews and appointment preparation. None is copied
- Open, Today, Overdue, Done and Reminders, with search and a filter for the owner. Each task links to the work behind it
- A review task ends when the document is decided, and cannot be ticked off
- `/staff/appointments`: one day at a time, in Toronto time. Office and phone appointments of 30 minutes, booked from the page, the inbox, the customer or the case
- A time that is taken by the staff member or the customer cannot be chosen, and is checked again when saving
- Booking makes one preparation task. Moving changes it, and cancelling ends only that task and its reminder. Finishing it does not complete the visit

Limits of Steps 14 to 17:

| Limit                                                        | Waits for            |
| ------------------------------------------------------------ | -------------------- |
| No message, invitation or reminder is sent, and none arrives | Developer 1          |
| No phone or SMS system. Staff log what they did              | Owner, Developer 1   |
| `/portal` says that sign-in is not available                 | Sign-in, Developer 1 |
| A guest link works only in the tab that made it              | The API              |
| Opening hours, length of visit and templates are samples     | Owner                |
| The portal never offers a download                           | Owner decision       |
| Customers cannot book, move or cancel                        | Owner decision       |
| Records reset on refresh                                     | The API              |

### Relationships

Built to the approved practice design, in the Relationships tab of Customer 360:

- Link a spouse, parent, child or sibling. The link shows on both records with the matching label, and removing it keeps both files. It never shares access or consent
- Company membership keeps the role, the requested access and the verification apart. A new request gives no access
- Verifying needs a matching, current authority letter for the same person, company, role and scope. Without one, access stays blocked
- Revoking ends the access at once, and the same letter cannot be used again
- Only authority for company services lets staff start or open company work on a person's record

### Reports and practice administration

- `/staff/reports`: cases by opening date, with filters for period, service and access mode. The cards and charts narrow the list, and the CSV has exactly the same cases. It leaves out names and contact details
- `/staff/admin/team`: roles and account status, changed with a reason, and a permission table read from the same policy that checks every action. Nobody can change their own account or remove the last active admin
- `/staff/admin/settings`: shared office details with a preview. Leaving with unsaved changes asks first. The default language applies to new customers only
- `/staff/admin/activity`: a searchable log of relationship, export, staff and office changes
- All four are for business admins. Other roles see that access is denied, even with the address

Limits of Steps 18 to 20:

| Limit                                                         | Waits for            |
| ------------------------------------------------------------- | -------------------- |
| Authority letters are samples, and nothing can be attached    | Developer 1          |
| Suspending someone ends no real session                       | Sign-in, Developer 1 |
| No invitation of new staff                                    | Sign-in, Developer 1 |
| The activity log lasts until refresh, in one tab              | The API              |
| "Collected" knows no refunds or reversals                     | Owner decision 34    |
| Office details do not change invoices, bookings or `/welcome` | Owner decision       |
| Records reset on refresh                                      | The API              |

### Integration pass (Steps 21 to 25)

- One rule, `src/features/engagements/next-action.js`, gives the label and the address of the next action. The work queue and Customer 360 use it, so "Continue intake" opens the intake, "Review files" the folder and "Continue preparation" the preparation. Before, every label opened the case
- In the queue, the service opens the case itself. Customer 360 keeps **Open case** beside the next action
- "Resume intake" is now "Continue intake" everywhere
- The appointments page, Customer 360 and the intake fit a screen 320 pixels wide
- At 200% zoom in a laptop window, 25 pages and 5 dialogs fit without sideways scrolling. With reduced motion, nothing moves on those pages
- After submitting an intake, the missing documents and the next step show once they are current, never from before
- Dialogs keep the focus, close with Escape and return the focus to their button

Where the office details from `/staff/admin/settings` are read: the settings page, the time zone of the reports, and the default language of a new customer. These do not read them: the contact details on `/welcome`, portal and guest pages, the invoice, and the time zone and hours of bookings. Decision 45 settles whether they should.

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

| Destination                                | Module it waits for     |
| ------------------------------------------ | ----------------------- |
| Editing a customer's name, phone and email | Customer registration   |
| Sending messages and notifications         | Communications provider |
| Adding and editing tickets                 | Support tickets         |
| Editing a company and its fiscal details   | Corporate management    |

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

| Module                | Status                                 |
| --------------------- | -------------------------------------- |
| Dashboard             | Built on fictional data                |
| Dynamic intake        | Built for staff on fictional data      |
| Service engagements   | Started (work lists and case page)     |
| Document management   | Built for staff on fictional data      |
| Case preparation      | Built for staff on fictional data      |
| Invoices and payments | Built for staff on fictional data      |
| CRA authorization     | Started (approval of a return, status) |
| Customer registration | Built for staff on fictional data      |
| Customer 360          | Built on fictional data                |
| Family relationships  | Built on fictional data                |
| Corporate management  | Membership and authority built         |
| Appointments          | Built for staff on fictional data      |
| Tasks and follow-ups  | Built on fictional data                |
| Support tickets       | Started (view only)                    |
| Communications        | Inbox built. Nothing is sent           |
| Bookkeeping           | Not started (service type only)        |
| Loyalty and referrals | Started (view only)                    |
| Reports               | Built on fictional data                |
| User administration   | Built on fictional data                |
| Customer portal       | Home built. No sign-in                 |
| Guest access          | Upload and status links built          |

## Next step

1. Run the full browser regression before the branch is merged.
2. Settle the owner's decisions 31 to 46 before these modules are used with real work.
3. Agree the open contract questions with Developer 1.

## Confirmed decisions

Confirmed by the owner on 2026-12-16 and 2026-12-17:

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
- Intake questions and document lists stay provisional samples
- Reception may enter and correct intake answers, with a history. Only tax preparers and admins settle uncertain ones
- "Accept inquiry" and "Start intake" are separate actions
- Work continues on `feature/frontend-data-layer`
- Reception's paper receipt stays blocked until the owner approves it
- Targeted tests for each step, with a full regression after Step 12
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
| 20  | Statuses for preparation, approval and filing                             | As built in Step 12. Filing itself stays open              | Owner, Dev 1 |
| 21  | Whether the staff workspace replaces the prototype at `/`                 | After sign-in and acceptance testing                       | Owner, Dev 1 |
| 22  | Who confirms a fiscal or reporting period                                 | Staff enter it, a tax lead or authorized preparer confirms | Owner, Dev 1 |
| 23  | How a customer's phone, email and consent are verified and recorded       | Decide before any message is sent                          | Owner, Dev 1 |
| 24  | What staff see about a linked family member or company                    | Name and link only, unless authorized                      | Owner, Dev 1 |
| 25  | Whether reception may record paper documents as received                  | Stay blocked for now. Later "received, pending review"     | Owner        |
| 26  | Who may act for a company, and who verifies it                            | Directors first, verified by a supervisor                  | Owner, Dev 1 |
| 28  | Who may receive, match, verify and reopen documents                       | Admin, preparer and document reviewer                      | Owner, Dev 1 |
| 29  | How long rejected, unmatched and paper copies are kept                    | Decide before real files are stored                        | Owner, Dev 1 |
| 30  | Who may release a file that is on hold                                    | Nobody in the interface. The server rechecks it            | Dev 1        |
| 31  | The checks for each service, and who may prepare and review               | Samples as built. Admins and preparers, never their own    | Owner        |
| 32  | What counts as a customer's authorization, and for which services         | T1, T2 and GST/HST, for one revision, with its evidence    | Owner, Dev 1 |
| 33  | Tax rates, invoice numbers, who is billed for a company, payment terms    | Set on the server, not typed by staff                      | Owner        |
| 34  | Refunds, credit notes, cancelled invoices and corrections of payments     | New linked records. Never change an issued invoice         | Owner, Dev 1 |
| 35  | Opening hours, holidays, length of a visit and who can be booked          | Samples: weekdays 09:00 to 17:00, 30 minutes, all staff    | Owner        |
| 36  | Late cancellation, missed visits, and booking by customers                | Staff book for now                                         | Owner        |
| 37  | When reminders go to customers, on which channel and with what consent    | Staff reminders only for now                               | Owner, Dev 1 |
| 38  | Wording and approval of WhatsApp templates                                | Samples as built, approved with the provider               | Owner, Dev 1 |
| 39  | Who makes guest links, how long they last, and a second check             | Admin, preparer and reception. At most 14 days             | Owner, Dev 1 |
| 40  | What the portal shows, and who releases a file for download               | As built: issued invoices, no downloads                    | Owner, Dev 1 |
| 41  | Who may give a task to someone else, and whether unread is for the team   | Everyone with tasks, and one state for the team            | Owner        |
| 42  | Who verifies authority for a company, with which evidence and scopes      | Admins only, with a letter for the exact scope             | Owner, Dev 1 |
| 43  | Who sees reports and exports, and what "Waiting" and "Collected" mean     | Admins only. Definitions as built                          | Owner, Dev 1 |
| 44  | Who manages staff and roles, and what suspension does to open work        | Admins only. Work stays with its owner until reassigned    | Owner, Dev 1 |
| 45  | What the office details and time zone should change elsewhere             | Reports only for now. Bookings stay in Toronto time        | Owner        |
| 46  | How long the activity log is kept, and who may read it                    | Decide before real data. Admins only                       | Owner, Dev 1 |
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
| 2026-12-16 | Step 9: customer registration and service creation                      |
| 2026-12-17 | Step 10: dynamic customer intake                                        |
| 2026-12-17 | Step 11: document management                                            |
| 2026-12-17 | Step 12: case preparation and review                                    |
| 2026-12-17 | Step 13: invoicing and payments                                         |
| 2026-12-17 | Steps 14 to 17: inbox, portal, guest links, tasks and appointments      |
| 2026-12-17 | Steps 18 to 20: relationships, practice reports and administration      |
| 2026-12-17 | Steps 21 to 25: integration, navigation, layout and accessibility       |
