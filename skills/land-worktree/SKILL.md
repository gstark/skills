---
name: land-worktree
description: Commit the work in the current git worktree, merge its branch into main, push main, then remove the worktree and delete the branch. Use when the user says "land it", "ship it", "commit, merge to main, push, remove worktree and branch", or invokes /land-worktree.
---

# Land a worktree

The user's request to run this skill is permission to commit, merge, push, and delete the branch. Do not ask again unless a step below says to stop.

## Workflow

```mermaid
flowchart TD
  A[Commit in worktree] --> B[Find main checkout]
  B --> C[Check main is clean and up to date]
  C --> D[Merge branch into main]
  D --> E[Push main]
  E --> F[Remove worktree]
  F --> G[Delete branch]
```

## Steps

1. Commit in the worktree.
   - Run `git status` and `git diff` first. Stage only files that belong to this task.
   - Stop and ask if you see unrelated changes, such as mass deletions of generated files.
   - Write a real commit message: a short subject, then a body that says why. Add no attribution trailers.
   - Skip the commit if the tree is clean and the branch already has commits that are not on main.
2. Find the main checkout.
   - Record the branch name: `git branch --show-current`.
   - Record the worktree path: `git rev-parse --show-toplevel`.
   - The main checkout is the first path in `git worktree list`.
3. Prepare main. Run every command from here on with `git -C <main checkout>`, or `cd` into the main checkout first.
   - `git status --porcelain` must be empty. If it is not, stop and tell the user. Do not stash. The stash stack is shared with other sessions.
   - The main checkout must be on `main`.
   - `git fetch origin`. If main is behind `origin/main`, run `git merge --ff-only origin/main`. If main has diverged from `origin/main`, stop and ask.
4. Merge: `git merge --no-edit <branch>`.
   - On conflicts, stop. Show the conflicting files and ask. Do not resolve them silently and do not run `git merge --abort` without asking.
5. Push: `git push origin main`.
   - If the push is rejected, fetch and merge `origin/main` again, then retry once. If it fails again, stop and report.
6. Remove the worktree: `git worktree remove <worktree path>`.
   - Never use `--force`. If git refuses, the worktree has untracked or changed files. Report them and ask.
   - The shell cwd was probably inside the worktree. Run later commands from the main checkout.
7. Delete the branch: `git branch -d <branch>`.
   - Use `-d`, not `-D`. A refusal means the branch is not merged. Stop and report.
8. Verify.
   - `git status -sb` on main shows `main...origin/main` with no ahead/behind count.
   - `git worktree list` no longer lists the worktree.

## Report

Tell the user:

- the commit hash and subject
- the merge commit hash
- the pushed range, for example `689292ec6..a328cb218`
- that the worktree and branch are gone
- anything the deploy owes, such as pending migrations, if the diff added any
