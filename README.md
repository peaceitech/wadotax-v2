# WadoTax V2 | Developer 2 starter

This is a separate frontend prototype. Use fictitious records only. The public site and V1 are untouched. No API, login, secure storage, real uploads, payment or filing is connected. Changes last until refresh. Role preview only changes the display. The server must enforce every permission.

## Run locally

Use the team's Node.js 26 and npm. The build here was tested using Node 24.24.0. In the extracted folder run:

    npm ci
    npm test
    npm run dev

Open http://localhost:3000. For a production-style local test run npm run build then npm start.

## First walkthrough

Open Selam Bekele. Simulate an identity check with the checkbox. Click Next. Set self-employment and vehicle use to Yes. The Documents tab will add two items. Change the service route under Profile without replacing the case. Save and reopen it. Preview another role in the sidebar. Only admin sees the sample invoice. Refresh resets the fixtures.

## Share with Developer 1

For a new repository use this folder as the starter on a feature branch. For an existing app merge the components and styles deliberately. Preserve its existing layout, workflows and package lock. Agree dependency changes with Developer 1. Do not copy into the production marketing site.

- Developer 2 owns src/features/staff-prototype, UI styles, labels, fixtures and display tests. The layout uses bundled Lexend and a temporary text wordmark. Substitute the existing public/brand/wadotax-logo.svg from your local website project after checking the background. Buttons currently use Base UI. Adopt the shared shadcn/ui wrapper when the team configures it.
- Developer 1 owns server authentication, roles, Azure SQL, secure document handling, case status and API contracts. Replace the mock provider in src/mocks with authenticated API calls after agreeing on schemas. See docs/API-CONTRACT.md. Never expose all customer records to the browser. Use separate client and engagement IDs and server-verified document events.
- Agree list, create, intake draft, checklist and review endpoints. Test a forbidden response, duplicate event and a stale edit. Keep the real staff login separate from the role preview.
- Guest and portal are route labels in this staff app. The actual guest request and customer portal are future screens. Development starts with staff intake.
- Blueprint pp. 5 and 14–15 inform the four staff roles and representative intake questions. Sample fees, forms and document prompts need owner review. This prototype deliberately omits sensitive identity fields. Ready means preparation can start in the demo. It never indicates authorization to file.
