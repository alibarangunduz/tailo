---
name: feature
description: Run one Tailo feature or fix end to end with the agent team, from the user's intent, goal and guardrails to a reviewed, green branch. Use when the user types /feature or asks to build, change or fix something in Tailo.
---

# /feature: intent to reviewed branch

The user gives intent, goal and guardrails. Agents write the code. The user approves the plan and every push, and does the merge.

## 1. Intent (you, once)
- Restate the goal, the acceptance criteria and the guardrails in a few lines. Read the code and tests the change touches.
- Check scope against `LAUNCH_PLAN.md`: Tailo does tailoring only.
- For work that spans sessions, write `docs/context/<epic>/` (`intent.md`, `decisions.md`, `spec.md`, `tasks.md`). Skip this for anything that fits in one session.
- Split the work into small tasks, each with its own acceptance criteria.
- **Stop and get the user's OK on the plan** before any code. Also ask first for Prisma schema, auth, architecture or public API changes.

## 2. Branch
`git checkout -b <type>/<short-name>` from an up-to-date `main` (or the base the user names). Never work on `main`.

## 3. Implement (loop)
For each task, delegate to the `implementer` subagent with the task, its acceptance criteria and the guardrails. It loops until `npm run check` is green, or reports `blocked`.

## 4. Tests
Delegate to the `test-writer` subagent with the diff. It fills test gaps, adds e2e specs for user-visible flows, and kills surviving mutants in the changed code.

## 5. Review (in parallel)
Run the `/pre-pr` skill: `reviewer` and `security-reviewer` read the spec and diff in fresh contexts.
- `fix first` findings go back to the `implementer`, then review again.
- Stop after 3 review rounds without reaching `ship`, and report `blocked`.

## 6. Verify for real
- `npm run check`, `npm run test:e2e`, and `npm run test:mutation` when `src/lib` or `src/app/api` changed.
- Start `npm run dev` and use the changed flow in the browser (Playwright MCP). Never trigger a paid model call or write to Neon for this.
- Version bump and CHANGELOG entry per AGENTS.md "Commit messages and versioning".

## 7. Hand over
- Commit with Conventional Commits. The hooks run lint, tests and typecheck.
- Report with the AGENTS.md template, including both reviewers' verdicts.
- Ask the user before pushing. After the push, create the PR with `gh pr create`: title and body as in AGENTS.md "Sessions and context". Never merge.
