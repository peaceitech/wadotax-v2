# Development workflow

## Setup

Use Node.js 26 and npm, as agreed by the team. Do not use yarn, pnpm or bun.

```bash
npm ci
npm run dev
```

| Address                               | Screen                               |
| ------------------------------------- | ------------------------------------ |
| http://localhost:3000/staff/dashboard | Staff workspace                      |
| http://localhost:3000/welcome         | Customer welcome page                |
| http://localhost:3000                 | Original staff prototype             |
| http://localhost:3000/dev/components  | Component showcase, development only |

Before the first browser test run, install the test browser with `npx playwright install chromium`.

| Command                                  | Purpose                                        | Available |
| ---------------------------------------- | ---------------------------------------------- | --------- |
| `npm run dev`                            | Development server                             | Yes       |
| `npm run build`                          | Production build (webpack)                     | Yes       |
| `npm start`                              | Serve the production build                     | Yes       |
| `npm test`                               | Unit tests with `node:test`                    | Yes       |
| `npm run lint`                           | ESLint                                         | Yes       |
| `npm run format`, `npm run format:check` | Prettier                                       | Yes       |
| `npm run test:e2e`                       | Playwright at desktop, tablet and mobile sizes | Yes       |

## Working on a change

1. Read `AGENTS.md` and `docs/PROGRESS.md`.
2. Confirm the branch with `git status`.
3. Read the relevant Next.js guide in `node_modules/next/dist/docs/`.
4. If the work needs data, define or update the shape in `docs/API-CONTRACT.md` first.
5. Build with fictional data through the services layer.
6. Check desktop, tablet and mobile sizes, and keyboard use.
7. [Test the change](#testing-a-change) and update the documentation.

### Testing a change

Test in proportion to the change:

| When                       | Run                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| While building             | The test file of the part you are changing, on desktop: `npx playwright test documents --project=desktop` |
| Once, when the step works  | Its tests at all three sizes, and the tests of the modules it touches                                     |
| Once, at the end           | `npm test`, `npm run lint`, `npm run format:check` and `npm run build`                                    |
| Scheduled, or before merge | The full regression: `npm run test:e2e`, production routes and the prototype's appearance                 |

- Always keep the tests of permissions, customer isolation and contact rules for the parts you change.
- After fixing a failure, run that test again, not the whole suite. Do not repeat a check that passed unless its code changed.
- Skip unrelated browser tests, pixel comparisons and production checks, and say so in the report.
- The last full regression ran after Step 25.4. The next is due if the code to be merged differs, or when the owner schedules it.

## Git

- Current working branch: `feature/frontend-data-layer`.
- Never commit directly to `main`. Never force push.
- Keep commits small, with one purpose each. Write the subject in the imperative, such as `Add customer search filters`.
- Review `git diff` before committing. Never commit `.env` files, credentials or customer data.
- Merge to `main` through a pull request. Ask Developer 1 to review changes to shared files or contracts.

AI agents commit or push only when the user asks.

## Dependencies and shared files

Coordinate with Developer 1 before changing `package.json`, `package-lock.json`, `next.config.mjs`, other root configuration or environment variable names.

- Confirm that existing packages do not already cover the need.
- Add dependencies in their own commit, with the lockfile.
- Never edit `package-lock.json` by hand. After a merge conflict, resolve `package.json` and run `npm install`.

## Environment variables

`.gitignore` excludes `.env*`, which would also exclude a future `.env.example`. Add `!.env.example` when one is needed, and keep only names and placeholder values in it. Never prefix a secret with `NEXT_PUBLIC_`.

## Claude Code and Codex

- `AGENTS.md` holds all shared instructions. Codex reads it directly; `CLAUDE.md` imports it.
- `next dev` manages the marked Next.js blocks in `AGENTS.md`. Leave them in place and write outside the markers.
- Record decisions and progress in `docs/`, not only in a chat or a tool's private memory.
- Do not run both tools on the same files at the same time. Commit or hand over first.

## The existing website

`D:\Peace iTech Inc\Projects\wadotax-2027` is read-only for this project. Do not edit, format, install or run Git write commands there. Copy approved assets from it into this repository.

## Definition of done

- The change works with fictional data at all three screen sizes.
- Loading, empty, error and no-permission states are handled where they apply.
- Keyboard use and labels are checked.
- Tests cover new logic, and the [checks for the change](#testing-a-change) pass.
- No real data, credentials or raw brand hex values in components.
- Contract changes are in `docs/API-CONTRACT.md`.
- `docs/PROGRESS.md` is updated for a completed milestone.
