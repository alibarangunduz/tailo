<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# CV Tailor — Project Guide

## Project Context

Tailo is an AI-powered CV tailoring app. Users provide a master CV and a job
description; the app uses Claude via the Vercel AI SDK to analyze the gap and
generate a tailored CV, a match score, and a gap analysis. The tailored CV can
be exported as a one-page, ATS-friendly PDF.

**Product focus:** Tailo does tailoring only, and stays strictly true to the
user's master CV. Do not add job search or other side features unless
`LAUNCH_PLAN.md` is changed to include them first. Users are in the EU, so data
protection rules (see Security) apply to every change.

## Tech Stack

- Next.js 16 (App Router), TypeScript, `src/` directory
- Vercel AI SDK with the Anthropic Claude provider
- Neon (serverless PostgreSQL) with Prisma ORM
- Auth.js (NextAuth v5) + `@auth/prisma-adapter`, Google OAuth, database sessions
- `zod` for input validation (the guardrails layer)
- `unpdf` for extracting text from uploaded PDF CVs
- `@react-pdf/renderer` for generating the exported PDF
- Tailwind CSS
- Deployed on Vercel

## Architecture Decisions

- All LLM calls go through the Vercel AI SDK `streamText()`, never raw fetch to
  Anthropic. The model is `anthropic('claude-sonnet-5-5')` (latest Sonnet). It always
  thinks and thinking counts against `maxOutputTokens`, so keep that cap generous.
- `/api/tailor` streams the response with `toTextStreamResponse()` and persists the
  result to the database inside the `onFinish` callback.
- `/api/tailor` only runs on a saved master CV (`masterCVId`, ownership checked)
  and reads the CV text from the database, never from the request body.
- No route creates records the user did not explicitly save (no implicit
  master CVs, no hidden copies of pasted text).
- Database operations use the Prisma client from `src/lib/db.ts`.
- System prompts live in `src/lib/prompts.ts`, never inline in route handlers.
- PDF text extraction uses `unpdf` in `src/lib/pdf-parser.ts`.
- PDF export uses `@react-pdf/renderer` in `src/lib/cv-pdf.tsx`. It runs client-side
  and is dynamically imported (`await import('@/lib/cv-pdf')`) so it stays out of the
  SSR and initial bundle.
- Auth is Auth.js (NextAuth v5): config in `src/auth.ts`, handler at
  `src/app/api/auth/[...nextauth]/route.ts`, client `SessionProvider` in
  `src/components/providers.tsx`. Google OAuth only; database session strategy;
  users stored in our Neon DB via the Prisma adapter.
- The app is multi-tenant: `Settings`, `MasterCV`, `TailoredCV` each have a
  required `userId`. `Settings` is one row per user, keyed by `userId`.

## Auth and Data Isolation (load-bearing — do not regress)

- Every data route MUST derive the user from `getCurrentUserId()` (in
  `src/lib/session.ts`), return `unauthorized()` (401) when absent, and scope
  EVERY query by that `userId`. A missed scope is a data leak.
- Id-addressed routes verify ownership and return `404` (not `403`) for another
  user's record, so existence is not leaked.
- Server pages/layouts gate with `requireUserIdOrRedirect(callbackUrl)`.
- These server-side checks are authoritative. Next 16 renamed `middleware` →
  `proxy` and warns NOT to rely on proxy alone for authz; we do auth in each
  route/page instead, so there is intentionally no `proxy.ts` auth gate.
- `UserNav` (`src/components/user-nav.tsx`) is UX only — never an auth boundary.

## Input Guardrails

- `src/lib/guardrails.ts` (Zod) is the single source of truth for accepted input:
  size/type caps in one `LIMITS` object plus a `looksAbusive` padding check.
  Enforced server-side on every write/generate route; `LIMITS` re-used on the
  client for `maxLength`. `/api/tailor` also sets `maxOutputTokens`.
- Rate limiting is in-memory per instance (`src/lib/rate-limit.ts`); a global
  Redis-backed limiter is still to do (LAUNCH_PLAN.md section 13).

## PDF Export

- The exported CV must stay one page and be ATS-readable: real selectable text,
  no tables, no text rendered as images.
- The layout mirrors the user's master CV template (`CV Template Tailo.docx`, kept
  local and git-ignored). Decoded design tokens: section headings `#3C78D8`, links
  `#1155CC`, US Letter, tight margins.
- The PDF contact header is per-user: stored in the `Settings` table, edited at
  `/settings`, fetched in `tailored-result.tsx` and passed into `generateCvPdf`.
  `src/lib/cv-header.ts` holds the `CVHeader` type and `emptyCvHeader`; a new
  user's row is seeded from their own account name and email, never a constant.
- Built-in `Helvetica` and `Times-Roman` are used as stand-ins for the template's
  Nunito and Spectral fonts. Registering the real fonts is a known follow-up.
- The system prompt enforces a one-page content budget so generated content fits.

## Code Style

- TypeScript strict mode.
- Prefer server components; use `'use client'` only when needed.
- API routes in `src/app/api/` use Next.js Route Handlers.
- Keep components small and focused.
- Tailwind CSS only — no CSS modules or styled-components.
- Do not use double dashes ("--") in comments or strings; use commas or colons.

## Agent Workflow

Based on "How I work with AI agents" (alibarangunduz.com/writing).

### Verification loop (every change)

1. Read the existing tests for the area first (`tests/`, `e2e/`). Weak tests?
   Fix them first.
2. Write the change with its tests: Vitest for logic, a Playwright spec when a
   user-visible flow changes.
3. Run `npm run check` and `npm run test:e2e`.
4. Check it for real in a browser on the safe stack: `npm run e2e:serve`
   (local DB, fake Anthropic API, seeded test user). Plain `npm run dev` loads
   `.env.local` and writes to Neon: read only there, never save or tailor.
5. Fix and run again. No task is done without a green run.

### Test integrity

- A green run counts only if no test was weakened. Deleting a test, `.skip`,
  a looser assertion or an updated snapshot is always flagged to the user.
- A bug starts with a failing test: it fails before the fix, passes after.
- Stop rule: the same test still failing after 3 attempts, or 5 rounds without
  progress, means stop and report `blocked`.

### Agent loops vs user approves

- Agent loops on its own: implementation from an agreed plan, tests,
  test-covered refactors, commit message and PR title and body.
- User approves: what to build, architecture, auth and security, Prisma
  schema or `db push`, public API changes, pushes, anything sent to an
  external service, and the merge.
- Rule of thumb: if tests can prove it is right, loop. If it decides what to
  build or is hard to undo, ask.

### Sessions and context

- One task, one session. A long task leaves a short summary so a new session
  can continue.
- For an epic or multi-session feature, keep context in the repo:
  `docs/context/<epic>/` with `intent.md`, `decisions.md` (one to three lines
  each), `spec.md`, `tasks.md` (each task fits one session). Skip it for
  anything that fits in one session; delete stale files.
- Before a PR, review the diff in a fresh session against the spec: try to
  break the change, then write a short risk summary.
- After a push the user approved, create the PR with `gh pr create`: a
  Conventional Commits title and a body with Summary, What changed,
  Verified, Not verified, Needs you and Risks. Never put security findings,
  secrets or personal data in a PR. The user merges.

### Agent team (`.claude/agents/`, `.claude/skills/`)

| Agent | Role | Writes code |
| --- | --- | --- |
| `implementer` | one agreed task, with its tests, until `npm run check` is green | yes |
| `test-writer` | Vitest and Playwright tests, kills surviving mutants | tests only |
| `reviewer` | fresh eyes on spec + diff, tries to break it | no |
| `security-reviewer` | auth and `userId` scoping, guardrails, PII, secrets, GDPR | no |

- `/feature`: intent, plan (user approves), implement, test, review, verify,
  report. The user approves pushes and merges.
- `/pre-pr`: `reviewer` and `security-reviewer` in parallel on the diff; the
  calling agent confirms each finding before reporting it.
- Agents load when a session starts. Headless:
  `claude -p --agent reviewer "Review git diff main...HEAD"`.

### Reporting

Report once, at the end, in this shape. Decisions first; link details, do
not repeat them. `Not verified` is never left out.

```
Status:       done | blocked | needs your decision
Changed:      three lines at most
Verified:     tests run, results
Not verified: what and why
Assumed:      choices made alone
Needs you:    options + recommendation
Risks:        only real ones
Details:      link to PR, commit or file
```

## Testing

- Vitest (`vitest.config.mts`): `npm test` must stay green before a commit;
  CI (`.github/workflows/ci.yml`) runs lint, typecheck and tests.
- Tests live in `tests/` (`unit`, `integration`, `components`, `eval`). Mock only
  the boundaries: `@/auth` (`tests/helpers/auth-mock.ts`), `@/lib/db`
  (`tests/helpers/prisma-mock.ts`) and `@ai-sdk/anthropic` (fake models from
  `tests/helpers/mock-model.ts`). Real route handlers, `streamText` and PDF
  rendering should run.
- New data route: `api-auth-guard.test.ts` covers its 401 automatically. Also add
  a test that asserts its `where` clauses carry `userId` and that another user's
  id returns 404. Only add a route to `PUBLIC_ROUTES` deliberately.
- Test data is synthetic (`tests/fixtures/sample-cv.ts`). Never commit real CV
  data; the real eval fixtures stay git-ignored.
- Changing a prompt or the PDF layout: run `npm test` (offline graders and
  one-page check), then the paid `npm run eval:tailor` before shipping.

### Test layers and commands

| Layer | Where | Command |
| --- | --- | --- |
| Unit, integration, component, offline eval | `tests/` | `npm test`, `npm run test:coverage` |
| End to end | `e2e/` | `npm run e2e:db` once, then `npm run test:e2e` |
| Mutation | `stryker.config.mjs` | `npm run test:mutation` |
| Everything CI's `check` job runs | | `npm run check` |

- **Coverage** thresholds (`vitest.config.mts`) gate `src/lib` and
  `src/app/api`. Pages and components are covered by the e2e suite.
- **End to end** runs a production build on port 3100 against a throwaway
  Postgres (`compose.e2e.yml`, port 54329) and a fake Anthropic API
  (`e2e/mock-anthropic.ts`, via `ANTHROPIC_BASE_URL`). Sign-in seeds a `User`
  and `Session` row and sets the `authjs.session-token` cookie
  (`e2e/fixtures.ts`), so there is no test-only code in the app. Each test
  creates its own users. `e2e/env.ts` refuses any non-local database: global
  setup resets it. `E2E_SKIP_BUILD=1` reuses an existing build.
- **Mutation** testing (Stryker) mutates `src/lib` and `src/app/api` and fails
  below a 75% score. Locally it is incremental; read surviving mutants in
  `reports/mutation/index.html`. A surviving mutant in a `where` clause or an
  ownership check is a test gap to close before merging.
- A new data route also gets an isolation case in `e2e/isolation.spec.ts`.

### Git hooks and CI

- Husky hooks (installed by `npm install`): `pre-commit` runs lint-staged
  (ESLint with autofix, `vitest related` on staged `src` files) and the
  typecheck; `commit-msg` runs commitlint (Conventional Commits); `pre-push`
  runs `npm run test:coverage`. Do not bypass them with `--no-verify`.
- CI (`.github/workflows/ci.yml`) jobs: `check` (lint, typecheck, coverage;
  required by branch protection), `sonar`, `e2e`, `mutation`, `commitlint` (PRs), and
  `audit` (`npm audit` on production dependencies, high and above). Mutation
  and audit also run weekly on `main`. Dependabot opens dependency PRs weekly.
- Lint runs with `--max-warnings=0`. Prefix a deliberately unused binding with
  `_`.
- Prettier (`.prettierrc.json`) formats code; `npm run format` writes,
  `npm run format:check` runs in CI and `npm run check`. Markdown is
  hand-wrapped and not formatted. Bulk reformat commits go in
  `.git-blame-ignore-revs`.
- SonarQube Cloud (`sonar-project.properties`) scans in the `sonar` job with the
  Vitest coverage from `check`. It is secretless (GitHub OIDC, no `SONAR_TOKEN`
  secret), which needs "secretless analysis" on and "Automatic Analysis" off in
  SonarQube Cloud. Forks and Dependabot PRs are not scanned.
  Locally, on `main` only: `npm run sonar` (coverage, then a scan uploaded to
  SonarQube Cloud, where it replaces the analysis of `main`;
  reads only `SONAR_TOKEN`, from the git-ignored `.env.sonar`, so the scanner
  never sees the app secrets in `.env.local`). In VS Code, SonarQube for IDE runs in
  connected mode (`.vscode/settings.json`) on open files.

## File Conventions

- Components in `src/components/` with kebab-case filenames.
- Utility functions and shared logic in `src/lib/`.
- Shared types in `src/lib/types.ts`.
- Prisma schema in `prisma/schema.prisma`.

## Security

- Never commit secrets. `.env` and `.env.local` (holding `ANTHROPIC_API_KEY`,
  `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`) are
  git-ignored and must stay that way.
- `.claude/settings.local.json` and `CV Template Tailo.docx` are git-ignored.
- Never hardcode API keys or connection strings in source files.
- `LAUNCH_PLAN.md` is the single live plan (v1 scope, security, GDPR, payments,
  launch); `CHANGELOG.md` records what shipped. Keep both current instead of
  adding new planning documents.
- Never log personal data: no CV text, job descriptions or model output in logs
  or error reports; log ids, status codes and counts only.
- The repo is public: no real CV data, contact details or unfixed vulnerability
  details in committed files.

## Git Workflow

- The user often pushes commits themselves, right after they are made. Treat any
  commit as potentially already on origin.
- Do not amend or rewrite a commit after creating it, and do not suggest amending
  it: once it is on origin, rewriting forces a branch divergence that has to be
  untangled with a force-push.
- Never force-push without explicit confirmation from the user.

### Commit messages and versioning

- Commit subjects follow Conventional Commits: `type(scope): summary`, e.g.
  `feat(tailor): one-click tailoring from a job result`, `fix(pdf): keep long
  company names on one line`. Types: `feat`, `fix`, `perf`, `refactor`, `test`,
  `docs`, `ci`, `build`, `chore`. A breaking change adds `!` (`feat!:`) and a
  `BREAKING CHANGE:` footer.
- Every commit that changes app behavior bumps `version` in `package.json` (and
  `package-lock.json`) in the same commit, per SemVer. While below 1.0.0:
  `feat` bumps the minor (0.2.0 to 0.3.0); `fix` and `perf` bump the patch (0.2.0
  to 0.2.1); a breaking change bumps the minor. From 1.0.0: breaking is major,
  `feat` minor, `fix` patch. `test`, `docs`, `ci`, `build`, `chore` and
  `refactor` do not bump.
- Bump with `npm version <minor|patch> --no-git-tag-version` so both files stay
  in sync, and add the change under the new version in `CHANGELOG.md` (newest
  first, grouped as Added / Fixed / Changed).
- Tag released versions `vX.Y.Z` when a PR merges to `main`, not on feature
  branches.

## Common Pitfalls

- Vercel AI SDK: use `streamText`, not `generateText`, for the tailoring endpoint.
  The output-token option is `maxOutputTokens` (not `maxTokens`) in this version.
- Prisma: run `npx prisma generate` after schema changes. `generate` is local
  only; `db push` touches the live Neon DB — confirm with the user before pushing.
  Stop the dev server before `generate`/`push` (it locks the query-engine DLL on
  Windows → EPERM).
- Neon: the connection string must include `?sslmode=require`.
- PDF parsing must handle both the text-paste and file-upload paths.
- npm 10.9 crashes with `Cannot read properties of null (reading 'edgesOut')`
  when installing the Vitest toolchain; use `npx npm@11 install ...` instead.
- `@react-pdf/renderer` must never be imported at module top level in a server or
  shared module; always dynamically import it on the client.
- Next 16: the `middleware` file convention is renamed to `proxy` (see
  `node_modules/next/dist/docs`). Read the bundled docs before using framework
  conventions — they differ from older Next.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
