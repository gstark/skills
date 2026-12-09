# Brief template: implementation slice

Paste in full, replace every `{{...}}`, and delete nothing else. Delegate with `delegate_task`, `mode: "async"`, `isolation: "worktree"`.

---

Act as the implementation subagent for this task.

You are implementing slip task `{{task id}}` of `{{project}}`: {{one-line scope}}.

Your checkout is the isolated git worktree that T3 created for you, on its own branch. Find it once with `git rev-parse --show-toplevel`, and use that absolute path (written `$ROOT` below) in every command and file path. Never edit `{{main checkout path}}`. That is the main checkout, and the coordinator merges your branch into `main`.

**DO NOT COMMIT.** The coordinator reviews your working tree, runs verification, commits, and updates slip.

Other children running in parallel: {{agent: paths, or "none"}}.

**Allowed paths.** You can create or change ONLY:
{{allowed paths}}

Leave every other file alone. Do not run `git stash`, `git checkout -- .`, `git reset`, or anything that changes files outside your scope. Do not create, edit or close slip tasks. If you need a file outside your allowed paths, stop and report it.

## Read first

1. Repository files: {{relevant files in $ROOT, including AGENTS.md or CLAUDE.md}}.
2. Reference code, read only: {{paths, or "none"}}.
3. Earlier decisions from slip: {{results of closed blockers, or "none"}}.

## Hard rules

{{the project invariants from AGENTS.md or CLAUDE.md, one per bullet}}
- No test-only code in production code.
- No new external dependency. If you need one, stop and report why.
- Comments explain why, not what.
- Do not keep code for backwards compatibility unless this brief says so.

## Test first

Work in vertical slices. Write a failing test for one behavior, write the smallest clean code that passes it, then go to the next behavior. Test public, observable behavior, not private internals. Keep a list of the tests in the order you wrote them.

## Decided (build exactly this)

{{exact file paths, APIs, CLI flags and output, error handling, edge cases}}

## Build

{{numbered list of concrete deliverables}}

## Verify (from `$ROOT`)

```bash
{{exact commands: typecheck, lint, tests, isolated build}}
```

## Report, briefly

1. Worktree path (`$ROOT`) and branch name.
2. Files added and changed.
3. Verify commands run, with exact pass and fail counts.
4. Tests in the order you wrote them, with the behavior each one drove.
5. Decisions you made where the brief left room, one sentence each.
6. Deviations from the brief, blockers, and follow-ups.
7. Any unexpected files that changed.
