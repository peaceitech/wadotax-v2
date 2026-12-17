# Progress

Last updated: 2026-12-17

Update this file after each completed milestone. Keep the current state accurate and add a line to the milestone log.

## Current state

The frontend foundation is in place: tooling, brand design system, reusable components and a development-only showcase at `/dev/components`. Steps 5 to 11 are committed locally; Step 11, document management, is `a4833ea`. Steps 12 and 13, case preparation and invoicing, are accepted and committed as `8eda674`. Steps 14 to 17, the inbox, the portal and guest links, and tasks and appointments, are accepted and committed as `f755caa`. Steps 18 to 20, relationships, practice reports and administration, are committed as `2a08402`. Steps 21 to 25, one integration pass over these screens, are committed as `3f37f5a`. Step 25.1, the customer portal and My actions, and Steps 25.2 to 25.4, signatures, released copies and questions, are built and wait for review, uncommitted. The work is on the branch `feature/frontend-data-layer`, and nothing is pushed. The product screens are the staff workspace at `/staff/dashboard`, the customer portal at `/portal`, guest links at `/guest`, signing invitations at `/sign`, the welcome page at `/welcome`, and the original staff prototype at `/`. All use in-memory fictional data. There is no backend, sign-in, storage, upload, payment or filing.

Steps 25.1 to 25.4 were reviewed against version 1.1 of the blueprint on 2026-12-17. The result is a **frontend checkpoint on fictional data, not a product that is ready for use**. [COVERAGE.md](COVERAGE.md) has the result for each requirement.

### Full regression

The configured suite ran once on 2026-12-17, over all 16 files on desktop, tablet and phone, in 13.3 minutes:

| Tests | Passed | Failed | Skipped |
| ----- | ------ | ------ | ------- |
| 645   | 620    | 3      | 22      |

This was **not a clean full run**. The three failures had two causes. Both were fixed, and the two tests passed three times at each size afterwards (18 of 18).

| Failure                                    | Cause                                                                                                     | Fix                                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| A CRA letter, on desktop and phone         | A defect. A change on the page of a request erased unsaved words and turned an internal note into a reply | The words and their kind stay. The test now checks it |
| The walkthrough to Ready to file, on phone | The test read the list while the page was changing                                                        | The test waits for the folder                         |

- The 22 skipped tests belong to another screen size: hover and ripple need a mouse (6), tapping needs touch (1), the sidebar and menu counts need a desktop (4), the drawer needs a small screen (1), one conversation at a time needs a phone (2), sorting columns is not on phones (2), the keyboard check of the cards (2) and two dark theme checks (4) run at one size.
- After the run, only the page of a request and the tests changed. The whole suite did not run again.
- Not tested: browsers other than Chromium, real phones, and screen readers.
- After the owner's decision about approvals, only the affected tests ran again, at all three sizes: the walkthrough, preparation, signing, portal, customer, document, billing and connected-work tests. All passed. The edited walkthroughs and one test that clicked too early were corrected on the way.
- All 229 unit and integration tests, lint, formatting and the build pass. In the production build the development pages answer 404.

The review also fixed a defect in signing and releases: changed contact details that were changed back, or a company link that was renewed, made an old invitation or copy work again. Now each needs a new request. Nine tests in `signatures.mjs` cover this and the other refused cases.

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
- Customer authorization for one revision, only from a signature that staff checked. Staff cannot record one themselves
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

- `/portal`: the pages Home, My actions, Documents, Services and More for a registered customer. Appointments, invoices, profile and help open in dialogs, and the intake on its own page. Phones have the menu at the bottom. Nothing staff-only is in the answer
- My actions: what the customer has to do and what they finished, for every open service, with its period and date. Urgent work comes first, then the earliest date. The first one has the only yellow button. One rule, `src/lib/workflow/customer-actions.js`, works it out from the case records, and Customer 360 shows the same list as **Waiting for the customer** for every access mode
- A document is Missing, Paper received, Received or Verified. Paper and files wait for the team and ask the customer for nothing. A rejection asks again, with a safe reason, only when no other file answers the item
- A customer can confirm a booked visit. Staff see it, and can record it too. A new time or type needs a new confirmation
- A customer can ask for one call back. It adds one task for the team and is not offered when a call is not permitted
- Light and dark themes, chosen by the customer and kept apart from the staff choice
- `/guest`: a link is for one purpose, either one missing document or the status of one service. The secret leaves the address at once
- Staff create a link on the case page or in the inbox, for 1, 3, 7 or 14 days, copy it once and can revoke it. An expired, revoked or wrong link explains how to reach the office
- A link takes one file. After that it shows the result only. When the file is rejected, staff make a new link, and the old one stays closed
- A document from either waits for review and makes one review task. Using a link never changes the access mode
- `/dev/customer` shows both with sample sessions on the same records as the staff workspace. It does not exist in production

### Signatures, released copies and questions

Steps 25.2 to 25.4. [COVERAGE.md](COVERAGE.md) compares the whole frontend with the blueprint.

- `/staff/engagements/{id}/signature`: staff ask the right person to sign the form for the approved revision. T1 uses a T183 and T2 a T183CORP, both as samples. The customer signs in the portal, through an invitation without an account, or on paper at the office
- The customer sees the whole document first, and can ask for help, choose paper or decline. Each makes one task
- Signing is not the authorization. Staff check the evidence, and only then is the return ready to file. Staff cannot sign for a customer
- A new revision, a changed phone or email, or revoked authority stops an open request. The old evidence stays in the history
- **Released copies** in the folder of a case: staff choose approved files, a recipient and the way. Approved, delivered and opened are separate. The portal shows only released copies, and a change of recipient or revision puts them on hold
- `/portal/questions` and `/staff/tickets/{id}`: questions, billing issues, corrections, complaints, forms and CRA letters, without a paid service. Staff can record one for a caller, or from a message in the inbox
- The date that a customer reads on a letter and the deadline that staff check are separate. A letter cannot be closed before that check
- A reply and an internal note are separate actions. The customer's answer never contains a note
- Nothing is signed, sent, stored or filed. All of it is simulated

| Limit                                                             | Waits for          |
| ----------------------------------------------------------------- | ------------------ |
| No signing provider. The forms are samples, not the official ones | Developer 1, owner |
| Staff cannot give a director signing authority                    | Decision 42        |
| Quebec, GST/HST and several signers have no form                  | Owner              |
| A changed phone or email can be confirmed only at `/dev/customer` | Decision 23        |
| Opening a copy shows a sample. Nothing is downloaded              | Developer 1        |
| An invitation works only in the tab that made it                  | The API            |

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
| The portal offers released copies only, as samples           | Decision 40, API     |
| Customers confirm a visit, but cannot book, move or cancel   | Owner decision       |
| Replies about a case are by phone or at the office           | Sign-in, Developer 1 |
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

| Module                | Status                                |
| --------------------- | ------------------------------------- |
| Dashboard             | Built on fictional data               |
| Dynamic intake        | Built for staff on fictional data     |
| Service engagements   | Started (work lists and case page)    |
| Document management   | Built for staff on fictional data     |
| Case preparation      | Built for staff on fictional data     |
| Invoices and payments | Built for staff on fictional data     |
| CRA authorization     | Built on samples. No signing provider |
| Customer registration | Built for staff on fictional data     |
| Customer 360          | Built on fictional data               |
| Family relationships  | Built on fictional data               |
| Corporate management  | Membership and authority built        |
| Appointments          | Built for staff on fictional data     |
| Tasks and follow-ups  | Built on fictional data               |
| Support tickets       | Built on fictional data               |
| Communications        | Inbox built. Nothing is sent          |
| Bookkeeping           | Not started (service type only)       |
| Loyalty and referrals | Started (view only)                   |
| Reports               | Built on fictional data               |
| User administration   | Built on fictional data               |
| Customer portal       | Built on fictional data. No sign-in   |
| Guest access          | Upload and status links built         |

## Next step

1. Review Steps 25.1 to 25.4 and commit them.
2. Decide what GST/HST and Quebec returns need before filing (decision 32). They stay on hold until then.
3. Run the full browser regression once on the code to be merged. It changed after the last full run.
4. Settle the owner's decisions 25 and 31 to 46 before these modules are used with real work.
5. Step 26: agree the open contract questions with Developer 1, starting with sign-in, storage, signing and the [rules before filing](API-CONTRACT.md#required-before-filing-step-26). The gaps are listed in [COVERAGE.md](COVERAGE.md#largest-gaps-in-order).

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
- A T1 or T2 needs verified signature evidence, electronic or on paper, before it is ready to file. Receiving paper is not enough, and earlier approvals without it do not count
- GST/HST and Quebec returns are not exempt. They wait until their filing requirement is reviewed
- Targeted tests for each step, with a full regression after Step 12
- `package.json` is not changed to `"type": "module"` for now

## Open decisions

| #   | Decision                                                                           | Recommendation                                             | Who          |
| --- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------ |
| 2   | Keep the prototype during the rebuild                                              | Keep as a reference, remove once replaced                  | Owner        |
| 5   | Which languages follow English, and when                                           | French first                                               | Owner        |
| 6   | Staff roles and their permissions                                                  | Start from the four prototype roles                        | Owner, Dev 1 |
| 7   | Module phases in [ARCHITECTURE.md](ARCHITECTURE.md#business-modules)               | Accept as listed                                           | Owner        |
| 8   | Where the API runs, and the sign-in method                                         | Developer 1 to propose                                     | Dev 1        |
| 9   | Fees, intake questions and document lists, which are samples for now               | Owner review before customer use                           | Owner        |
| 10  | Build with webpack or Turbopack. `dev` and `build` use different bundlers          | Use one for both                                           | Dev 1        |
| 11  | Wording of the French welcome page                                                 | Review by a French speaker                                 | Owner        |
| 13  | Public address of the welcome page, and whether `/` should open it                 | Decide with sign-in                                        | Owner, Dev 1 |
| 14  | Reuse terms for the source the welcome illustration was adapted from               | Confirm before public launch                               | Owner        |
| 15  | Assumptions in the mock server, listed in API-CONTRACT.md                          | Review together before API work                            | Dev 1        |
| 18  | How to record an adjustment to a T1 that was already filed                         | A linked engagement of its own type                        | Owner, Dev 1 |
| 19  | Who may start, reassign or mark work urgent                                        | Proposed permissions in API-CONTRACT.md                    | Owner, Dev 1 |
| 20  | Statuses for preparation, approval and filing                                      | As built in Step 12. Filing itself stays open              | Owner, Dev 1 |
| 21  | Whether the staff workspace replaces the prototype at `/`                          | After sign-in and acceptance testing                       | Owner, Dev 1 |
| 22  | Who confirms a fiscal or reporting period                                          | Staff enter it, a tax lead or authorized preparer confirms | Owner, Dev 1 |
| 23  | How a customer's phone, email and consent are verified and recorded                | Decide before any message is sent                          | Owner, Dev 1 |
| 24  | What staff see about a linked family member or company                             | Name and link only, unless authorized                      | Owner, Dev 1 |
| 25  | Whether reception may record paper documents as received                           | Stay blocked for now. Later "received, pending review"     | Owner        |
| 26  | Who may act for a company, and who verifies it                                     | Directors first, verified by a supervisor                  | Owner, Dev 1 |
| 28  | Who may receive, match, verify and reopen documents                                | Admin, preparer and document reviewer                      | Owner, Dev 1 |
| 29  | How long rejected, unmatched and paper copies are kept                             | Decide before real files are stored                        | Owner, Dev 1 |
| 30  | Who may release a file that is on hold                                             | Nobody in the interface. The server rechecks it            | Dev 1        |
| 31  | The checks for each service, and who may prepare and review                        | Samples as built. Admins and preparers, never their own    | Owner        |
| 32  | What GST/HST and Quebec returns need before filing, and which evidence is complete | T1 and T2 are confirmed. The others stay on hold           | Owner, Dev 1 |
| 33  | Tax rates, invoice numbers, who is billed for a company, payment terms             | Set on the server, not typed by staff                      | Owner        |
| 34  | Refunds, credit notes, cancelled invoices and corrections of payments              | New linked records. Never change an issued invoice         | Owner, Dev 1 |
| 35  | Opening hours, holidays, length of a visit and who can be booked                   | Samples: weekdays 09:00 to 17:00, 30 minutes, all staff    | Owner        |
| 36  | Late cancellation, missed visits, and booking by customers                         | Staff book for now. Customers only confirm                 | Owner        |
| 37  | When reminders go to customers, on which channel and with what consent             | Staff reminders only for now                               | Owner, Dev 1 |
| 38  | Wording and approval of WhatsApp templates                                         | Samples as built, approved with the provider               | Owner, Dev 1 |
| 39  | Who makes guest links, how long they last, and a second check                      | Admin, preparer and reception. At most 14 days             | Owner, Dev 1 |
| 40  | What the portal shows, and who releases a file for download                        | As built: issued invoices, and copies that staff released  | Owner, Dev 1 |
| 41  | Who may give a task to someone else, and whether unread is for the team            | Everyone with tasks, and one state for the team            | Owner        |
| 42  | Who verifies authority for a company, with which evidence and scopes               | Admins only, with a letter for the exact scope             | Owner, Dev 1 |
| 43  | Who sees reports and exports, and what "Waiting" and "Collected" mean              | Admins only. Definitions as built                          | Owner, Dev 1 |
| 44  | Who manages staff and roles, and what suspension does to open work                 | Admins only. Work stays with its owner until reassigned    | Owner, Dev 1 |
| 45  | What the office details and time zone should change elsewhere                      | Reports only for now. Bookings stay in Toronto time        | Owner        |
| 46  | How long the activity log is kept, and who may read it                             | Decide before real data. Admins only                       | Owner, Dev 1 |
| 27  | Whether "Appointment" and "Referral" become contact channels                       | Keep them separate: a visit type and a source              | Owner, Dev 1 |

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
| 2026-12-17 | Step 25.1: customer portal and My actions                               |
| 2026-12-17 | Steps 25.2 to 25.4: signatures, released copies, questions, coverage    |
| 2026-12-17 | Frontend review: SIG-01 to SIG-18, full regression and two fixes        |
| 2026-12-17 | Only a verified signature makes a return ready to file                  |
