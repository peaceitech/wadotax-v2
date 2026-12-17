# Frontend guide

Rules for UI work. See [ARCHITECTURE.md](ARCHITECTURE.md) for folder layout.

## Brand

| Token           | Value     | Use                                  |
| --------------- | --------- | ------------------------------------ |
| `navy`          | `#0C1B38` | Text, sidebar, strong surfaces       |
| `yellow`        | `#FFCC00` | Main emphasis, always with navy text |
| `yellow-light`  | `#FFD41D` | Hover on yellow                      |
| `gold`          | `#C4A630` | Decorative accents only              |
| `white`         | `#FFFFFF` | Cards and panels                     |
| `surface`       | `#F4F6FB` | Page background                      |
| `surface-muted` | `#E9ECF5` | Secondary background, dividers       |

- **Font:** Lexend only, self-hosted through `@fontsource-variable/lexend`. Its licence is in `Lexend-LICENSE.txt`.
- Yellow and gold do not have enough contrast for text or essential icons on white. Use navy.
- These are defined once in `src/app/globals.css` and mapped to Tailwind and shadcn/ui tokens. Components use the tokens, not hex values.
- Yellow is reserved for primary actions, through `bg-primary`. Checked boxes, default badges and links use navy.
- Extra colours are for status only: `success`, `warning`, `info`, `review` and `destructive`. Always pair a status colour with a text label.
- Logos are in `public/brand/`, copied unchanged from the website: `wadotax-logo.svg` for light backgrounds and `wadotax-logo-footer.svg` for navy. Do not redraw or recolour them. The staff sidebar is navy in both themes, so it uses the footer logo. The prototype still uses a text wordmark.

## Styling

Tailwind CSS v4 is configured in CSS; there is no `tailwind.config.js`.

Unlayered CSS overrides Tailwind utilities whatever their specificity. Put any global element style in `@layer base`, and prefer utilities or a component over global CSS.

The prototype's styles live in `src/features/staff-prototype/workspace.css`, scoped to `.shell` in the `components` layer, so they cannot affect other screens. Do not extend that file.

Useful semantic tokens: `bg-surface` for the page, `bg-card` for panels, `bg-muted` for neutral fills, `text-muted-foreground` for supporting text.

### Dark theme

The staff workspace, the portal and the guest pages have a dark theme. The welcome page and the prototype do not.

- `StaffTheme` adds `.dark` to the page before it is drawn, and removes it outside `/staff`. The choice is stored with the other display preferences.
- The portal and guest pages have their own switch and their own stored choice, `wadotax-customer-theme`. On a shared computer, neither side changes the other.
- `globals.css` gives each token a dark value. A component that uses tokens needs no `dark:` classes.
- Extra tokens: `soft` and `hover` for quiet fills, `overlay` behind panels, `sidebar-*`, `chart-*`, and one colour for each summary metric.

## Components

- Use the shadcn/ui components in `src/components/ui`. They use the `base-nova` style on Base UI, like the website. Compose with the `render` prop; Radix's `asChild` does not exist.
- Review every component at `/dev/components` while `npm run dev` is running. The page returns 404 in production. Add new shared components to it.
- The generated files were adapted for WadoTax: brand colours, 40px default controls (44px on touch), status variants and higher-contrast borders. Do not rerun `shadcn add` with `--overwrite` on them without restoring these changes.
- `Alert` has `role="alert"` by default, which interrupts screen readers. Pass `role="note"` or `role="status"` for anything not urgent.
- Give `Select` an `items` list so that it displays labels rather than stored codes.
- Check `components/ui` and `components/shared` before creating a component.
- Extract a shared component when a second real use appears.
- Use Lucide React for icons. Icon-only buttons need an `aria-label`.
- Name component files in kebab-case, such as `status-badge.jsx`, matching shadcn/ui. Export components in PascalCase.

### Shared patterns

| Need                          | Use                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Action in progress            | `<Button loading>`. It blocks clicks and submits and keeps focus. Change the label too, such as "Saving…"                  |
| Status                        | `<Badge dot variant="…">` with a text label                                                                                |
| List of records               | `DataTable` in `components/shared`. A table from 768px and cards below it. Supply `columns`, `renderCard` and `empty`      |
| Person or company             | `Identity`: initials, name and reference                                                                                   |
| Search field                  | `SearchInput`, with a required `label`                                                                                     |
| No records or results         | `EmptyState`, with a way forward such as "Clear filters"                                                                   |
| Failed request                | `ErrorNotice`, with `onRetry` where a retry helps                                                                          |
| Label, hint and error         | `Field`, or `SelectField` for a list of options                                                                            |
| Sections of a record          | `<TabsList variant="underline">` with Lucide icons. The default variant is for small switches                              |
| Link that looks like a button | `ButtonLink`. `Button` with a link inside is announced as a button                                                         |
| Centred form                  | `FormDialog`. The title stays while the content scrolls                                                                    |
| Quick look at a record        | `PreviewDrawer`. Never put a form in it                                                                                    |
| Short task beside its button  | `Popover`                                                                                                                  |
| Card on a record page         | `Section`, with `Entry`, `Details`, `Notice` and `Loaded` inside it                                                        |
| Sortable column               | `sortableColumn` in `components/shared/sortable.jsx`, given to `DataTable`                                                 |
| Two to four choices           | `SegmentedControl`                                                                                                         |
| Pages of a list               | `usePagedList` with `Pager`                                                                                                |
| Loading                       | `DataTable loading`, `CardSkeleton` or `FormSkeleton`. Wrap custom skeletons in `LoadingRegion` so they are announced once |

- Use one primary button per view.
- Make the next action visible in each row. Its accessible name includes the customer, such as "Review files for Noah Tesfaye". Take its label and address from `getNextStep` in `src/features/engagements/next-action.js`, so it opens the page it names.
- In tabs, arrow keys move focus and Enter or Space opens the tab.
- `shadcn/tailwind.css` defines its own utilities, including `shimmer`. Check it before naming a custom utility, because two with the same name merge.

## Staff workspace

Pages inside `src/app/staff` get the sidebar, top bar and shared forms from the layout. A new page starts with `PageHeader`.

### Interaction map

The owner approved Customer 360 V2 as the design reference. Choose the pattern by the action:

| Action                                     | Pattern                                                         |
| ------------------------------------------ | --------------------------------------------------------------- |
| Internal note, language, preferred contact | Edit in place, with Save and Cancel                             |
| WhatsApp and SMS                           | Conversation inside the page, with recipient and consent        |
| Phone call                                 | Small confirmation, then the outcome                            |
| Email, file request, customer search       | Centred form                                                    |
| Follow-up                                  | Calendar popover beside the button                              |
| Conversation                               | A page with the list beside it. On a phone, one at a time       |
| Task, booking, guest link                  | Centred form, with the customer and case already chosen         |
| Moving or cancelling an appointment        | Centred form, and a confirmation before cancelling              |
| Start service, new customer                | A page, with the service and review steps in a centred form     |
| Case, settings                             | A page of its own, with a way back                              |
| Intake                                     | A page with five steps, opened from the case                    |
| Receiving or requesting documents          | Centred form, with the case already chosen when it is known     |
| Reviewing, matching or scanning a document | A page of its own, with the document beside its case            |
| Deciding about a check                     | A card that turns to its evidence, then a separate decision     |
| Review, authorization and payment          | Centred form with a confirmation                                |
| Creating or changing an invoice            | A page of its own, with a live preview                          |
| Family links and company membership        | Customer 360, with short forms for selection and review         |
| Practice reports                           | Choose a card or chart to narrow the rows and export            |
| Staff and shared office settings           | Manage a colleague in a dialog, edit the office on its own page |
| Checklist item or company preview          | Right drawer, for reading only                                  |
| Priority alerts                            | Dropdown under the bell                                         |

### Rules for staff pages

- Add a menu item in `features/staff-shell/navigation.js`. Do not add one before its screen exists.
- Give every count a link to the list it counts, with `workHref({ view })`.
- `WorkQueue` takes `base` for the filters that define a page. Staff can narrow the list but not remove those filters.
- After saving, call `refresh()` so that lists and counts reload, and `notify()` to confirm.
- Show an action only when `can("…")` allows it. Test permissions, not role names. Say why when an action is blocked for a reason staff can fix.
- My cases uses the existing `my_tasks` view and scope. Tasks opens the shared task list. Keep personal preferences separate from Practice settings.
- Practice pages wait for the staff identity before loading restricted data. The service checks permissions again. Report exports use the full selected scope and omit customer names.
- Use a real link to open a customer or case, so that staff can open several in tabs.
- Key a record page by its ID, such as `<CustomerPage key={customerId}>`. Everything on it, including drafts, then starts again for the next customer.
- Keep search, filters and pages of a list in `useListState`. It lasts until the page is refreshed, and never reaches the address or the browser's storage, because search text can be a name.
- Use `getContactBlock` before offering a call or message. The preferred channel and the access mode never mean that contact is allowed.
- Lists show masked phone numbers and emails. Only the customer's own page shows them in full.
- Keep an unsent message with `useDraft`, keyed by customer, case and channel. It lasts until the page is refreshed. Never carry text to another key.
- Say when nothing was sent. A logged message, booking or link never suggests that the customer was notified.
- Show money with `formatMoney` and read it with `parseMoney`. Never multiply or divide dollars.
- After a save, wait for the new version before offering the next change on the same record. `CheckDeck` shows how.
- Add display settings to `lib/preferences.js`, with a default and a validation rule. Never add customer data, names, search text or filters.

Charts:

- Charts are plain SVG and need no library. Yellow and pale blue are faint on white, so every series also has a visible label and number.
- The trend works with the mouse, touch and arrow keys, and reads each day to screen readers. The ring is decorative for screen readers; the links beside it carry the numbers.
- Label invented history as sample data.

Motion in the staff workspace is short and only follows an action, such as opening a menu section. It stops with reduced motion.

## Welcome page

`/welcome` is the customer landing page. Its code is in `src/features/welcome`:

| File                 | Holds                                                     |
| -------------------- | --------------------------------------------------------- |
| `welcome-page.jsx`   | Page layout, language, and which panel or guide is open   |
| `process-guide.jsx`  | Illustration, five steps, and hover, tap and keyboard use |
| `access-dialog.jsx`  | Panels for help, sending documents, status and sign-in    |
| `copy.js`            | All text, in English and French                           |
| `links.js`           | Contact details and Developer 1's integration points      |
| `welcome.module.css` | Layout and proportions of the approved design             |

- Talk to our team and Send documents are the main actions, and Talk to our team is the only yellow one. Sign in stays in the header at every size. The owner chose this over a third main button.
- Hovering previews the guide and it closes when the mouse leaves. A click, tap or key press keeps it open until it is closed or Escape is pressed.
- Do not add play or pause buttons. The orbits turn on their own and stop with reduced motion.

### Motion components

The animations in `src/components/motion` know nothing about the page and need no library:

| Component    | Purpose                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------- |
| `GoldenGrid` | Background grid with a ripple that follows the mouse. It draws only while it is rippling |
| `LayerStack` | Five-layer illustration with orbits and icons. Set `open` and the highlighted `step`     |

- Animate `transform` and `opacity` on whole elements, so that the browser does not repaint the artwork.
- The artwork's shading uses fixed colours. This is the exception to the token rule and does not extend to interface elements.
- Use these for customer-facing pages only.

## Screen states

Every screen that loads data handles: loading, empty, no search results, error with retry, and no permission. Every form handles: field errors, submission in progress, server errors and a record changed by someone else. Keep the user's input when a submission fails.

## Loading and saving data

```jsx
const { status, data, error, reload } = useRequest(
  (signal) => engagements.list({ search }, { signal }),
  search,
);
```

| `status`  | Show                                                         |
| --------- | ------------------------------------------------------------ |
| `loading` | A skeleton, or the existing `data` during `reload()`         |
| `empty`   | `EmptyState`. The list has no records                        |
| `error`   | `errorMessages[error.code]` and a button that calls `reload` |
| `success` | The data                                                     |

- The second argument decides when to load again. Include the record's ID in it, so that one customer's data never shows under another.
- For a list that staff are filtering, pass `{ keepPrevious: true }` so that the old rows stay until the new ones arrive.
- To save, use `useSave`. It tracks the request, ignores a second click and returns the error. Put `error.fields` beside the inputs and keep what the user typed.
- When creating a record, pass on the options: `save((options) => notes.create(input, options))`. They hold a key that stays the same on a retry, so the record cannot be created twice.
- Send the `version` you loaded. `stale_record` means someone else changed the record.
- Use codes from `src/lib/constants.js` in logic and `src/lib/labels.js` for text.

## Forms

- Use React Hook Form with Zod schemas, through `@hookform/resolvers`.
- Schemas are in `src/lib/schemas.js`, shared by forms and the mock server and by all access modes. `createAnswersSchema` builds the intake schema from the question definitions.
- Client validation helps the user. The server validates again.
- Dynamic intake is driven by question definitions, not hardcoded screens. To add or change a question, edit `src/lib/workflow/questionnaires.js` and its answer labels in `labels.js`, and change the version once real customers use it. `tests/intake.mjs` checks every definition.
- Clear or ignore answers to questions that are no longer shown.
- Show an answer from an earlier year as a suggestion. Never fill it in.
- Offer "Unsure" where a customer may not know. It leads to staff follow-up, not a guess.

Canadian formats: dates as `YYYY-MM-DD`, currency in CAD, province codes, postal codes as `A1A 1A1`.

## Languages

The interface launches in English and must be ready for other languages:

- Store and send stable codes, such as `missing_documents`, never display labels.
- Keep a feature's text together in one place, not scattered through its logic.
- Do not build sentences by joining fragments. Allow about 30% extra length.
- Format dates, numbers and currency with `Intl` and an explicit locale.
- Use logical utilities such as `ms-` and `text-start` where practical.

The welcome page is the first screen in two languages. Its text is in one `copy.js`, and it sets the page's `lang`. `useLocale` in `src/hooks/use-locale.js` remembers the choice in the browser; reuse it on other customer screens. When adding text, update both languages.

No translation library is installed. The website uses `next-intl`, which is the likely choice when more screens are translated.

## Responsive design

| Size    | Width       | Expectation                                      |
| ------- | ----------- | ------------------------------------------------ |
| Mobile  | from 360px  | One column, menu drawer, tables become cards     |
| Tablet  | from 768px  | Collapsible navigation, two columns where useful |
| Desktop | from 1024px | Fixed sidebar, full tables                       |

Staff screens are designed for desktop first but must work at every size. Guest and portal screens are designed for mobile first. Avoid horizontal page scrolling, and make touch targets at least 44px.

## Accessibility

Target WCAG 2.2 AA:

- Everything works by keyboard, with visible focus.
- Every field has a visible label, and errors are linked to their field.
- Headings are in order, with one `h1` per page.
- Dialogs trap focus and return it on close.
- Status changes are announced to screen readers.
- Keep motion minimal and respect `prefers-reduced-motion`.

## Mock data

- Fixtures live in `src/mocks/`. UI components never import them; they call `src/services/`.
- Mock services are asynchronous and return the shapes in [API-CONTRACT.md](API-CONTRACT.md), so that switching to the API does not change components.
- If the API is not configured, fail visibly. Never fall back silently to mock data.
- Show a "Fictional data" notice while `isFictional` from `@/services` is true.
- Changes are kept in memory until the page is refreshed. Do not save them in the browser.
- To see slow or failing requests, set `window.__WADOTAX_MOCK__` in the browser console or a Playwright test, for example `{ latency: 2000, failures: { "engagements.list": "server_error" } }`. Only the mock provider reads it.

Fictional data rules:

- Invented names only. Never adapt a real customer's details.
- Email addresses at `example.com`, and phone numbers in the `555-0100` to `555-0199` range.
- No SINs, CRA access codes, bank details or real business numbers. Show a masked placeholder such as `••• ••• •••` where the UI needs one.
- No real tax slips or documents as sample files.

## Testing

| Type       | Tool        | Covers                                             |
| ---------- | ----------- | -------------------------------------------------- |
| Unit       | `node:test` | Workflow rules, schemas and services               |
| End-to-end | Playwright  | Main workflows at desktop, tablet and mobile sizes |

- Playwright runs against the development server, because the showcase does not exist in production. It reuses a server already running on port 3000; set `PORT` to use another.
- Import `test` from `tests/e2e/fixtures.js`, which also fails a test on any browser console error.
- `node --test` does not understand the `@/` import alias. Modules under unit test need relative imports with file extensions: `lib`, `services`, `mocks` and data files in features.
- In Playwright, find elements by role and label.
- Run only the tests that a change affects. See [Testing a change](DEVELOPMENT-WORKFLOW.md#testing-a-change).
- Node prints a `MODULE_TYPELESS_PACKAGE_JSON` warning during unit tests. It is harmless. Adding `"type": "module"` to `package.json` removes it and needs Developer 1's agreement.
