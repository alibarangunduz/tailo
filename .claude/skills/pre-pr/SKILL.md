---
name: pre-pr
description: Review the current Tailo branch before a PR with two read-only agents in parallel, the general reviewer and the security reviewer, and merge their findings into one verdict. Use when the user types /pre-pr, before pushing, or as step 5 of /feature.
---

# /pre-pr: two reviewers, one verdict

1. Work out the base: `main`, or the branch the user names (for a stacked PR, its parent branch). Get the diff stats with `git diff --stat <base>...HEAD`. If the diff is empty, say so and stop.
2. Collect the spec: `docs/context/<epic>/spec.md` if there is one, otherwise the intent from the conversation.
3. In one message, start both subagents in parallel, each with the base, the spec and this instruction: "Review `git diff <base>...HEAD`."
   - `reviewer`: correctness, AGENTS.md rules, test integrity, versioning.
   - `security-reviewer`: auth and `userId` scoping, guardrails, PII in logs, secrets, dependencies, GDPR.
4. Check each finding yourself before passing it on: open the file and line, and drop anything you cannot confirm.
5. Report:

```
Verdict:   ship | fix first | needs your decision   (the stricter of the two)
Findings:  confirmed only, most severe first: file:line, what breaks (one line each)
Reviewers: reviewer <verdict>, security-reviewer <verdict>
Dropped:   findings you could not confirm, and why
```

Read only: this skill never edits, commits, pushes or comments on GitHub. Fixes go through the `implementer`.
