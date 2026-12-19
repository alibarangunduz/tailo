---
name: feature
description: Run one Tailo feature or fix end to end with the agent team, from the user's intent, goal and guardrails to a reviewed, green branch. Use only when the user types /feature or explicitly asks for the agent team.
---

# /feature: intent to reviewed branch

The user gives intent, goal and guardrails. Agents write the code. The user approves the plan and every push, and does the merge.

## 1. Intent (you, once)
- Restate the goal, the acceptance criteria and the guardrails in a few lines. Read the code and tests the change touches.
- Check scope against `LAUNCH_PLAN.md`: Tailo does tailoring only.
- For work that spans sessions, write `docs/context/<epic>/` (committed to a public repo: no secrets, CV text, contact details or unfixed vulnerability details) (`intent.md`, `decisions.md`, `spec.md`, `tasks.md`). Skip this for anything that fits in one session.
- Split the work into small tasks, each with its own acceptance criteria.
- **Stop and get the user's OK on the plan** before any code. Also ask first for Prisma schema, auth, architecture or public API changes.

## 2. Branch
`git checkout -b <type>/<short-name>` from an up-to-date `main` (or the base the user names). Never work on `main`.

## 3. Implement (loop)
For each task, delegate to the `implementer` subagent with the task, its acceptance criteria and the guardrails. It loops until `npm run check` is green (including any version bump), or reports `blocked` or `needs your decision`, which you pass to the user.

When a task is green, commit it locally (Conventional Commits; the hooks run lint, related tests and typecheck). Reviewers and the test-writer read `git diff <base>...HEAD`, which shows committed work only.

## 4. Tests
Delegate to the `test-writer` subagent with the base branch. It fills test gaps, adds e2e specs for user-visible flows, and kills surviving mutants in the changed code. Commit its tests.

## 5. Review (in parallel)
Run the `/pre-pr` skill: `reviewer` and `security-reviewer` read the spec and diff in fresh contexts.
- `fix first` findings go back to the `implementer`; commit the fix, then review again.
- Stop and report `blocked` after 3 review rounds that do not reach `ship` (the AGENTS.md stop rule, applied per round).

## 6. Verify for real
- `npm run check`, `npm run test:e2e`, and `npm run test:mutation` when `src/lib` or `src/app/api` changed.
- Check the changed flow in a browser on the safe stack: `npm run e2e:db`, then `npm run e2e:serve` (local DB, fake Anthropic API, seeded test user; it prints the session cookie). Use a separate browser context for its cookie. Never use plain `npm run dev` for this: it loads `.env.local`, so writes land in Neon.

## 7. Hand over
- Report with the AGENTS.md template, including both reviewers' verdicts. Security findings go to the user in chat only.
- Ask the user before pushing. After an approved push, create the PR with `gh pr create` (title and body as in AGENTS.md "Sessions and context"). Never merge.
