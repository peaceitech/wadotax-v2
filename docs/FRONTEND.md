# Frontend guide

Rules for UI work. See [ARCHITECTURE.md](ARCHITECTURE.md) for folder layout.

## Brand

| Token          | Value     | Use                                             |
| -------------- | --------- | ----------------------------------------------- |
| `navy`         | `#0C1B38` | Text, sidebar, strong surfaces                  |
| `yellow`       | `#FFCC00` | Main emphasis, always with navy text            |
| `yellow-light` | `#FFD41D` | Hover on yellow                                 |
| `gold`         | `#C4A630` | Decorative accents only                         |
| `white`        | `#FFFFFF` | Cards and panels                                |
| `surface`      | `#F4F6FB` | Page background                                 |
| `surface-muted` | `#E9ECF5` | Secondary background, dividers                 |

- **Font:** Lexend only, self-hosted through `@fontsource-variable/lexend`. Its licence is in `Lexend-LICENSE.txt`.
- Yellow and gold do not have enough contrast for text or essential icons on white. Use navy.
- Define these once as CSS variables in `src/app/globals.css`, expose them with Tailwind's `@theme`, and map shadcn/ui semantic tokens to them. Components use the tokens, not hex values.
- Extra colours are for status only: success, warning, error and information. Always pair a status colour with a text label.
- The prototype uses a text wordmark. The website has `public/brand/wadotax-logo.svg`, which can be copied once the owner approves it. Copy from the website project, never edit it there.

## Styling

Tailwind CSS v4 is configured in CSS; there is no `tailwind.config.js`.

**Known conflict:** `src/app/globals.css` currently styles bare elements (`button`, `input`, `select`, `section`, `header`, `aside`, `main`, `dialog`, `small`, `em`) outside any cascade layer. Unlayered CSS overrides Tailwind utilities whatever their specificity, so shadcn/ui components and utility classes will render incorrectly on those elements. Before building new screens, scope the prototype rules to its `.shell` wrapper and its `dialog`, or remove them as it is replaced. Put any new global element styles in `@layer base`.

## Components

- Use shadcn/ui for buttons, inputs, dialogs, tabs, tables and menus. Configure it with `tsx: false`. The website uses the `base-nova` style on Base UI, which matches the `@base-ui/react` package already installed here.
- Check `components/ui` and `components/shared` before creating a component.
- Extract a shared component when a second real use appears.
- Use Lucide React for icons. Icon-only buttons need an `aria-label`.
- Name component files in kebab-case, such as `status-badge.jsx`, matching shadcn/ui. Export components in PascalCase.

Shared components the first modules will need: app shell, page header, data table with a mobile layout, status badge, search and filter bar, form field wrappers, document checklist, activity timeline, confirm dialog, and empty, loading and error states.

## Screen states

Every screen that loads data handles: loading, empty, no search results, error with retry, and no permission. Every form handles: field errors, submission in progress, server errors and a record changed by someone else. Keep the user's input when a submission fails.

## Forms

- Use React Hook Form with Zod schemas, through `@hookform/resolvers`.
- Keep schemas beside their feature and reuse them across access modes.
- Client validation helps the user. The server validates again.
- Dynamic intake is driven by question definitions, not hardcoded screens. The prototype's `questions()` in `src/components/demo.mjs` shows the idea.
- Clear or ignore answers to questions that are no longer shown.
- Offer "Unsure" where a customer may not know. It leads to staff follow-up, not a guess.

Canadian formats: dates as `YYYY-MM-DD`, currency in CAD, province codes, postal codes as `A1A 1A1`.

## Responsive design

| Size    | Width        | Expectation                                       |
| ------- | ------------ | ------------------------------------------------- |
| Mobile  | from 360px   | One column, menu drawer, tables become cards      |
| Tablet  | from 768px   | Collapsible navigation, two columns where useful  |
| Desktop | from 1024px  | Fixed sidebar, full tables                        |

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
- Mock services are asynchronous and return the shapes in [API-CONTRACT.md](API-CONTRACT.md), so that switching to the API does not change components. They should also be able to return errors.
- If the API is not configured, fail visibly. Never fall back silently to mock data.
- Show a "Fictional data" notice while mocks are active.

Fictional data rules:

- Invented names only. Never adapt a real customer's details.
- Email addresses at `example.com`, and phone numbers in the `555-0100` to `555-0199` range.
- No SINs, CRA access codes, bank details or real business numbers. Show a masked placeholder such as `••• ••• •••` where the UI needs one.
- No real tax slips or documents as sample files.

## Testing

| Type       | Tool         | Covers                                                |
| ---------- | ------------ | ----------------------------------------------------- |
| Unit       | `node:test`  | Schemas, question logic, formatting, mock services    |
| End-to-end | Playwright   | Main workflows at desktop, tablet and mobile sizes    |

- `node --test` does not understand the `@/` import alias. Modules under unit test need relative imports with file extensions.
- In Playwright, find elements by role and label.
- The staff-assisted intake path is the first end-to-end test to write.
