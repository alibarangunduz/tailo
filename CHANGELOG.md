# Changelog

All notable changes to Tailo. Versions follow [SemVer](https://semver.org/) and
commit subjects follow [Conventional Commits](https://www.conventionalcommits.org/);
see "Commit messages and versioning" in AGENTS.md.

## [0.3.3] - 2026-12-31

### Fixed

- Sign-in: when the request to start Google sign-in fails, the button can be
  used again instead of staying on "Redirecting...".

## [0.3.2] - 2026-12-31

### Fixed

- PDF upload: a damaged or password-protected PDF now shows a clear error (422)
  instead of a server error that left the button stuck on "Parsing...". A lost
  connection no longer freezes the upload either.
- PDF upload: the extracted text keeps its line breaks instead of becoming one
  long paragraph.
- Tailored result: projects are shown on screen and included in "Copy text",
  not only in the exported PDF.
- A failed master CV save no longer says "Saved!".
- A changed CV name is saved when tailoring, and Tailo asks before unsaved
  changes are discarded by switching CVs, starting a new one or uploading a PDF.

## [0.3.1] - 2026-12-19

### Fixed

- Upgraded dependencies to clear every production `npm audit` advisory (14,
  four of them critical): `next` and `eslint-config-next` 16.5.3, `next-auth`
  5.0.0-beta.32, `@auth/prisma-adapter` 2.11.3, `ai` 6.0.351,
  `@ai-sdk/anthropic` 3.0.148, `@ai-sdk/react` 3.0.354, `zod` 4.6.7, plus
  transitive fixes. All stay within their current major versions.
- `src/lib/tailor.ts`: the provider options map is typed to the one field it
  sets (`effort`), which the upgraded AI SDK types require. The request still
  sends `effort: medium` (verified on the wire in the e2e suite).

### Added

- Playwright end-to-end suite (`npm run test:e2e`) against a production build,
  a throwaway Postgres and a fake Anthropic API: sign-in redirects and 401s,
  tailoring, history, one-page PDF export with extractable text, settings and
  cross-user isolation.
- Coverage thresholds on `src/lib` and `src/app/api`, Stryker mutation testing
  (`npm run test:mutation`), and tighter integration tests that close gaps the
  mutation run found (CV list column allowlist, delete target, history order,
  partial CV updates, non-string `masterCVId`).
- Git hooks (Husky): lint-staged, related tests and typecheck on commit,
  commitlint on the message, the coverage suite on push.
- CI jobs for e2e, mutation, commitlint and a production dependency audit;
  Dependabot for npm and GitHub Actions.

### Changed

- `npm run lint` fails on warnings.
- Prettier formats the codebase (`npm run format`); CI checks formatting.
- SonarQube Cloud analysis in CI (`sonar-project.properties`), active once the
  `SONAR_TOKEN` secret is set.

## [0.3.0] - 2026-10-19

### Removed

- **Find Jobs** (Adzuna job search, the `/jobs` page, `/api/jobs/search` and
  the Haiku ranking call). Tailo now focuses on tailoring only. The
  `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` environment variables are no longer used.
- The hardcoded default contact header and project link, which put the owner's
  contact details into every new user's settings and PDF.

### Changed

- **Breaking:** `/api/tailor` requires `masterCVId` and tailors the saved CV
  text from the database; the request body's CV text is ignored. The route no
  longer creates a master CV on its own. The tailor page saves new or edited
  CV text first ("Save CV and tailor").
- A new user's PDF header is seeded from their own account name and email.

### Fixed

- `/api/tailor` no longer writes model output (CV content) to the server log
  when saving a result fails.

### Added

- `LAUNCH_PLAN.md`: the full v1 launch plan.

## [0.2.0] - 2026-10-19

### Added

- Inline editor for the tailored CV (summary, skills, roles, bullets, projects,
  education); edits feed the PDF export and copied text.
- One-line role headers in the PDF, with a notice when a company name had to be
  shortened.
- Tailoring eval (`evals/tailor`): format, one-page and honesty checks plus a
  pairwise judge, for comparing models and prompts before shipping.
- Test suite (Vitest): unit, integration, component and offline eval tests;
  every API route is checked for a 401 when signed out.
- GitHub Actions CI: lint, typecheck and tests on pull requests and on `main`.

### Changed

- Tailoring model upgraded to Claude Sonnet 5.5 (medium effort), with a 16k
  output cap that covers its thinking.
- The tailoring call moved to `src/lib/tailor.ts`, shared by `/api/tailor` and
  the eval.

## [0.1.0] - 2026-05-31

### Added

- Core tailoring: master CV and job description to a tailored CV, match score
  and gap analysis, streamed from Claude.
- "Fill the gap" regenerate flow with supplemental details.
- One-page, ATS-friendly PDF export following the master CV template, named
  `name_cv_year_company`.
- Saved master CVs with switching, renaming and deletion; PDF upload with text
  extraction.
- Generation history.
- Settings page for the PDF contact header.
- Google sign-in (Auth.js) with per-user data isolation.
- Find Jobs: CV-ranked job search via Adzuna.
- Zod input guardrails, LLM output caps and per-user rate limiting.
