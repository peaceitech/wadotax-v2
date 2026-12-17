# Blueprint coverage

Reviewed on 2026-12-17, after Steps 25.1 to 25.4. It shows what the frontend covers for each requirement ID of the project blueprint, in our own words.

The product is **not ready for production**. Every screen runs on fictional records in memory.

- [Signing](#signing-sig-01-to-sig-18) was reviewed against blueprint version 1.1, ID by ID.
- The other IDs were reviewed against version 1.0. Their text in sections 5 and 6 is the same in version 1.1, which adds only signing.
- Estimates and public calculators are outside this review.

| Status      | Meaning                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------- |
| Implemented | The frontend part works on fictional data. The API still has to enforce it                |
| Mock only   | The steps can be followed, but the thing itself is simulated                              |
| Partial     | Some of it works. The last column says what is missing                                    |
| Missing     | No screen                                                                                 |
| Owner       | Waits for an owner decision, with its number in [PROGRESS.md](PROGRESS.md#open-decisions) |
| Backend     | Belongs to Developer 1                                                                    |

Tests are in `tests/` and `tests/e2e/`.

## Staff workspace and Customer 360

| ID     | Status      | Evidence                                                 | What remains                                                 |
| ------ | ----------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| ADM-01 | Implemented | `/staff/dashboard`, `dashboard-services.mjs`             | Open tickets have no dashboard card. Their tasks are counted |
| ADM-02 | Partial     | `/staff/customers`, `/staff/start`, `start-services.mjs` | Confirming a changed phone or email has no screen. Owner 23  |
| ADM-03 | Implemented | `/staff/customers/cus_1042`, `customer.spec.js`          | Rewards are view only                                        |
| ADM-04 | Implemented | `/staff/start`, `/staff/appointments`, `/staff/reports`  | A walk-in is a source, not a visit type. Owner 27            |
| ADM-05 | Implemented | `/staff/work`, `work-queue.mjs`                          | None                                                         |

## Taxpayer profile and intake

| ID     | Status      | Evidence                                                       | What remains                                                       |
| ------ | ----------- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| PRO-01 | Backend     | None, on purpose. A SIN is refused in free text, `tickets.mjs` | Collecting and masking a SIN and date of birth. CRA access details |
| PRO-02 | Mock only   | Intake question for flagged customers, `intake.mjs`            | Who sets the flag, and where the new number goes                   |
| PRO-03 | Implemented | `/staff/engagements/{id}/intake`, `intake.mjs`                 | Questions are samples. Owner 9                                     |
| PRO-04 | Implemented | Versions, corrections and their history, `intake.mjs`          | Lasting storage                                                    |
| PRO-05 | Implemented | Not sure, need help, saved drafts, `intake.spec.js`            | None                                                               |

## Services

| ID     | Status      | Evidence                                                    | What remains                                                                         |
| ------ | ----------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ENG-01 | Partial     | `/staff/start`, `start.spec.js`                             | Six services. There is no "other" service. Bookkeeping has no work screen of its own |
| ENG-02 | Implemented | Tax year and period kept apart, `services.mjs`              | Who confirms a period. Owner 22                                                      |
| ENG-03 | Partial     | Intake, work, filing and billing states, `preparations.mjs` | Submitted, accepted, rejected and assessed. Owner 20                                 |
| ENG-04 | Partial     | Owner, next action and history on the case page             | Escalation of a case, and a reason for a manual change of status                     |
| ENG-05 | Implemented | `/staff/invoices`, `billing.mjs`                            | Reference to an invoice of another system                                            |

## Companies

| ID     | Status      | Evidence                                                              | What remains                                                                                               |
| ------ | ----------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ORG-01 | Partial     | Company customers and organizations, `/staff/customers/cus_1039`      | Business number, jurisdiction and incorporation date have no fields                                        |
| ORG-02 | Partial     | Relationships tab, `practice.mjs`, `signatures.mjs`                   | Staff can confirm a member for status, uploads or summaries, but not for services or signing. Owner 26, 42 |
| ORG-03 | Implemented | Periods, company files and recipients for each case, `signatures.mjs` | None                                                                                                       |
| ORG-04 | Missing     | An approved file can be released, `/staff/documents/folders/eng_3216` | A company summary made and approved for the customer                                                       |
| ORG-05 | Implemented | Add, verify and revoke by admins, `practice.spec.js`                  | Enforcement in the API                                                                                     |

## Questions and CRA letters

| ID     | Status      | Evidence                                                     | What remains             |
| ------ | ----------- | ------------------------------------------------------------ | ------------------------ |
| TKT-01 | Implemented | `/portal/questions`, Customer 360 and inbox, `tickets.mjs`   | None                     |
| TKT-02 | Partial     | A request from an inbox message keeps its channel and source | Microsoft Teams. Backend |
| TKT-03 | Implemented | `/staff/tickets/tic_502`, `final-flows.spec.js`              | Who may check a deadline |
| TKT-04 | Implemented | Reply and internal note are separate, `tickets.mjs`          | Enforcement in the API   |
| TKT-05 | Implemented | Link to a service, the thread stays, `tickets.mjs`           | None                     |

## Documents

| ID     | Status    | Evidence                                                                       | What remains                                              |
| ------ | --------- | ------------------------------------------------------------------------------ | --------------------------------------------------------- |
| DOC-01 | Mock only | `/staff/documents`, Receive documents by email, `documents.mjs`                | The mailbox. Backend                                      |
| DOC-02 | Mock only | Receive documents by WhatsApp, `documents.mjs`                                 | The provider and its webhook. Backend                     |
| DOC-03 | Mock only | Portal, guest link and office scan enter one review queue, `documents.spec.js` | Real files and storage. Backend                           |
| DOC-04 | Backend   | None                                                                           | Depends on the phone provider                             |
| DOC-05 | Mock only | Scan state, matching, holds and review, `documents.mjs`                        | Real scanning. Holds are owner 28, 30                     |
| DOC-06 | Missing   | None                                                                           | Reading amounts from files, with a person who checks them |

## Messages and calls

| ID     | Status    | Evidence                                                      | What remains                                                           |
| ------ | --------- | ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| COM-01 | Mock only | Contact buttons with reasons when blocked, `customer.spec.js` | Sending                                                                |
| COM-02 | Mock only | `/staff/inbox`, `connected-work.mjs`                          | Sending and receiving email. Backend                                   |
| COM-03 | Mock only | Templates outside the 24 hours, `connected-work.mjs`          | The provider. Owner 38                                                 |
| COM-04 | Backend   | SMS is logged by staff                                        | Teams or another SMS route                                             |
| COM-05 | Partial   | A call and its outcome are recorded                           | The button does not start a call. Backend                              |
| COM-06 | Partial   | A retry adds one record, `services.mjs`. Opt-outs block       | Delivery results. Editing a customer's consent has no screen. Owner 23 |

## Delivery of files

| ID     | Status      | Evidence                                                                      | What remains                                                      |
| ------ | ----------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| DEL-01 | Partial     | Portal, protected email or pickup for each release, `signatures.mjs`          | A saved preference for a customer or case. A separate secure link |
| DEL-02 | Implemented | Released copies in `/staff/documents/folders/eng_3220`, `final-flows.spec.js` | Owner 40                                                          |
| DEL-03 | Mock only   | Protected email is recorded by staff, never sent                              | Encryption and a password given another way. Backend              |
| DEL-04 | Mock only   | Recipient, files, approver and time are kept, `signatures.mjs`                | The provider's result, and sending again                          |
| DEL-05 | Implemented | Verified members only, checked again on opening, `signatures.mjs`             | Enforcement in the API                                            |

## Loyalty, campaigns

| ID     | Status  | Evidence                                                            | What remains                                                                       |
| ------ | ------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| LOY-01 | Partial | Level shown in Customer 360                                         | Years filed, streak, thresholds and corrections. The thresholds need the owner     |
| LOY-02 | Missing | A complaint can be recorded as a request                            | Recognition and service recovery flags, for staff only                             |
| LOY-03 | Partial | Number of referrals shown in Customer 360                           | Codes, who referred whom, and checks                                               |
| LOY-04 | Missing | None                                                                | The customer's own view                                                            |
| LOY-05 | Missing | None                                                                | Planned for later                                                                  |
| MRK-01 | Partial | `/staff/tasks`, with owner, date and reminder, `connected-work.mjs` | A task can be moved and finished, but not cancelled                                |
| MRK-02 | Missing | File requests follow the contact rules                              | One filing reminder or offer. Consent for offers is not a separate field. Owner 37 |
| MRK-03 | Missing | None                                                                | Small reviewed batches                                                             |
| MRK-04 | Partial | Messages and replies in the customer's history                      | Linking an answer to a campaign                                                    |
| MRK-05 | Missing | None                                                                | Planned for later                                                                  |

## Tasks, approvals and filing

| ID     | Status      | Evidence                                                                                                             | What remains                                                |
| ------ | ----------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| ACT-01 | Implemented | `/staff/tasks`, `connected-work.mjs`                                                                                 | Who may give a task to someone else. Owner 41               |
| ACT-02 | Implemented | Checks, independent review and a [checked signature](#only-a-checked-signature-authorizes), `filing-journey.spec.js` | Enforcement in the API. The checks are samples. Owner 31    |
| ACT-03 | Missing     | The last state is Ready to file                                                                                      | Staff recording the result of the filing software. Owner 20 |
| ACT-04 | Implemented | `/staff/invoices`, portal invoices, `billing.spec.js`                                                                | Quotes, refunds and corrections. Owner 33, 34               |
| ACT-05 | Partial     | Actor, time and revision on approvals, signatures and releases                                                       | A lasting audit record. Backend                             |

## Operations and reports

| ID     | Status      | Evidence                                                | What remains                                               |
| ------ | ----------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| OPS-01 | Mock only   | `/staff/admin/team`, permission tests in `practice.mjs` | Sign-in, sessions and enforcement. Owner 6, 44, 46         |
| OPS-02 | Backend     | None                                                    | Environments, release and rollback                         |
| OPS-03 | Backend     | None                                                    | Moving existing customers                                  |
| OPS-04 | Backend     | None                                                    | Alerts, retry queue, backup and restore                    |
| OPS-05 | Implemented | `/staff/reports`, `practice.mjs`                        | Whether customers can be reached is not reported. Owner 43 |
| OPS-06 | Backend     | None                                                    | Azure SQL and later reports                                |

## Customer portal

| ID     | Status      | Evidence                                                                 | What remains                                                                   |
| ------ | ----------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| POR-01 | Backend     | `/portal` says that sign-in is not available                             | One-time codes, and linking an account to an existing customer                 |
| POR-02 | Implemented | `/portal`, `customer-portal.spec.js`                                     | A test with real customers                                                     |
| POR-03 | Implemented | `/portal/intake`, `intake.spec.js`                                       | Last year's answers are not offered for confirmation                           |
| POR-04 | Mock only   | `/portal/documents`, `final-flows.spec.js`                               | Real files. Opening shows a sample and downloads nothing                       |
| POR-05 | Implemented | `/portal/questions`, `tickets.mjs`                                       | None                                                                           |
| POR-06 | Missing     | A company customer sees its own cases. A member receives released copies | A workspace where a verified member changes between companies, and the summary |

Preferences: the language of the welcome page and the theme can be chosen. A customer cannot change their language, contact details, contact channels or delivery method in the portal. Staff change contact details in Customer 360.

## Signing (SIG-01 to SIG-18)

Each ID was checked against version 1.1, sections 9.5 to 9.10, 10.11 and Appendix D. Both the allowed and the refused cases were looked at in the code and the tests.

- **Mock** means that the screens and rules work on fictional records. The server must repeat every check, and a signing provider must supply real evidence.
- **Unverified** means that there is nothing to check yet.
- The tests of `signatures.mjs` (S) all passed on 2026-12-17. Those of `final-flows.spec.js` (F) are part of the [full regression](PROGRESS.md#full-regression).

| ID     | Frontend result | Evidence                                                                                                                                                                                                                        | What remains                                                                                                                                | Who and when                |
| ------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| SIG-01 | Mock            | `/staff/engagements/eng_3220/signature`. S: only the approved revision and the right person can be asked. A draft, an old revision, another signer and two roles are refused                                                    | A legal representative as signer. The form of the real return                                                                               | Dev 1, Step 26. Owner 32    |
| SIG-02 | Mock            | `/sign#token`. S: an invitation opens one document, and nothing else. F: a director signs by invitation                                                                                                                         | Sending the email, and a check of who signs. The link works only in its own tab                                                             | Dev 1, Step 26. Owner       |
| SIG-03 | Partial         | `/portal/sign` from My actions. F: a customer signs in the portal, on phone, tablet and desktop                                                                                                                                 | The document is a short sample, so reading the **whole official form** is unverified. Nothing checks that the customer reached the end      | Dev 1, then frontend        |
| SIG-04 | Partial         | `/staff/engagements/eng_3216/signature`. S: revoked authority closes an invitation; a director who is confirmed again needs a new invitation; a signature counts for one fiscal period                                          | **Staff have no screen to give a director signing authority.** Only the sample directors can sign. Officers who are not directors           | Owner 42, then frontend     |
| SIG-05 | Mock            | S: one director of two companies signs for one of them at a time. The invitation, the authorization and the signed copy stay with one company                                                                                   | Enforcement in the API                                                                                                                      | Dev 1, Step 26              |
| SIG-06 | Missing         | The screen says that Quebec has no form, and the return stays on hold. S: a Quebec return waits, also when it was signed before                                                                                                 | Two separate pieces: TP-1000.TE for people and CO-1000.TE for companies. Today the province of the customer decides, not that of the return | Owner, then frontend        |
| SIG-07 | Backend         | The evidence is two file names, tied to the case and the revision                                                                                                                                                               | Files, certificate, checksum and restricted storage                                                                                         | Dev 1, Step 26              |
| SIG-08 | Backend         | S: a repeated signature needs current access, and counts once. This covers a retry by the customer only                                                                                                                         | Checking provider events, and ignoring repeated or forged ones                                                                              | Dev 1, Step 26              |
| SIG-09 | Mock            | S: only a verified signature makes a return ready; a saved approval needs its own, complete and valid signature; an earlier approval without a checked signature does not count; a director who leaves ends a verified approval | [Enforcement in the API](API-CONTRACT.md#required-before-filing-step-26). There is no filed state yet                                       | Dev 1, Step 26. Owner 20    |
| SIG-10 | Unverified      | Every new revision needs a new signature, whatever changed. S: a new revision keeps the old evidence and makes it useless                                                                                                       | A CRA rejection and sending again have no screen. The rule about the amount needs a tax lead. It is not in the code                         | Owner 20, then both         |
| SIG-11 | Mock            | S: help, paper and a decline each leave one task. F: the invitation test follows help, paper and a decline to the team                                                                                                          | None in the frontend                                                                                                                        | Done for the checkpoint     |
| SIG-12 | Partial         | S: nothing but a signature authorizes, and its entries hold no amounts. Nothing is sent                                                                                                                                         | Wording of real notices. Staff can type a SIN into a normal message or note, because only requests and intake answers refuse one            | Frontend, then Dev 1        |
| SIG-13 | Partial         | S: changed contact details stop a request; details that change and change back never revive an invitation. Fixed in this review                                                                                                 | **Staff have no screen to confirm new contact details.** A button in `/dev/customer` is not a check of identity                             | Owner 23, then frontend     |
| SIG-14 | Partial         | The customer's copy can be released and opened, without the certificate. F: a customer signs in the portal, and receives the released copy                                                                                      | Staff see the names of the evidence files, and cannot open or download them                                                                 | Dev 1, then frontend        |
| SIG-15 | Missing         | The time is stored, but staff see only the date                                                                                                                                                                                 | Time and time zone on the evidence and the certificate                                                                                      | Frontend and Dev 1, Step 26 |
| SIG-16 | Partial         | S: nothing but a signature authorizes. A sent intake and access to the CRA account are separate from it                                                                                                                         | There is no engagement agreement to accept                                                                                                  | Owner, then frontend        |
| SIG-17 | Missing         | One signer for each request                                                                                                                                                                                                     | Several signers, and a partly signed state                                                                                                  | Owner, then both            |
| SIG-18 | Mock            | S: an outage leaves the request open, and paper still works. F: signing fails once, stays open and works on the retry                                                                                                           | A real outage of the provider, and its failed state                                                                                         | Dev 1, Step 26              |

### Only a checked signature authorizes

The owner decided on 2026-12-17 that a T1 or T2 needs verified signature evidence before it is ready to file. **Record approval**, which went around this, was removed from the screens and the services.

- A customer signs in the portal, with an invitation, or on paper. In each case staff check the evidence afterwards. Receiving paper is not enough.
- Earlier approvals without a checked signature no longer count. The case shows that it needs a new signature.
- GST/HST and Quebec returns are not exempt. They stay at "Filing requirement pending review" after the review, and nobody can make them ready to file. Staff can no longer log a request for approval by email or message either, because such an approval could not count.

### Also missing from version 1.1

- A request can be started from the case and Customer 360, but not from a CRA letter, a form or a document.
- There is no Remind. A new request replaces the old one.
- The states Draft, Ready, Sent, Viewed, Partly signed and Failed do not exist. Sent, viewed and failed need the provider.
- Handing over a tablet at the office is not a separate step. The team uses the invitation or paper.
- The person who asked for a signature may also check it.

## Largest gaps, in order

Needed before real use:

1. Sign-in, enforcement, storage, the signing provider and messages. All belong to Developer 1 (Step 26).
2. **What GST/HST and Quebec returns need before filing** (SIG-06, SIG-09). Until then they cannot be ready to file. Decision 32.
3. **Confirming changed contact details** (SIG-13, ADM-02, COM-06). Signing and releases stay blocked after a change. Decision 23.
4. **Giving a director signing authority** (SIG-04, ORG-02). Decision 42.
5. Opening the evidence, with its time and time zone (SIG-14, SIG-15). Follows storage.
6. The result of filing, with a CRA rejection (SIG-09, SIG-10, ACT-03, ENG-03). Decision 20.
7. The engagement agreement (SIG-16).

Can follow later:

8. Several signers (SIG-17).
9. Company details, company summary and company workspace (ORG-01, ORG-04, POR-06).
10. Delivery and contact preferences (DEL-01).
11. Loyalty, referrals and reminders to customers (LOY, MRK).
