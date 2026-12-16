# API contract

**Status: proposed by Developer 2. Nothing here is implemented or agreed.** Developer 1 owns the API and has the final decision on its design. The frontend uses these shapes for mock services until then.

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

`GET /engagements?search=&status=&accessMode=&cursor=&limit=25`

```json
{ "items": [], "nextCursor": null, "totalCount": 0 }
```

The server searches, filters and paginates. The browser never receives the full customer list.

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

| Status | Meaning                            | Frontend behaviour             |
| ------ | ---------------------------------- | ------------------------------ |
| 400    | Malformed request                  | General error                  |
| 401    | Not signed in                      | Go to sign-in                  |
| 403    | Not permitted                      | No-permission message          |
| 404    | Not found or not visible           | Not-found message              |
| 409    | Duplicate or invalid status change | Explain and reload             |
| 410    | Guest link expired or revoked      | Explain how to get a new link  |
| 412    | Record changed since it was loaded | Keep input and offer to reload |
| 422    | Validation failed                  | Show errors on the fields      |
| 429    | Too many requests                  | Ask the user to wait           |
| 5xx    | Server failure                     | Error with retry               |

Error messages must not contain personal information.

### Stale edits and repeated requests

- Records include a `version`. Updates send it in `If-Match`; a mismatch returns 412.
- Requests that create records send an `Idempotency-Key`, so a retry does not create a duplicate.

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

The UI shows or hides actions by `permissions`, not role names. The prototype previews four roles: business admin, reception, tax preparer and document reviewer.

## Main records (Proposed)

### Customer

```json
{
  "id": "cus_example",
  "reference": "C-1042",
  "type": "individual",
  "displayName": "Selam Bekele",
  "email": "selam@example.com",
  "phone": "416-555-0100",
  "preferredLanguage": "en",
  "preferredChannel": "whatsapp",
  "accessMode": "staff_assisted",
  "identityVerified": false,
  "version": 1
}
```

- `type`: `individual`, `corporation`
- `accessMode`: `staff_assisted`, `guest`, `registered`

A SIN is never part of this response. If staff must view or enter one, it needs a separate, audited operation designed by Developer 1.

### Engagement

```json
{
  "id": "eng_example",
  "reference": "WT-1042",
  "customerId": "cus_example",
  "service": "personal_t1",
  "taxYear": 2026,
  "status": "intake",
  "intakeChannel": "whatsapp",
  "assignedTo": null,
  "version": 1
}
```

- `service`: `personal_t1`, `corporate_t2`, `gst_hst`, `bookkeeping`, `cra_letter`
- `status`: the server calculates and returns it. The prototype covers only the stages before preparation:

| Code                | Prototype label | Prototype rule                                           |
| ------------------- | --------------- | -------------------------------------------------------- |
| `intake`            | Intake          | Identity not verified or answers not confirmed           |
| `follow_up`         | Follow-up       | An answer is missing or "Unsure", or staff placed a hold |
| `missing_documents` | Missing files   | A required document is missing                           |
| `review`            | Review          | A received document awaits staff review                  |
| `ready`             | Ready           | Every document is accepted or not needed                 |

The rules are checked in that order, and review takes priority over missing documents. "Ready" means preparation can start. It never means authorization to file. Later stages (preparation, customer approval, filing, completion) are not defined.

### Document requirement

```json
{
  "id": "req_example",
  "engagementId": "eng_example",
  "label": "Income slips",
  "status": "missing",
  "documentIds": [],
  "version": 1
}
```

`status`: `missing`, `received`, `accepted`, `not_needed`

## Phase 1 endpoints (Proposed)

| Method and path                                  | Purpose                                  |
| ------------------------------------------------ | ---------------------------------------- |
| `GET /me`                                        | Current user and permissions             |
| `GET /dashboard/summary`                         | Counts by status and tasks due           |
| `GET /customers`                                 | Search customers                         |
| `POST /customers`                                | Register a customer                      |
| `GET /customers/{id}`                            | Customer 360 summary                     |
| `PATCH /customers/{id}`                          | Update a customer or their access mode   |
| `POST /customers/duplicate-check`                | Find possible duplicates before creating |
| `GET /engagements`                               | Work queue                               |
| `POST /engagements`                              | Open an engagement                       |
| `GET /engagements/{id}`                          | Engagement details                       |
| `PATCH /engagements/{id}`                        | Assignment or staff hold                 |
| `GET /engagements/{id}/intake`                   | Question definitions and saved answers   |
| `PUT /engagements/{id}/intake/draft`             | Save incomplete answers                  |
| `POST /engagements/{id}/intake/submit`           | Validate and confirm answers             |
| `GET /engagements/{id}/document-requirements`    | Document checklist                       |
| `PATCH /document-requirements/{id}`              | Accept or mark as not needed             |
| `POST /document-requirements/{id}/uploads`       | Start a secure upload                    |
| `GET /documents/{id}/download`                   | Short-lived, authorized access to a file |
| `GET /tasks`, `POST /tasks`, `PATCH /tasks/{id}` | Tasks and follow-ups                     |

### Intake definition

The server returns the questions so that all three access modes ask the same ones:

```json
{
  "definitionVersion": "t1-2026-1",
  "questions": [
    {
      "key": "selfEmployed",
      "label": "Any self-employment income?",
      "type": "choice",
      "options": ["yes", "no", "unsure"],
      "required": true,
      "audience": ["staff", "guest", "registered"]
    },
    {
      "key": "vehicleForWork",
      "label": "Used a vehicle for work?",
      "type": "choice",
      "options": ["yes", "no", "unsure"],
      "required": true,
      "audience": ["staff", "guest", "registered"],
      "showWhen": { "key": "selfEmployed", "equals": "yes" }
    }
  ],
  "answers": { "selfEmployed": "yes" },
  "version": 3
}
```

### Uploads

A file counts as `received` only after the server confirms it. Developer 1 decides storage, scanning, size and type limits.

## Guest access (Proposed)

| Method and path                      | Purpose                                     |
| ------------------------------------ | ------------------------------------------- |
| `POST /engagements/{id}/guest-links` | Staff create a link with scope and expiry   |
| `DELETE /guest-links/{id}`           | Staff revoke a link                         |
| `POST /guest/sessions`               | Exchange a link token for a limited session |
| `GET /guest/engagement`              | Only what the link permits                  |

Requested safeguards: high-entropy tokens stored hashed, short expiry, revocation, a second verification step, rate limiting, an audit record, and removal of the token from the URL after the exchange. Guest screens reuse the intake and document shapes above.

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

## Later modules

Contracts will be proposed before each module's screens are built: family relationships, corporate management, CRA authorization, appointments, communications, invoices and payments, support tickets, bookkeeping, loyalty and referrals, reports, user administration and the customer portal.

## Questions for Developer 1

1. Will the API be Next.js Route Handlers in this repository or a separate service? What is its base URL?
2. Which authentication method will staff and registered customers use, and how is the session carried?
3. Will Server Components, the browser or both call the API?
4. Does the server own intake definitions and document checklists, as proposed?
5. What are the engagement statuses after `ready`, and who may change them?
6. How will sensitive identifiers be collected, stored and audited? The prototype records whether an earlier SIN began with 9, which is itself sensitive.
7. How are file uploads stored and scanned?
8. Can a development API with fictional data be provided?

## Change log

| Date       | Change                                | Agreed by Developer 1 |
| ---------- | ------------------------------------- | --------------------- |
| 2026-12-16 | First proposal drafted                | No                    |
| 2026-12-16 | Welcome page integration points added | No                    |
