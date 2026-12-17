# API contract

**Status: proposed by Developer 2. Nothing here is agreed, and no API exists.** Developer 1 owns the API and has the final decision on its design. The frontend uses these shapes for mock services until then.

Each section is marked **Proposed**, **Agreed** or **Implemented**. Change a status only after Developer 1 confirms it, and record agreed changes in the log at the end.

## Conventions (Proposed)

- JSON over HTTPS, under `/api/v1`.
- `camelCase` field names. IDs are opaque strings; the frontend never parses them.
- A separate display reference, such as `WT-1042`, is shown to people.
- Timestamps are ISO 8601 in UTC. Calendar dates are `YYYY-MM-DD`.
- Money is an integer in cents with a currency: `{ "amountCents": 5000, "currency": "CAD" }`.
- Enum values are stable codes such as `missing_documents`. The frontend supplies the labels.
- Responses contain only the fields the caller may see. The server filters by role and by customer.

### Lists

`GET /engagements?search=&view=&scope=&status=&service=&taxYear=&accessMode=&ownerId=&due=&sort=&direction=&cursor=&limit=25`

```json
{ "items": [], "nextCursor": null, "totalCount": 0 }
```

The server searches, filters, sorts and paginates. The browser never receives the full customer list.

Extra parameters for `GET /engagements`:

| Parameter           | Values                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `view`              | `all`, `active`, `inquiries`, `review`, `urgent`, `my_tasks`, `due_today`, `follow_ups`, `alerts`                |
| `scope`             | `all`, `my_tasks`, `due_today`: the tabs above a list, applied on top of `view`                                  |
| `due`               | `overdue`, `today`, `tomorrow`, `later`                                                                          |
| `sort`, `direction` | `customer`, `service`, `status`, `owner`, `due`; `asc` or `desc`. Without `sort`: urgent first, then by due date |

The response adds `"scopeCounts": { "all": 24, "my_tasks": 8, "due_today": 5 }`: the size of each tab with the other filters applied.

The rules of each view are in `src/lib/workflow/work-queue.js`. Lists and dashboard counts must come from the same rules on the server, or the numbers will not match.

### Errors

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Some answers need attention.",
    "fields": { "taxYear": "Select a tax year." },
    "requestId": "req_example"
  }
}
```

| Status | Meaning                                                  | Frontend behaviour             |
| ------ | -------------------------------------------------------- | ------------------------------ |
| 400    | Malformed request                                        | General error                  |
| 401    | Not signed in                                            | Go to sign-in                  |
| 403    | Not permitted                                            | No-permission message          |
| 404    | Not found or not visible                                 | Not-found message              |
| 409    | Duplicate, invalid status change, or contact not allowed | Explain and reload             |
| 410    | Guest link expired or revoked                            | Explain how to get a new link  |
| 412    | Record changed since it was loaded                       | Keep input and offer to reload |
| 422    | Validation failed                                        | Show errors on the fields      |
| 429    | Too many requests                                        | Ask the user to wait           |
| 5xx    | Server failure                                           | Error with retry               |

Error messages must not contain personal information.

### Stale edits and repeated requests

- Records include a `version`. Updates send it in `If-Match`; a mismatch returns 412.
- Requests that create records send an `Idempotency-Key`. The frontend keeps the same key until the request succeeds, so a retry does not create a duplicate. The server returns the first result for a repeated key.

## Authentication and roles (Proposed)

Developer 1 decides the method. The frontend needs:

`GET /me`

```json
{
  "id": "usr_example",
  "displayName": "Example Staff",
  "userType": "staff",
  "roles": ["tax_preparer"],
  "permissions": ["engagements.read", "documents.review"]
}
```

The staff workspace also uses `email`, `workPhone`, `photoUrl`, `version` and the practice default `defaultLanguage` for new records.

`PATCH /me` changes `displayName`, `workPhone` and `photoUrl` only. Email and role belong to the account. The mock takes the photo as a data URL of up to 2 MB. This is provisional: a real upload should go through a checked file upload and return an address.

`GET /me/preferences` and `PUT /me/preferences` (optional, later) would carry the theme, list length, alert indicator and dashboard layout between computers. They are saved in the browser for now.

The UI shows or hides actions by `permissions`, not role names. The server must check every request again.

### Permissions (Proposed)

The four roles are those of the prototype. The owner has not confirmed who may do what:

| Permission                 | Business admin | Tax preparer | Reception | Document reviewer |
| -------------------------- | -------------- | ------------ | --------- | ----------------- |
| `customers.manage`         | Yes            | Yes          | Yes       |                   |
| `customers.change_access`  | Yes            | Yes          |           |                   |
| `customers.contact`        | Yes            | Yes          | Yes       |                   |
| `engagements.create`       | Yes            | Yes          | Yes       |                   |
| `engagements.update`       | Yes            | Yes          |           |                   |
| `engagements.reassign`     | Yes            |              |           |                   |
| `engagements.set_priority` | Yes            |              |           |                   |
| `documents.request`        | Yes            | Yes          | Yes       | Yes               |
| `documents.review`         | Yes            | Yes          |           | Yes               |
| `documents.receive`        | Yes            | Yes          |           | Yes               |
| `documents.release`        | Yes            | Yes          |           |                   |
| `tickets.manage`           | Yes            | Yes          | Yes       |                   |
| `intake.manage`            | Yes            | Yes          | Yes       |                   |
| `follow_ups.manage`        | Yes            | Yes          | Yes       | Yes               |
| `appointments.manage`      | Yes            | Yes          | Yes       |                   |
| `guest_links.manage`       | Yes            | Yes          | Yes       |                   |
| `notes.create`             | Yes            | Yes          | Yes       | Yes               |
| `cases.prepare`            | Yes            | Yes          |           |                   |
| `cases.review`             | Yes            | Yes          |           |                   |
| `billing.view`             | Yes            | Yes          |           |                   |
| `billing.manage`           | Yes            |              |           |                   |
| `relationships.manage`     | Yes            | Yes          |           |                   |
| `memberships.manage`       | Yes            |              |           |                   |
| `reports.view`             | Yes            |              |           |                   |
| `practice.manage`          | Yes            |              |           |                   |

Gaps to settle:

- These limit actions, not records. The mock shows every customer to every role. The server should also limit preparers to authorized cases and reviewers to approved queues.
- `documents.receive` covers recording paper and simulated arrivals. Reception does not have it, so reception cannot record paper handed in at the desk. The owner must approve that first.
- `documents.review` covers opening, matching, scanning, verifying, rejecting and reopening a document. Every role may see the lists, but not open a file.
- When creating an engagement, choosing another owner needs `engagements.reassign`, and marking it urgent needs `engagements.set_priority`, except for a CRA letter. Anyone who may create it can assign it to themselves or leave it unassigned.
- `intake.manage` covers saving, submitting and correcting an intake. Every role may read one. Reception has it because most customers answer by phone or at the desk. Completing a follow-up about an answer also needs `engagements.update`, so reception cannot settle it. The same applies to a correction from a preparation check. When reception corrects such an answer, the follow-up stays open for a preparer or admin. Confirmed by the owner on 2026-12-17.

- `appointments.manage` covers booking, moving, completing and cancelling. Every role may read the schedule. `guest_links.manage` covers making and revoking a link.
- `documents.release` covers approving, recording and withdrawing a customer copy. Verifying a document does not include it.
- `tickets.manage` covers recording, assigning, answering and closing a request. Every role may read one and add an internal note. Checking the deadline on a notice needs `cases.prepare`.
- `cases.prepare` covers decisions about checks, the working file, sending to review, the customer's authorization, and requesting and checking a signature. `cases.review` covers approving, returning and reopening. Having both never allows someone to approve their own work. Every role may read a preparation.
- `billing.view` covers reading, printing and downloading. `billing.manage` covers drafts, issuing and recording payments. Without `billing.view`, billing entries are left out of a customer's activity too.

**Escalation (Proposed, not built):** staff who cannot reassign or change priority send a request with a reason. Only a supervisor with the permission approves it or makes the change. The server records the requester, approver, target, reason, old and new values, outcome and time. This needs something like `POST /engagements/{id}/escalations` and a required `reason` on those changes.

## Main records (Proposed)

### Customer

```json
{
  "id": "cus_example",
  "reference": "WT-1042",
  "type": "individual",
  "displayName": "Selam Bekele",
  "email": "selam@example.com",
  "phone": "416-555-0100",
  "preferredLanguage": "en",
  "preferredChannel": "whatsapp",
  "province": "ON",
  "accessMode": "staff_assisted",
  "identityVerified": false,
  "firstChannel": "walk_in",
  "contactRestricted": false,
  "contactVerified": true,
  "consents": {
    "whatsapp": "express",
    "sms": "unknown",
    "email": "implied_review"
  },
  "craAccess": "unchecked",
  "customerSince": 2022,
  "loyalty": { "tier": null, "referrals": 0 },
  "version": 1
}
```

- `type`: `individual`, `corporation`
- `accessMode`: `staff_assisted`, `guest`, `registered`
- `firstChannel`: how the customer first came to WadoTax. It is separate from `preferredChannel`, which the customer chooses
- `craAccess`: the firm's access to this customer at the CRA. The codes are those of `craAuthorization`. How the two relate is open

In `GET /customers`, `phone` and `email` are replaced by `phoneHint` (`•••-•••-0142`) and `emailHint` (`s•••@example.com`), and `openEngagements` gives the number of open services. The filters are `accessMode`, `preferredLanguage` and `type`. `search` matches the name, reference, email and phone, with or without dashes.

`GET /customers/{id}/position` takes the same filters and returns `{ "position": 4, "totalCount": 24, "previousId": "…", "nextId": "…" }`, for moving through a list one customer at a time.

#### When staff may contact a customer

Access mode, preferred channel, verified recipient and consent are four different facts. None implies another. The checks, in order:

| Check                                                                                       | Reason code  |
| ------------------------------------------------------------------------------------------- | ------------ |
| `contactRestricted` is false                                                                | `restricted` |
| There is a phone or email for the channel                                                   | `no_address` |
| `contactVerified` is true: staff confirmed that the details are theirs                      | `unverified` |
| WhatsApp and SMS need `express` consent. Phone and email are blocked only by `unsubscribed` | `no_consent` |

- Consent states: `unknown`, `express`, `implied_review`, `unsubscribed`, `not_eligible`.
- The server checks again before sending, and returns 409 `contact_blocked` with the reason in `fields.channel`.
- Who may set or clear a restriction, how details are verified and how consent is recorded are not defined, so the screens only show them. Legal review should confirm the consent rules.
- A matching phone number, a family link or a company membership never gives access to a record.

A SIN is never part of this response. If staff must view or enter one, it needs a separate, audited operation designed by Developer 1.

### Engagement

```json
{
  "id": "eng_example",
  "reference": "E-3201",
  "customerId": "cus_example",
  "organizationId": null,
  "organization": null,
  "service": "personal_t1",
  "taxYear": 2026,
  "periodStart": null,
  "periodEnd": null,
  "stage": "open",
  "status": "intake",
  "priority": "normal",
  "dueOn": "2026-12-16",
  "intakeChannel": "whatsapp",
  "assignedTo": null,
  "owner": null,
  "onHold": false,
  "craAuthorization": "unchecked",
  "openedAt": "2026-12-10T15:00:00Z",
  "closedAt": null,
  "customer": {
    "id": "cus_example",
    "reference": "WT-1042",
    "displayName": "Selam Bekele",
    "accessMode": "staff_assisted",
    "identityVerified": false
  },
  "version": 1
}
```

- `reference`: the customer's `WT-` number is permanent. Each engagement has its own `E-` number
- `service`: `personal_t1`, `corporate_t2`, `gst_hst`, `bookkeeping`, `cra_letter`, `form`
- `periodStart`, `periodEnd`: the fiscal, reporting or service period for T2, GST/HST and bookkeeping. Both or neither; empty means not confirmed yet
- `priority`: `normal`, `urgent`
- `dueOn`: the date of the next action, not the legal filing deadline
- `owner`: the assigned person's `id` and `displayName`, so that a list needs no second request
- `stage`: what staff record: `inquiry`, `open`, `in_progress`, `awaiting_reply`. While it is `open`, the status comes from the table below. Otherwise the status is the stage
- `craAuthorization`: `unchecked`, `verified`, `pending`, `not_needed`
- `customer`: a short summary, so that a list needs no second request
- `intake`: a summary with `state` (`not_started`, `draft` or `submitted`), `unanswered`, `openQuestions`, `savedAt` and `submittedAt`
- `preparation`: a summary of the [preparation](#preparation): `state`, `revision`, `confirmed`, `flagged`, `total`, `reviewer` and `filingStatus`
- `closedAt`: set when the work is finished. Lists leave out closed engagements unless `includeClosed=true`
- `status`: the server calculates and returns it. The prototype covers only the stages before preparation:

| Code                | Prototype label | Prototype rule                                  |
| ------------------- | --------------- | ----------------------------------------------- |
| `intake`            | Intake          | Identity not verified or answers not confirmed  |
| `follow_up`         | Follow-up       | An answer needs a check, or staff placed a hold |
| `missing_documents` | Missing files   | A required document is missing                  |
| `review`            | Review          | A received document awaits staff review         |
| `ready`             | Ready           | Every document is accepted or not needed        |

The rules are checked in that order, and review takes priority over missing documents. "Ready" means preparation can start. It never means authorization to file. What happens during `in_progress` is in [Preparation](#preparation). It does not change the status.

#### One engagement for the same work

Confirmed by the owner. The server must enforce these and return 409 with the existing reference in `fields`:

| Service              | Only one for each                                                    |
| -------------------- | -------------------------------------------------------------------- |
| `personal_t1`        | Customer and tax year. Individuals only. Self-employment is included |
| `corporate_t2`       | Organization and fiscal period                                       |
| `gst_hst`            | Customer and reporting period                                        |
| `bookkeeping`        | Customer and service period                                          |
| `cra_letter`, `form` | No limit                                                             |

### Document requirement

```json
{
  "id": "req_example",
  "engagementId": "eng_example",
  "key": "t4_slips",
  "label": "T4 employment slips",
  "suggested": true,
  "status": "missing",
  "requestedAt": null,
  "replacementReason": null,
  "documentIds": [],
  "documents": [],
  "engagement": {
    "id": "eng_example",
    "reference": "E-3201",
    "service": "personal_t1",
    "taxYear": 2026,
    "closedAt": null
  },
  "version": 1
}
```

`requestedAt` is set when staff ask the customer for the file.

`status`: `missing`, `received`, `accepted`, `not_needed`

The server works the status out from the documents. One verified document makes the item `accepted`. Otherwise a document that waits for a scan or review makes it `received`. With only rejected documents it is `missing` again, and `replacementReason` says why the last one was rejected. So rejecting one copy never reopens an item that another verified copy satisfies. Staff can only switch between `missing` and `not_needed`.

### Document

```json
{
  "id": "doc_example",
  "reference": "D-7001",
  "fileName": "sample-slips.pdf",
  "sizeKb": 248,
  "pages": null,
  "source": "whatsapp",
  "status": "to_review",
  "receivedAt": "2026-12-08T14:10:00Z",
  "engagementId": "eng_example",
  "requirementKey": "t4_slips",
  "requirementLabel": "T4 employment slips",
  "rejectionReason": null,
  "case": { "id": "eng_example", "reference": "E-3201", "customer": {} },
  "version": 1
}
```

One requirement can have several documents, through `documentIds`. A document belongs to one engagement and one requirement, or to none. `case` is a summary of the engagement and its customer, and is `null` without one.

- `source`: `whatsapp`, `email`, `paper`, `portal`, `guest`
- `rejectionReason`: `unreadable`, `wrong_period`, `wrong_document`, `duplicate`, `unsupported`

| `status`        | Meaning                                             | Next                                            |
| --------------- | --------------------------------------------------- | ----------------------------------------------- |
| `unmatched`     | The sender or case is not confirmed                 | Match to a case, or reject                      |
| `awaiting_scan` | Paper is recorded and has no scan yet               | Attach a scan with the same number of pages     |
| `to_review`     | Linked, and waits for a person                      | Verify, reject, or remove from the case         |
| `on_hold`       | Failed a check. It has no preview                   | Reject. Nothing in the interface can release it |
| `verified`      | A person checked customer, period, type, legibility | Reopen                                          |
| `rejected`      | Not usable. It stays on record with its reason      | Reopen                                          |

One document, from `GET /documents/{id}`, also has `location` (where the paper is kept), `holdReason`, `hasPreview`, `hasVerifiedCopy` (another document already satisfies the item), `duplicateOf` and `history`. Each history entry has `event`, `detail`, `at`, `actorType` and `actorName`. Entries are never changed or removed.

#### Arrivals and matching

- Every source goes through the same steps and keeps its source, its event ID, the time and who recorded it.
- The same event ID is processed once. A repeated webhook returns the document that already exists.
- A phone number, email address, file name or customer name is never proof. The server may suggest a case, but only a person links a document to one. Until then it appears in no customer record.
- Matching and verifying send `confirmed: true`. Every change sends `version`, and a stale one returns 409.
- A closed engagement accepts no documents or decisions.

### Invoice

```json
{
  "id": "inv_example",
  "reference": "INV-3201",
  "engagementId": "eng_example",
  "customerId": "cus_example",
  "state": "issued",
  "status": "partial",
  "issuedOn": "2026-12-01",
  "issuedByName": "Example Staff",
  "dueOn": "2026-12-22",
  "billTo": {
    "name": "Selam Bekele",
    "reference": "WT-1042",
    "organization": null
  },
  "taxMode": "added",
  "taxRate": 130000,
  "lines": [
    {
      "description": "Personal T1 · 2025",
      "quantity": 1,
      "unitCents": 10000,
      "amountCents": 10000
    }
  ],
  "subtotalCents": 10000,
  "taxCents": 1300,
  "totalCents": 11300,
  "paidCents": 5000,
  "balanceCents": 6300,
  "currency": "CAD",
  "version": 2
}
```

- Every amount is in whole cents. `taxRate` is in parts per million, so 13% is 130000 and 14.975% is exact too. The server sets it. The request only chooses `taxMode`: `added`, `included` or `none`.
- The tax is rounded once for the whole invoice, half a cent up. With `included`, the total stays the quoted price and the tax is worked out from it.
- `state` is recorded: `draft` or `issued`. `status` is calculated: `draft`, `unpaid`, `partial`, `overdue` or `paid`. An invoice with a balance after its due date is `overdue`, even if part of it is paid.
- A draft may be incomplete. Issuing needs a total above zero, a due date from today, `confirmed: true` and the latest version. It then fixes `billTo`, the lines and the tax. A later change returns 409.
- `paidCents` and `balanceCents` are added up from the payments and never stored. The balance of a draft is 0.
- The summary has `invoicedCents`, `receivedCents`, `outstandingCents` and `overdueCents`, without drafts.
- Lists take `status` (also `outstanding`), `sort` (`number`, `customer`, `status`, `due`, `total`, `balance`), `direction`, `customerId` and `engagementId`. `GET /invoices/{id}` adds `payments` and `history`.
- An engagement can have several invoices. Numbers come from the server and are never reused.

### Payment

```json
{
  "id": "pay_example",
  "customerId": "cus_example",
  "amountCents": 5000,
  "method": "e_transfer",
  "reference": "DEMO-310",
  "receivedOn": "2026-12-14",
  "recordedByName": "Example Staff",
  "recordedAt": "2026-12-14T15:00:00Z"
}
```

- A record of money that staff say was received. It charges nobody, and no card or bank number belongs in it.
- `method`: `e_transfer`, `card`, `cash`, `cheque`. The `reference` is optional only for cash.
- The server stores which invoice each payment covers as allocations. For now there is always one.
- The amount is above 0 and at most the balance. The date is not in the future.
- The same money is not recorded twice: the invoice's version must be the latest, an `Idempotency-Key` repeats the first answer, and a reference is unique within its method.
- A payment changes only its invoice. It never reads or changes the stage, the review or the filing of a case.

### Preparation

The checks, review and authorization of one engagement. The server creates it when the stage becomes `in_progress`.

```json
{
  "engagementId": "eng_example",
  "state": "preparing",
  "filingStatus": "not_filed",
  "revision": 1,
  "checks": [
    {
      "key": "income",
      "label": "Income sources",
      "question": "Does the return include every income source reported?",
      "hint": "Compare the intake selections with the working file.",
      "evidence": {
        "text": "2 supporting documents are verified.",
        "facts": [["How did you earn income?", "Employment"]],
        "documents": [],
        "source": "Document center · 2 of 2 verified",
        "stamp": "k3x9"
      },
      "blockers": [],
      "decision": "correction",
      "reason": "mismatch",
      "note": null,
      "decidedBy": "Example Staff",
      "at": "2026-12-17T15:00:00Z"
    }
  ],
  "workingFile": null,
  "reviewer": null,
  "reviewers": [{ "id": "usr_example", "displayName": "Example Reviewer" }],
  "mayReview": false,
  "approval": null,
  "authorization": null,
  "history": [],
  "version": 3
}
```

| `state`                  | Meaning                                                   |
| ------------------------ | --------------------------------------------------------- |
| `not_started`            | The case is not in progress yet. The checks are a preview |
| `preparing`              | Checks are being decided                                  |
| `in_review`              | A chosen colleague reviews one revision                   |
| `awaiting_authorization` | Approved. The customer has not authorized it yet          |
| `approved`               | Approved, for a service without a return to file          |
| `ready_to_file`          | Approved and authorized. Not filed                        |
| `completed`              | The engagement is closed                                  |

- The checks come from the service, the company, the period, the intake and the checklist. The texts are samples.
- `stamp` identifies the evidence on screen. A decision sends it back, and evidence that changed since returns 409 `stale_record`.
- `decision`: `confirmed`, `correction`, `follow_up`, or `changed` when the evidence is no longer what was confirmed. Documents that are not verified, uncertain answers and a missing working file are `blockers`, and stop a confirmation.
- A correction or follow-up needs `reason`, `assignedTo` and `dueOn`, and creates a follow-up with a `checkKey`. Confirming that check needs a `resolution` and completes the follow-up.
- If evidence changes during or after the review, the server starts a new revision, and the approval and authorization no longer count. Returning or reopening does the same.
- The reviewer is named when the work is sent. The server refuses anyone who decided a check, attached the working file or sent it. `reviewers` lists who is left, and `mayReview` says whether the current person may decide.
- T1, T2 and GST/HST returns need an authorization for one `revision`. It exists only when staff [verified a signature](#signature-request-proposed), and has its `signatureId`, `method` (`signed_in_person`, `portal_approval` or `e_signature`) and `signedOn`. Staff cannot record one themselves. `signed_form` exists only in earlier records.
- `hasInvalidAuthorization` says that an earlier authorization no longer counts, or never had a checked signature. `authorization` is then `null`.
- `filingGap` is `no_form` (GST/HST) or `quebec` while nobody has decided what such a return needs. It then stays in `awaiting_authorization`. `null` otherwise.
- `filingStatus`: `not_applicable`, `not_tracked` (earlier work), `not_filed` or `ready_to_file`. No operation goes further.
- `history` keeps every decision with its actor, time, revision, reason and evidence. Nothing removes an entry.

### Activity

One history for each customer. The newest entry comes first.

```json
{
  "id": "act_example",
  "customerId": "cus_example",
  "engagementId": "eng_example",
  "kind": "whatsapp",
  "direction": "outbound",
  "subject": null,
  "body": "Your file is ready for review.",
  "actorId": "usr_example",
  "actorName": "Example Staff",
  "occurredAt": "2026-12-16T15:00:00Z"
}
```

- `kind`: `preparation_submitted`, `preparation_returned`, `preparation_approved`, `authorization_requested`, `authorization_recorded`, `invoice_issued`, `payment_recorded`, `intake_started`, `intake_submitted`, `intake_reopened`, `note`, `phone`, `email`, `whatsapp`, `sms`, `file_request`, `document_received`, `document_reviewed`, `engagement_opened`, `engagement_assigned`, `engagement_updated`, `preferences_updated`, `access_changed`, `follow_up_scheduled`, `follow_up_updated`, `follow_up_completed`, `follow_up_reopened`, `appointment_booked`, `appointment_moved`, `appointment_completed`, `appointment_cancelled`, `guest_link_created`, `guest_link_revoked`
- Billing entries name the invoice and never an amount. Only people with `billing.view` receive them.
- The server writes the entry as part of the change itself. Screens create only notes and communications.
- This is a working history for staff. The audit log is separate and belongs to Developer 1.
- An outbound message has `delivery`. It is always `not_sent` for now. A real provider needs queued, sent, delivered and failed.

### Conversation (Proposed)

A conversation is a customer's messages, calls and notes. It is read from the activity and stores nothing except how far the team has read.

- `GET /conversations` takes `search` and `unread`. Each item has the `customer` summary, the `latest` entry and the number of `unread` messages. `counts` has `all` and `unread`.
- `GET /conversations/{customerId}` returns what is needed to answer: `channels`, each with its `block` reason, a masked `destination` and `templates`; the open `work` with its `missing` documents; `unread`, `openTasks` and `appointments`.
- `templates` is a list when WhatsApp allows approved templates only, which is 24 hours after the customer last wrote. Otherwise it is `null`. A message then has `templateKey` and no `body`, and the server writes the text. The server checks the window again when sending.
- `POST /conversations/{customerId}/read` has the newest `activityId` that was shown, so a message that arrives meanwhile stays unread. Unread is one state for the whole team, and only someone with `customers.contact` changes it.

### Follow-up

```json
{
  "id": "fol_example",
  "customerId": "cus_example",
  "engagementId": null,
  "task": "Confirm the new address",
  "source": "manual",
  "questionKey": null,
  "checkKey": null,
  "requirementKey": null,
  "appointmentId": null,
  "dueOn": "2026-12-18",
  "priority": "normal",
  "remind": true,
  "status": "open",
  "assignedTo": "usr_example",
  "ownerName": "Example Staff",
  "completedAt": null,
  "version": 1
}
```

- `questionKey`: set when the follow-up is about an intake answer. The task names the question and never the answer.
- This is the only store of tasks. `source` is calculated from the other fields: `manual`, `intake`, `preparation`, `document`, `appointment` or `callback`. A task points to the work and never copies it.
- `status`: `open`, `done`, `cancelled`. The date is today or later. Without `assignedTo`, the owner is the person who creates it.
- `mayComplete`, `mayReopen` and `mayEdit` come from the server, for the person who asks.
- A file that arrives makes one `document` task for its item, with no second one while the first is open. It ends when the item is decided, and cannot be completed by hand.
- An `appointment` task follows its appointment. Completing it does not complete the appointment.
- A `callback` task has a `callbackTopic`: `document`, `questions`, `appointment`, `billing` or `cra_letter`. A customer asked for it in the portal. It has no owner, and there is one open at most for each customer.
- `remind` is for staff, on the due date. Nothing is sent to the customer.
- `GET /follow-ups` takes `view` (`open`, `today`, `overdue`, `done`, `reminders`), `ownerId`, `search`, `customerId` and `engagementId`, and returns `viewCounts` for every view.
- The dashboard's `follow_ups` view still counts engagements with the status `follow_up`, which is a different thing. Decide whether to join or rename them.

### Appointment (Proposed)

```json
{
  "id": "apt_example",
  "customerId": "cus_example",
  "engagementId": "eng_example",
  "assignedTo": "usr_example",
  "kind": "office",
  "startsAt": "2026-12-18T14:30:00Z",
  "date": "2026-12-18",
  "time": "09:30",
  "minutes": 30,
  "status": "booked",
  "confirmedAt": null,
  "mayComplete": false,
  "version": 1
}
```

- `kind`: `office`, `phone`. `status`: `booked`, `completed`, `cancelled`. A request has `date` and `time` in Toronto, and the server stores `startsAt`.
- `GET /appointments/availability` takes `date`, `assignedTo`, `customerId` and `exceptId`. Each time has a `reason`: `null`, `past`, `staff_busy` or `customer_busy`. It names nobody.
- The list is a hint. The server must check again in one transaction, and answers 409 `conflict` with the reason in `fields.time`. Two people who book at once must not both succeed.
- Booking and its preparation task are saved together, as are moving and cancelling. A repeated request must not book twice.
- A phone appointment follows the [contact rules](#when-staff-may-contact-a-customer) for calls. An office visit is allowed for a restricted customer.
- `confirmedAt`: when the customer confirmed, in the portal or through staff. Confirming twice changes nothing. A new time or kind clears it, and a new staff member does not.
- It can be completed on its day or later. Opening hours and length are samples.

### Relationships and organizations

`GET /customers/{id}/relationships` returns:

```json
{
  "people": [
    {
      "id": "rel_example",
      "version": 1,
      "kind": "spouse",
      "authorized": false,
      "customer": {
        "id": "cus_other",
        "reference": "WT-1041",
        "displayName": "Example Person"
      }
    }
  ],
  "organizations": [
    {
      "id": "mem_example",
      "version": 1,
      "state": "verified",
      "scope": "services",
      "access": "services",
      "mayStart": true,
      "role": "director",
      "verified": true,
      "organization": {
        "id": "org_example",
        "reference": "ORG-027",
        "displayName": "Example Logistics Ltd.",
        "fiscalYearEnd": "06-30",
        "customerId": null
      }
    }
  ],
  "company": null
}
```

- An organization has its own ID and is independent of its people. `customerId` is set when the company also has a customer record. `company` is filled on that record, with its members.
- `verified` means that staff confirmed the membership. `authorized` means that staff recorded permission to discuss each other's file. Neither shares any data by itself.

**Work for a company.** An engagement for a T2, GST/HST or bookkeeping can name an `organizationId`. Two engagements are the same work when the organization, service and period match, whoever asked for it.

| Customer                                              | Result                                                                            |
| ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| A corporation                                         | The server fills in the corporation's own organization                            |
| A person with verified company service authority      | Accepted, and the work stays on that person's record                              |
| The same, but the company has its own customer record | 422: start it on the company's record                                             |
| A person without current service authority            | 422 on `organizationId`. The answer is the same for a company that does not exist |

- A person's T2 always needs `organizationId` and both fiscal dates. The same work under another person returns 409 without naming that person or their engagement.
- Registering a corporation also creates its organization. Who may act for a new company is not verified at that point.
- Not decided: which membership roles give authority, and who verifies a membership.

### Ticket

Questions and requests that are not a paid service. A case is optional.

- `id`, `reference` (`T-502`), `version`, `customerId`, `engagementId` or `null`, `subject`, `status` (`open`, `closed`), `assignedTo`, `priority`, `dueOn`, `escalatedAt`.
- `kind`: `question`, `billing`, `correction`, `complaint`, `form` or `cra_letter`.
- `channel` is how it arrived, and `activityId` the message it came from. Neither changes later.
- `notice`, for a letter only: `customerDate` is what the customer read on it. `kind`, `period`, `deadline`, `reviewedAt` and `reviewedBy` come from a qualified person. The server never works out a deadline from the customer's date.
- A letter is urgent from the start and cannot be closed before its deadline is checked (422).
- `disposition` on closing: `answered`, `service_started` (needs a linked case), `no_action` or `duplicate`. Reopening keeps the history.
- `entries`: `message` (customer), `reply` (team, for the customer), `note` (internal) and `event`. Customers get `message` and `reply` only. The server leaves the others out of the answer, not the screen.
- `reply` tells staff how an answer reaches the customer, or the reason it cannot. A restricted contact gets none.
- A ticket has one open task. A retry makes neither a second ticket nor a second task. Closing ends the task.
- An attachment is a normal document with a `ticketId`. It waits for review and can be matched only to a case of the same customer.
- `subject` and `body` are refused when they look like a SIN.

### Signature request (Proposed)

Asks one person to sign the form for one approved revision. The request and its evidence are not the authorization. Only `verify` authorizes a return.

- `id`, `version`, `engagementId`, `revision`, `form` (`t183`, `t183corp`), `signerId`, `method` (`portal`, `email`, `paper`), `expiresAt` (7 days), `signedAt`, `signedOn`, `help`, `reason`, `evidence` and `history`.

| `state`      | Meaning                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| `pending`    | Waits for the signer                                                          |
| `signed`     | Evidence arrived. Staff have not checked it, and nothing is authorized        |
| `verified`   | Staff compared the evidence. The revision is authorized                       |
| `expired`    | The time ended                                                                |
| `declined`   | The signer said no                                                            |
| `void`       | Staff ended it: wrong details, another method or evidence that does not match |
| `superseded` | The approved revision changed. The record stays and authorizes nothing        |

- The signer is the customer for a T1, and a verified director with the `services` scope for a T2. GST/HST and Quebec have no form, so `gap` is `no_form` or `quebec`, and the return cannot become ready to file. Neither is exempt: the owner must review what they need first.
- `block` is `restricted`, `authority`, `contact_changed` or `unverified`. It is checked when the request is made, opened, signed and verified. A change of email or phone stops an open request for good, also when the old details return. The same goes for a director whose link was revoked and confirmed again. Compare a counter of contact changes and the ID of the link, not the values. Releases follow the same rule.
- Only `portal` needs an account. `email` gives a one-time token for `/sign#token`, which opens this document only. It is a separate grant from a guest link.
- For paper, staff record the pages, the place and the date. No operation lets staff sign.
- A new request replaces a pending one. Signed evidence must be checked or voided first. Nothing is deleted.
- Needing staff, such as evidence to check, help, paper or a decline, makes one task.

### Release (Proposed)

A copy for one recipient. Approval, delivery and opening are three facts.

- `id`, `version`, `engagementId`, `recipientId`, `method` (`portal`, `protected_email`, `pickup`), `files`, `approvedBy`, `approvedAt`, `deliveredAt`, `openedAt`, `withdrawnAt`.
- `state`: `approved`, `released` (in the portal), `opened`, `delivered`, `on_hold` or `withdrawn`.
- The server lists the files that may be chosen: the approved work, a verified signed form and verified documents of this case. Drafts, unchecked, rejected, held and unmatched files, certificates and notes are never in the list.
- The recipient is the customer, or for a company also a verified member with a fitting scope.
- A changed contact, revision, file or authority puts an open copy `on_hold`. The record stays. Each opening checks all of it again.
- A protected email is recorded by staff after it was sent elsewhere. Nothing is sent.

### Staff user

```json
{
  "id": "usr_example",
  "displayName": "Example Preparer",
  "userType": "staff",
  "roles": ["tax_preparer"],
  "active": true
}
```

`roles`: `business_admin`, `reception`, `tax_preparer`, `document_reviewer`

## Work after "ready" (Proposed)

Intake, work, filing and billing are separate facts about an engagement. Preparation, review and authorization work in the mock, as described in [Preparation](#preparation). Filing does not.

- The stage stays `in_progress` from the start of the work until it is completed. `awaiting_reply` means waiting for the customer's answer, not for approval, and pauses the decisions.
- `filingStatus` still needs `submitted`, `accepted` and `rejected`. Submitted, accepted and assessed are different events. An assessment arrives later and may change the amounts.
- Still to decide: from `rejected` back to preparation, a customer who withdraws an approval, cancelled work, reopening completed work, and the completion criteria for each service. Nothing in the mock completes a case.

### Required before filing (Step 26)

The owner confirmed this rule on 2026-12-17. The mock follows it in `authorizesFiling` (`src/lib/workflow/signatures.js`). The screens only explain it, so **the API must enforce all of it**:

1. Work out `ready_to_file` from the records on every read. Never accept it, or an authorization, from a client or a staff role, also not from an admin.
2. Require a signature request that is `verified`, on the form of the service, for the same customer or company, engagement, period and approved revision, from someone who may still sign.
3. Require complete evidence: the signed file and the provider's certificate for an electronic signature, and the scan, pages and place for paper. Check the provider's events and the checksum of the files before `verified`.
4. A receipt of paper, a signature that nobody checked, a phone call, an intake, an engagement agreement or access to the CRA account authorizes nothing.
5. Refuse `pending`, `signed`, `expired`, `declined`, `void` and `superseded`. A director whose link was revoked no longer authorizes, also after the signature was verified.
6. Check it again in the same transaction that records a filing, and answer 409 `conflict` when it fails.
7. Earlier approvals without such a signature do not count. When data is moved, keep them as history and mark them as not authorized.
8. GST/HST and Quebec returns stay blocked until the owner decided what they need. No default and no exemption.
9. Write each verification, refusal and end of an authorization to the audit record, with the actor and the time.

Still open: whether a change of contact details after a signature was verified matters (today it does not), and how a customer takes back an approval. Today staff reopen the work, which starts a new revision.

**Adjusting a filed T1.** The filed return stays unchanged. The proposal is a linked adjustment with `originalEngagementId`, a reason, an owner, a date and evidence. It is never a second original T1.

**Confirming a period.** The proposal is that staff enter the dates, and a tax lead or authorized preparer confirms them. This needs `periodConfirmedBy` and `periodConfirmedAt`. Until then the screens say when a period is missing and never assume the calendar year.

## Phase 1 endpoints (Proposed)

| Method and path                               | Purpose                                             |
| --------------------------------------------- | --------------------------------------------------- |
| `GET /me`                                     | Current user and permissions                        |
| `PATCH /me`                                   | Own name, work phone and photo                      |
| `GET /dashboard/summary`                      | Counts for the dashboard and menu                   |
| `GET /dashboard/trends`                       | Daily history of the four main counts               |
| `GET /customers`                              | Search customers                                    |
| `POST /customers`                             | Register a customer                                 |
| `GET /customers/{id}`                         | Customer 360 summary                                |
| `PATCH /customers/{id}`                       | Update a customer or their access mode              |
| `POST /customers/duplicate-check`             | Find [possible matches](#registering-a-customer)    |
| `GET /engagements`                            | Work queue                                          |
| `POST /engagements`                           | Open an engagement                                  |
| `GET /engagements/{id}`                       | Engagement details                                  |
| `PATCH /engagements/{id}`                     | Assignment or staff hold                            |
| `GET /engagements/{id}/intake`                | Question definitions and saved answers              |
| `PUT /engagements/{id}/intake/draft`          | Save incomplete answers                             |
| `POST /engagements/{id}/intake/submit`        | Validate and confirm answers                        |
| `POST /engagements/{id}/intake/reopen`        | Correct a submitted intake                          |
| `GET /engagements/{id}/document-requirements` | Document checklist                                  |
| `PATCH /document-requirements/{id}`           | Accept or mark as not needed                        |
| `POST /document-requirements/{id}/uploads`    | Start a secure upload                               |
| `GET /documents`                              | All documents, with `view`, `source` and search     |
| `POST /documents`                             | Record an arrival or a paper receipt                |
| `GET /documents/{id}`                         | One document, its case and its history              |
| `POST /documents/{id}/{action}`               | scan, match, unmatch, verify, reject or reopen      |
| `GET /documents/{id}/download`                | Short-lived, authorized access to a file            |
| `GET /document-folders`                       | Progress of each engagement's checklist             |
| `GET /missing-documents`                      | Outstanding items of all open work                  |
| `GET /document-requests`                      | Requests and what has arrived since                 |
| `GET /document-activity`                      | Every document event, newest first                  |
| `POST /engagements/{id}/document-requests`    | Ask the customer for missing files                  |
| `GET /preparations`                           | Cases to prepare and review, with `view`            |
| `GET /engagements/{id}/preparation`           | Checks, review, authorization and history           |
| `POST /engagements/{id}/preparation/{action}` | One change. See [services](#frontend-services-mock) |
| `GET /invoices`, `POST /invoices`             | Invoices, and a new draft                           |
| `GET /invoices/summary`                       | Invoiced, received, outstanding and overdue         |
| `GET /invoices/{id}`, `PATCH /invoices/{id}`  | One invoice. Only a draft can change                |
| `POST /invoices/{id}/issue`                   | Fix and issue a draft                               |
| `POST /invoices/{id}/payments`                | Record money that was received                      |
| `GET /payments`                               | Every payment, by customer or search                |
| `GET /customers/{id}/position`                | Place in a filtered list                            |
| `GET /customers/{id}/document-requirements`   | Checklists of all open work                         |
| `GET /customers/{id}/activity`                | History, with `engagementId` and `kinds` filters    |
| `POST /customers/{id}/notes`                  | Add an internal note                                |
| `POST /customers/{id}/communications`         | Record or send a message, email or call             |
| `GET /customers/{id}/relationships`           | Family links and companies                          |
| `GET /customers/{id}/tickets`                 | Support tickets                                     |
| `GET /follow-ups`, `POST /follow-ups`         | Every staff task, by view, owner or customer        |
| `PATCH /follow-ups/{id}`                      | Change the owner, date, priority or reminder        |
| `POST /follow-ups/{id}/complete`, `…/reopen`  | Finish a task, or open it again                     |
| `GET /conversations`                          | The shared inbox                                    |
| `GET /conversations/{customerId}`             | Channels, templates and open work of one customer   |
| `POST /conversations/{customerId}/read`       | Read up to one message                              |
| `GET /appointments`, `POST /appointments`     | The schedule, and a new booking                     |
| `GET /appointments/availability`              | Free times of one day                               |
| `PATCH /appointments/{id}`                    | Another time, person or kind                        |
| `POST /appointments/{id}/{action}`            | complete or cancel                                  |

### Dashboard

`GET /dashboard/summary` covers open work, including inquiries:

```json
{
  "asOf": "2026-12-16",
  "metrics": {
    "active": {
      "count": 24,
      "assignedToMe": 8,
      "dueToday": 5,
      "overdue": 1,
      "staffAssisted": 15
    }
  },
  "views": { "all": 29, "active": 24, "alerts": 3 },
  "byService": { "personal_t1": 11 },
  "byAccessMode": { "staff_assisted": 19 }
}
```

- `metrics` has `active`, `inquiries`, `review` and `urgent`. `views` has every `view`. `byService` and `byAccessMode` have every code, including zeros, and each adds up to `views.all`.
- For the menu, it also has `inbox.unread` (conversations), `tasks.open`, `tasks.reminders` and `appointments.today`.
- "Today" is the date in Toronto.

`GET /dashboard/trends` returns at least 60 days for each metric, oldest first: `{ "metrics": { "active": [{ "date": "2026-12-16", "value": 24 }] } }`. The last value equals the count in the summary. The server needs to store a count each day, because past counts cannot be worked out from current records.

### Intake definition

The server returns the questions, so that staff, guests and portal customers all answer the same ones. `GET /engagements/{id}/intake`:

```json
{
  "engagementId": "eng_example",
  "definitionVersion": "personal_t1-2025-v1",
  "version": 3,
  "state": "draft",
  "step": "activity",
  "savedAt": "2026-12-16T15:20:00Z",
  "savedBy": { "actorType": "staff", "actorName": "Example Staff" },
  "submittedAt": null,
  "returning": true,
  "subject": {
    "displayName": "Example Customer",
    "preferredLanguage": "en",
    "service": "personal_t1",
    "taxYear": 2025,
    "periodStart": null,
    "periodEnd": null,
    "organizationName": null,
    "closed": false
  },
  "steps": [{ "key": "activity", "label": "Income sources" }],
  "questions": [
    {
      "step": "activity",
      "key": "incomeSources",
      "label": "How did you earn income in 2025?",
      "type": "multiple",
      "options": ["employment", "rideshare", "no_income", "unsure"],
      "exclusive": ["no_income", "unsure"],
      "required": true
    },
    {
      "step": "activity",
      "key": "vehicle",
      "label": "Did you use a vehicle for work?",
      "type": "choice",
      "options": ["yes", "no", "unsure"],
      "required": true,
      "showWhen": { "key": "incomeSources", "anyOf": ["rideshare"] }
    }
  ],
  "documents": [
    {
      "key": "mileage_log",
      "label": "Mileage log",
      "when": [{ "key": "vehicle", "anyOf": ["yes"] }]
    }
  ],
  "answers": { "incomeSources": ["employment"] },
  "baseline": {
    "reference": "E-3101",
    "taxYear": 2024,
    "answers": { "incomeSources": ["employment"] }
  },
  "versions": []
}
```

Questions:

- `step`: `details`, `situation`, `activity`, `documents` or `review`. Every service has these five steps, with its own labels. Questions are only in the first three.
- `type`: `choice`, `multiple`, `date` (with `min` and `max`) or `text` (with `maxLength`). Every question accepts `unsure`.
- `showWhen`: ask only after one of these answers. When an answer changes, the answers that depended on it are removed, at any depth.
- `reviewWhen`: the answers that staff must check, or `"any"`. `unsure` always needs a check.
- The server chooses the questions from facts it already has: an earlier completed T1, earlier work, verified identity, a period and a company. It does not send those facts, apart from `returning`.
- `baseline` is the last completed T1 of an earlier year, for personal T1 only. It is shown beside the question and never filled in. Customers do not receive it yet.
- The definitions in `src/lib/workflow/questionnaires.js` are samples until the owner approves them.

Documents:

- A document is needed when any of its `when` conditions is true, or always when it has none. Each appears once.
- `GET /engagements/{id}/document-requirements` follows the saved answers. Files that already arrived stay in the list with `suggested: false` when an answer no longer asks for them. Nothing is deleted.

Saving:

- `PUT …/intake/draft` sends `version`, `definitionVersion`, `step` and all answers. Drafts save shortly after each change, one at a time. A draft may have gaps.
- A retry after a lost connection repeats the same body and `Idempotency-Key`. An old `version` or `definitionVersion` returns 412, and the screen then loads the latest answers.
- The first save turns an `inquiry` into `open`. It never creates an engagement.
- `savedBy` is who entered the answers. It is separate from the customer's access mode, which intake never changes.

Submitting:

- `POST …/intake/submit` needs every visible question answered and `confirmed: true`. A second submission returns 409. It does not authorize a filing.
- Each submission is kept in `versions`, newest first: `number`, `submittedAt`, `submittedBy`, and the questions, answers, `reviewKeys` and document statuses of that moment.
- Every answer to check becomes a [follow-up](#follow-up) with a `questionKey`. The engagement stays in `follow_up` until these are completed or corrected.
- `POST …/intake/reopen` lets staff correct a submitted intake. The answers must be confirmed again, and the earlier version stays.
- No answer changes the customer's profile, the period, the case deadline or who may act for a company. Staff do that separately.

Sensitive answers:

- The question about a changed SIN appears only for customers with a restricted flag. The flag, the number and any expiry date are never sent. Text with nine digits in a row, or that looks like a SIN, is refused.
- Text answers can hold personal details. Keep them out of logs, activity entries and follow-up titles.

### Uploads

An upload link or portal session names one engagement, its scope and its source. With the `upload` scope it can read the labels and statuses of the requested items and add a file, and nothing else: no answers, files, names or history. The reply says only whether the file was accepted.

A file counts as `received` only after the server confirms it. Developer 1 decides storage, scanning, size and type limits.

## Frontend services (mock)

The frontend already works against these operations, using fictional data. This table is for mapping them to the API; the paths are proposals.

| Service operation                                                                                           | Proposed request                                                                  |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `customers.list`, `get`, `create`, `update`                                                                 | `/customers`, `/customers/{id}`                                                   |
| `customers.getPosition`                                                                                     | `GET /customers/{id}/position`                                                    |
| `customers.findMatches`                                                                                     | `POST /customers/duplicate-check`                                                 |
| `engagements.list`, `get`, `create`, `update`                                                               | `/engagements`, `/engagements/{id}`                                               |
| `intake.get`, `saveDraft`, `submit`, `reopen`                                                               | `/engagements/{id}/intake`, `…/draft`, `…/submit`, `…/reopen`                     |
| `documentRequirements.list`, `update`                                                                       | `/engagements/{id}/document-requirements`, `/document-requirements/{id}`          |
| `documentRequirements.request`                                                                              | `POST /engagements/{id}/document-requests`                                        |
| `documents.list`, `get`, `receive`                                                                          | `/documents`, `/documents/{id}`                                                   |
| `documents.attachScan`, `match`, `unmatch`                                                                  | `POST /documents/{id}/scan`, `…/match`, `…/unmatch`                               |
| `documents.verify`, `reject`, `reopen`                                                                      | `POST /documents/{id}/verify`, `…/reject`, `…/reopen`                             |
| `documents.upload`                                                                                          | `POST /document-requirements/{id}/uploads`, for customer sessions                 |
| `documents.listFolders`, `listMissing`                                                                      | `/document-folders`, `/missing-documents`                                         |
| `documents.listRequests`, `listActivity`                                                                    | `/document-requests`, `/document-activity`                                        |
| `preparations.list`, `get`                                                                                  | `/preparations`, `/engagements/{id}/preparation`                                  |
| `preparations.decide`, `attachWorkingFile`                                                                  | `POST …/preparation/decisions`, `…/working-file`                                  |
| `preparations.submit`, `approve`, `sendBack`                                                                | `POST …/preparation/submit`, `…/approve`, `…/return`                              |
| `invoices.list`, `getSummary`, `get`                                                                        | `/invoices`, `/invoices/summary`, `/invoices/{id}`                                |
| `invoices.create`, `update`, `issue`                                                                        | `POST /invoices`, `PATCH /invoices/{id}`, `POST /invoices/{id}/issue`             |
| `invoices.recordPayment`, `payments.list`                                                                   | `POST /invoices/{id}/payments`, `GET /payments`                                   |
| `activity.list`, `notes.create`, `communications.create`                                                    | `/customers/{id}/activity`, `…/notes`, `…/communications`                         |
| `followUps.list`, `create`, `update`                                                                        | `/follow-ups`, `/follow-ups/{id}`                                                 |
| `followUps.complete`, `reopen`                                                                              | `POST /follow-ups/{id}/complete`, `…/reopen`                                      |
| `conversations.list`, `get`, `markRead`                                                                     | `/conversations`, `/conversations/{customerId}`, `…/read`                         |
| `appointments.list`, `get`, `getDay`                                                                        | `/appointments`, `/appointments/{id}`, `/appointments/availability`               |
| `customers.listActions`                                                                                     | `GET /customers/{id}/actions`                                                     |
| `appointments.create`, `move`, `confirm`, `complete`, `cancel`                                              | `POST /appointments`, `PATCH /appointments/{id}`, `POST …/{action}`               |
| `guestLinks.list`, `create`, `revoke`                                                                       | `/engagements/{id}/guest-links`, `DELETE /guest-links/{id}`                       |
| `relationships.addFamily`, `removeFamily`, `organizations`, `addMembership`, `evidence`, `verify`, `revoke` | See Relationship changes below                                                    |
| `reports.list`, `exportCsv`                                                                                 | See Practice reports below                                                        |
| `practice.team`, `updateStaff`, `office`, `updateOffice`, `activity`                                        | See Practice administration below                                                 |
| `relationships.list`, `tickets.list`                                                                        | `/customers/{id}/relationships`, `…/tickets`                                      |
| `tickets.get`, `create`, `update`                                                                           | `/tickets/{id}`, `POST /tickets`, `PATCH /tickets/{id}`                           |
| `tickets.reviewNotice`, `reply`, `addNote`, `close`, `reopen`                                               | `POST /tickets/{id}/notice-review`, `…/replies`, `…/notes`, `…/close`, `…/reopen` |
| `signatures.list`, `create`                                                                                 | `/engagements/{id}/signature-requests`                                            |
| `signatures.recordPaper`, `verify`, `void`                                                                  | `POST /signature-requests/{id}/paper`, `…/verify`, `…/void`                       |
| `releases.list`, `create`                                                                                   | `/engagements/{id}/releases`, `/customers/{id}/releases`                          |
| `releases.recordDelivery`, `withdraw`                                                                       | `POST /releases/{id}/delivery`, `…/withdraw`                                      |
| `serviceOfferings.list`                                                                                     | `GET /service-offerings` (new): services and fees. A fee may be `null`            |
| `staffUsers.list`                                                                                           | `GET /staff-users` (new): for assigning work                                      |
| `currentUser.get`, `update`                                                                                 | `GET /me`, `PATCH /me`                                                            |
| `dashboard.getSummary`, `getTrends`                                                                         | `/dashboard/summary`, `/dashboard/trends`                                         |

Customers use a separate set, in `src/services/customer.js`. See [Guest access and the portal](#guest-access-and-the-portal-proposed).

Not built yet: real uploads, downloads and links that work outside the tab that made them. `sample` in `receive` and `upload` stands in for a file and has no place in the API.

### Registering a customer

`POST /customers/duplicate-check` takes `displayName`, `phone` and `email` in the body, never in the address. It returns the masked customers of `GET /customers`, each with `matchedOn`: `displayName`, `phone` or `email`. A match is a question for staff. It is not proof of identity, because relatives share phones.

`POST /customers` accepts `reviewedMatches`: the IDs that staff compared and ruled out. The server looks again when saving and returns 409 with `fields.matches` if it finds anyone else. In the mock this check runs only when the field is sent. The real server should require it.

- Choosing `guest` or `registered` records how the customer wants to continue. It creates no link, account or access to earlier records.
- `identityVerified` and `contactVerified` start as false, and every consent as `unknown`.
- `firstChannel` is how the customer first came, `intakeChannel` how they asked for this service, and `preferredChannel` how they like to be contacted. The form asks for the address that the preferred contact needs.
- The form asks for a first and last name and sends one `displayName`. Decide whether to store them separately.

**Safe retries.** Starting a service for a new customer is two requests with one `Idempotency-Key`, so the server must keep keys apart by operation. It should also:

- return the first result for a repeated key, and refuse the key when the body is different;
- decide how long keys are kept, and for whom;
- enforce the uniqueness rules in the database, so that two people saving at once cannot both succeed.

One combined request for the customer and the engagement would remove the half-finished state.

### Error codes

| `code`              | Status | `code`               | Status |
| ------------------- | ------ | -------------------- | ------ |
| `validation_failed` | 422    | `guest_link_expired` | 410    |
| `unauthenticated`   | 401    | `stale_record`       | 412    |
| `forbidden`         | 403    | `rate_limited`       | 429    |
| `not_found`         | 404    | `server_error`       | 5xx    |
| `conflict`          | 409    | `contact_blocked`    | 409    |

### Assumptions to confirm

The mock server had to choose a behaviour for these. None is decided.

1. Identity verification and access mode belong to the customer, so they apply to all of that customer's engagements.
2. An engagement's service and tax year cannot change after it is created.
3. Creating an engagement also creates its empty intake, checklist and a draft invoice for the standard fee.
4. The server rebuilds the checklist when answers change. Progress on a document that no longer applies is kept, in case the answer changes back.
5. Paper brought to the office is a document without a file. It is recorded with its pages and location, waits for a scan, and cannot be verified before that.
6. The [uniqueness rules](#one-engagement-for-the-same-work) include closed engagements. A period that is not confirmed is never treated as a duplicate until its dates are entered.
7. Requests with unknown fields are rejected, except for answers to unknown questions, which are dropped.
8. Saving one case takes several requests. If one fails, earlier ones stay saved and the frontend continues from there. A combined request would be safer if staff edit everything on one screen.
9. Starting a service for a new customer is two requests: the customer, then the engagement. If the second fails, the customer stays and a retry continues from there.
10. Staff move a stage only in this order: `inquiry` to `open`; when the status is `ready`, to `in_progress`; then between `in_progress` and `awaiting_reply`.
11. Alerts are urgent or overdue open work, for the whole team.
12. A closed engagement and its checklist are read-only. A change returns 409.
13. A note, message or follow-up may refer only to an engagement of the same customer.
14. A file request goes by email, WhatsApp or SMS, if the [contact rules](#when-staff-may-contact-a-customer) allow that channel. It may list only documents that are still missing.
15. Documents show the checklists of open work. Completed work keeps its own on the case page.
16. Any role may read a customer's activity, relationships and tickets.
17. The year of an engagement with a period is the year in which the period ends.
18. Contact restrictions do not stop staff from starting a service or its intake.
19. Only staff can reopen a submitted intake. A customer asks the team.
20. When a preparer or admin corrects an intake, follow-ups about answers that changed are closed. After a correction by reception they stay open. In both cases, new ones are made for answers that need a check.
21. Intake for a company on a person's record requires verified company service authority each time it is opened.
22. A CRA letter or form is an engagement with an intake, not a support ticket.
23. A scan must have as many pages as the paper that was recorded.
24. A file that looks the same as another in the case is flagged for the reviewer, not rejected.
25. The portal as a source needs a registered customer. A portal or guest upload always names its engagement and requirement.
26. Removing a document from a case returns it to `unmatched`. Both links stay in its history.
27. Only evidence that changed reopens a check. The preparation summary and the working file are needed again for every revision.
28. Evidence is compared when a preparation is read or changed. A real server should do it when the document or answer changes.
29. Whoever reopens approved work needs `cases.review`, and may be the person who approved it.
30. Invoices can be created and paid for completed work, and contact restrictions do not affect them.
31. Case numbers and invoice numbers are separate series. In the fictional data they often look alike.
32. Anyone with `follow_ups.manage` may give a task to any active colleague.
33. Opening a conversation reads it for the whole team.
34. Guest links are refused for a customer whose contact is restricted, and for a completed case. An upload link needs a document that is missing.
35. An upload link takes one file. Afterwards it shows only whether that file was received, and a second file answers 409 `conflict`. If the file is rejected, staff make a new link. A file that is refused at once, such as a ZIP, does not use the link.
36. The portal shows issued invoices and never a draft. It offers only copies that staff released.
37. Review tasks are made for files that arrive from now on, not for older ones.
38. The date of a customer's action is the `dueOn` of its engagement, the date of the next action and not the legal deadline. Confirming a visit is due on the day of the visit.
39. Customers may see that paper was received, and that a document was verified. They see a rejection reason only as one of the fixed reasons, never the note of the reviewer.
40. A reply about a case is given by phone or at the office until there is a sign-in.
41. A call back goes to the whole team, due on the next working day. It is refused when the customer may not be called, and the portal does not say why.
42. The portal shows the last digits of the phone number and part of the email, and changes neither.

## Guest access and the portal (Proposed)

| Method and path                                             | Service operation                                      | Purpose                                     |
| ----------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------- |
| `GET /engagements/{id}/guest-links`                         | `guestLinks.list`                                      | Links of a case, without their secrets      |
| `POST /engagements/{id}/guest-links`                        | `guestLinks.create`                                    | Staff create a link with scope and expiry   |
| `DELETE /guest-links/{id}`                                  | `guestLinks.revoke`                                    | Staff revoke a link                         |
| `POST /guest/sessions`                                      | `access.openLink`                                      | Exchange a link token for a limited session |
| `GET /guest/engagement`                                     | `access.getLink`                                       | Only what the link permits                  |
| `POST /guest/uploads`                                       | `access.uploadToLink`                                  | Send the one document of the link           |
| `GET /portal`                                               | `access.getHome`                                       | Everything the portal shows                 |
| `POST /portal/appointments/{id}/confirmation`               | `access.confirmAppointment`                            | Confirm an own, coming visit                |
| `POST /portal/callback-requests`                            | `access.requestCallback`                               | Ask for a call, with a `topic`              |
| `POST /portal/uploads`                                      | `access.uploadToCase`                                  | Send a missing document of an own case      |
| `/portal/engagements/{id}/intake`                           | `intake.get`, `saveDraft`, `submit`                    | The shared intake, for an own case          |
| `POST /sign/sessions`                                       | `access.openInvitation`                                | Exchange an invitation for one document     |
| `GET /portal/signature-requests/{id}`, `GET /sign/document` | `access.getSignature`                                  | The whole document, before signing          |
| `POST …/sign`, `…/decline`, `…/help`                        | `access.sign`, `declineSignature`, `askAboutSignature` | Sign, refuse, or ask for help or paper      |
| `POST /portal/downloads/{id}`                               | `access.openFile`                                      | Open a released copy                        |
| `POST /portal/tickets`, `GET /portal/tickets/{id}`          | `access.createTicket`, `getTicket`                     | Ask, and read the own thread                |
| `POST /portal/tickets/{id}/messages`                        | `access.replyToTicket`                                 | Add to the own thread                       |

- A link has one `scope`: `upload`, with one `requirementKey`, or `status`. It expires after 1, 3, 7 or 14 days.
- The `token` is in the answer to creating the link, and never again. The address is `/guest#token`: the part after `#` is not sent to a server, and the page removes it at once.
- The link decides everything. A guest never sends a customer, case or document ID. The answer has the service, the period and the item or the progress, and never a name.
- An unknown, expired and revoked link all answer 410 `guest_link_expired`, so that nobody learns which tokens exist. Every request checks the link again.
- No portal operation takes a customer ID. The session says who is asking. Another customer's case answers 404.
- The portal's answer is built field by field. It never has notes, tasks, internal statuses, staff names, rejected files or draft invoices. Progress is one of five steps: intake, documents, preparation, review, completed.
- The answer of `GET /portal` has `customer`, `actions`, `services`, `completed`, `appointments`, `invoices`, `downloads` (released copies for this person only), `tickets` and `callback`.
- Each of `actions` has a stable `id`, such as `upload:eng_example:general_ledger`, with `kind` (`intake`, `upload`, `signature`, `approval`, `reply`, `appointment`), `done`, `serviceId`, `dueOn` and the document or appointment it is about. Open ones come first, then urgent cases, then the earliest date. They are calculated for each request and never stored. `customers.listActions` gives staff the same list, for any access mode.
- A document in `services` is `missing`, `paper`, `received`, `verified` or `not_needed`.
- Without a session, the answer is 401. A customer whose access mode is not `registered` gets 403.
- A file from a guest or the portal waits for review like any other. It never changes the access mode.

Requested safeguards: high-entropy tokens stored hashed, short expiry, revocation, a second verification step, rate limiting, an audit record, and removal of the token from the URL after the exchange. Guest screens reuse the intake and document shapes above.

The development page `/dev/intake` still shows an earlier kind of session, for a whole intake or checklist. It is not offered as a guest link:

| Scope    | May read                     | May change              |
| -------- | ---------------------------- | ----------------------- |
| `intake` | Its intake and document list | Its answers, until sent |
| `upload` | Its document list only       | Nothing yet             |

Any other engagement returns 404, and any other operation 403. Customers see that staff helped, without names, and no earlier return.

## Welcome page (Proposed)

`/welcome` is public and makes no API calls. It reads no tokens and sends no customer data. Its settings are in `src/features/welcome/links.js`.

| Action           | Now                                      | Needed from Developer 1                                             |
| ---------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| Talk to our team | Phone, WhatsApp and directions           | Optional: an approved booking address for `bookingHref`             |
| Send documents   | Asks the team for an upload link         | Guest links, as described above. Customers open them from a message |
| Sign in          | Notice that sign-in is not yet available | The sign-in address for `signInHref`                                |
| Check status     | Asks the team for a personal status link | A guest link whose scope is limited to viewing status               |

- While a value is `null`, the page shows the behaviour in the "Now" column.
- Use fixed, trusted addresses. Never take a redirect address from the URL.
- Status must never be available from a name, email or reference number alone.

## Relationships, reports and practice administration (Proposed)

All routes require server checks on every request, including repeated requests, exports and downloads. Keep the existing contact, document and billing permissions. The table above is provisional.

### Relationship changes

- `POST /relationships` takes `customerId`, `relativeId` and the relative's `kind`. Require two distinct people and one active link per unordered pair. Return the inverse label on the other record. `DELETE /relationships/{id}` checks the version and ends only the link. Family never grants shared access or changes consent.
- `GET /organizations` supplies ID, name and reference. `POST /memberships` takes person `customerId`, `organizationId`, `role` and requested `scope`. A pending membership grants nothing. The existing relationship list adds versions, membership state, requested scope and effective access. Keep verification distinct from authority to start services.
- `GET /memberships/{id}/evidence` returns eligible proof references for authorized verifiers only. `POST /memberships/{id}/verify` requires a version and proof ID. Independently check the issuer, validity, person, firm, role and exact scope. Never manufacture proof from form input. `POST /memberships/{id}/revoke` ends access immediately, including active sessions and links for that grant. Record actor, time and proof reference. Require fresh proof and verification after revocation. Recheck scope and ownership on every read and write. Upload, status and released summaries never grant general case authority. No new portal data or downloads in the preview.

### Practice reports

- Add immutable UTC `openedAt` to engagements. `GET /reports/cases` takes period, optional service and access mode, view and pagination. Group once per authorized engagement by local calendar date in the practice zone. Use the same filters for chart totals, rows and export. Cards show counts before the view is applied. Open includes inquiries. Waiting provisionally includes missing files and awaiting reply.
- Collected is CAD cents allocated to issued invoices on those cases, regardless of payment date. Confirm reversal and refund treatment with Developer 1. The preview has no reversal or refund records. Never count draft invoices.
- `POST /reports/cases/export` recomputes the scope without pagination and audits the filters and row count. Quote CSV fields, guard against spreadsheet formulas and exclude names, internal IDs, contact details, notes and file contents. Confirm the permitted display reference before live export.

### Practice administration

- `GET /practice/team` returns staff summaries, versions and the read-only matrix derived from action permissions. `PATCH /practice/team/{id}` takes role, active flag, version and reason. Prevent self-lockout and loss of the last active admin transactionally. Revoke sessions and invalidate cached grants on suspension or changed permissions. Preserve assignment history.
- `GET /practice/settings` and `PATCH /practice/settings` cover office contact fields, time zone and default language. Require version and reason. Never overwrite existing customer preferences. Confirm effects on scheduling and issued documents before rollout: the public pages, invoices and bookings do not read these settings yet. An issued invoice should keep the office details it was issued with.
- `GET /practice/activity` takes search and pagination. Append events atomically with the change. Include actor ID, time, action, target IDs, permitted changes and reason. Keep private data out of reasons and log field names only for office edits. Developer 1 to agree audit retention, redaction, concurrency and session expiry. The demo log lasts one tab until refresh.

## Later modules

Contracts still needed include CRA authorization, bookkeeping, the result of filing, refunds and online payments, loyalty and referrals, booking by customers, company summaries, granting a director signing authority, reading signature evidence with its time and time zone, an engagement agreement, several signers, and confirming a customer's phone, email and consent. [COVERAGE.md](COVERAGE.md) lists the gaps by requirement.

## Questions for Developer 1

1. Will the API be Next.js Route Handlers in this repository or a separate service? What is its base URL?
2. Which authentication method will staff and registered customers use, and how is the session carried?
3. Will Server Components, the browser or both call the API?
4. Does the server own intake definitions and document checklists, as proposed? Where are versions kept when a question changes during a season?
5. Is the [work and filing progression](#work-after-ready-proposed) acceptable, and who may make each change?
6. How will sensitive identifiers be collected, stored and audited? Intake only asks whether it changed, for customers with a restricted flag. Who sets that flag, and where is the new number collected?
7. How are file uploads stored and scanned?
8. Can a development API with fictional data be provided?
9. Which of the [assumptions](#assumptions-to-confirm) above are acceptable?
10. Is a corporation a customer of type `corporation`, as the frontend assumes, or a separate organization record with its own contacts and owners?
11. Who confirms a fiscal or reporting period, and can it change after work has started?
12. How is an adjustment to a filed T1 recorded? The one-T1 rule covers the original return only.
13. Are the [proposed permissions](#permissions-proposed) right, who sees the whole team's work, and how should escalation and override reasons be recorded?
14. Who verifies a customer's phone and email, how is consent recorded, and which provider sends messages?
15. How does the firm's CRA access to a customer relate to the authorization on each engagement?
16. How is a working file stored and tied to a revision, and where is the signed authorization kept?
17. Which system is the source of invoices and payments, and who sets tax rates and numbers there?
18. Which calendar is the source of appointments, and how is a double booking prevented?
19. Which provider carries WhatsApp, SMS and calls, how do incoming messages reach a customer, and what happens to one from an unknown number?
20. What second check does a guest link need, and may a customer answer a whole intake through one?
21. Which provider carries signatures, what evidence does it return, how are its events checked, and where is the evidence kept apart from the customer's copy?
22. How is a released file delivered: a short-lived link, a protected email, or both? How does the recipient get the password?
23. Which forms does Quebec need, and how do several people sign one form?

## Change log

| Date       | Change                                                                                   | Agreed by Developer 1 |
| ---------- | ---------------------------------------------------------------------------------------- | --------------------- |
| 2026-12-16 | First proposal drafted                                                                   | No                    |
| 2026-12-16 | Welcome page integration points added                                                    | No                    |
| 2026-12-16 | Documents, invoices, staff users, service operations and assumptions added               | No                    |
| 2026-12-16 | Dashboard, current user, work lists, periods and uniqueness rules added                  | No                    |
| 2026-12-16 | Customer 360, permissions, contact rules, activity, follow-ups and filing proposal added | No                    |
| 2026-12-16 | Registration, possible matches, work for a company and safe retries added                | No                    |
| 2026-12-17 | Intake definitions, drafts, submissions, corrections and customer scopes added           | No                    |
| 2026-12-17 | Document sources, statuses, matching, review, requests by channel and upload scope added | No                    |
| 2026-12-17 | Preparation, independent review, authorization and filing status added                   | No                    |
| 2026-12-17 | Invoices rewritten with lines, tax, issuing and calculated status. Payments added        | No                    |
| 2026-12-17 | Inbox, one task store, appointments, guest links by scope and the portal home added      | No                    |
| 2026-12-17 | Relationship changes, practice reports, exports, staff, office settings and activity     | No                    |
| 2026-12-17 | Customer actions, confirmed visits, requests for a call, and guest links for one file    | No                    |
| 2026-12-17 | Only a verified signature authorizes a return. Two operations for staff removed          | No                    |
| 2026-12-17 | Old requests and copies never revive. Gaps from the review of SIG-01 to SIG-18           | No                    |
| 2026-12-17 | Signature requests, released copies, and tickets with notices, replies and notes         | No                    |
