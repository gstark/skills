# Review a slice before you commit it

Run every check yourself in the child's worktree, with absolute paths. Get the path from the child's report or from `git worktree list`. Do not edit the main checkout until Step 5. A child's green report is a claim, not evidence.

## 1. Drift and thread check

- Run `git -C <worktree> status --short`. Every changed or untracked file must be on the brief's allowed paths. Investigate anything else before you touch it.
- Check `task_status` on the child. If `latestTerminalRunId` is newer than the run you review, call `t3_thread_read`, because the user may have stepped in.
- Never commit build output, logs, temporary data, local caches or slip IDs.

## 2. Read the full diff

Read every added and changed file against the brief's `## Decided` section and against each project invariant. Look for:

- Broken invariants.
- Test-only code in production paths.
- Dead code, backwards-compatibility shims nobody asked for, and dependencies nobody approved.
- Comments that restate the code instead of saying why.

A sound small decision beyond the brief can stay. Note it in the slip result. A violation of `Decided` or of an invariant goes back to a fresh round-2 `delegate_task` (`-r2`). Fix one-line nits yourself.

## 3. Run verification yourself

In `<worktree>`, run every verify command from the brief that applies to the slice: typecheck, lint, tests, and an isolated build. Use isolated data directories. Clean up temporary folders and stop any processes you started.

## 4. Test-first evidence

- Every behavior in `## Decided` has a real test or executable proof, not a mock that hides runtime behavior.
- Tests use public interfaces and clean up after themselves.

## 5. Commit, merge and clean up

Stage the slice's files by name, and commit on the worktree branch. Write a short message that describes the work. Use no AI attribution, no `Co-Authored-By`, and no slip IDs.

```bash
git -C <worktree> add <files...>
git -C <worktree> commit -m "<message>"
git -C <main checkout> merge --ff-only <branch>
git -C <main checkout> worktree remove <worktree>
git -C <main checkout> branch -d <branch>
```

If `main` moved after the worktree branched, run `git -C <worktree> rebase main`, run Step 3 again, then merge.

## 6. Update slip and report

1. Close the task:
   ```bash
   slip done <id> -r "<what shipped, decisions, verify commands and pass counts, follow-ups>" --commit HEAD
   ```
   If the task stays open, remove its `Building:` line instead.
2. Create a slip task for each follow-up, and add blockers where needed.
3. Report to the user: the task closed, the model used, the commit on `main`, a verification table, decisions and follow-ups, and the next ready tasks from `slip list --ready`.
