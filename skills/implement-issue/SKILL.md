---
name: implement-issue
description: Implement an issue end to end without supervision. Creates a worktree, builds the change with TDD, proves it, reviews it, merges it into the starting branch and closes the issue. Use when the user says "implement issue", "work on issue", "do issue N" or gives an issue number to build.
---

# Implement Issue

Take an issue from spec to done. The user is not watching this thread. Your
updates go unread until long after you stop, so finish the work or stop
cleanly with the state recorded on the issue.

NOTE: Use the `git-bug` skill before any interaction with git-bug.

## Permission

The request to implement an issue is the permission for this task. It grants:

- Creating a worktree and branch, committing on that branch.
- Running the test methods that Proof needs, without asking first. This
  overrides ask-first rules for running the app, a dev server, browser
  automation, screenshots and visual checks. Rules about how to test still
  apply. Follow the commands, fixtures and checks the project names.
- Merging the branch into the starting branch once the merge gate passes.
- Opening, commenting on and closing issues.
- Removing the worktree and branch after a successful merge.

It does not grant: pushing, touching production, deleting data, changing
things outside the repository, force-pushing any branch, or bypassing a
harness approval prompt. Do not run tools with sandbox or approval bypass
flags.

## Input

Accept the issue number as an argument or ask for it. Detect the issue system
at runtime:

- `git-bug`: `test -d .git/git-bug`
- Otherwise GitHub Issues via `gh`

Read the title, body and every comment.

## Workflow

Run the phases in order. Do not pause between phases.

### Phase 0: Setup

Record the starting branch. It is usually `main` but can be another branch.

Create a worktree at `.worktrees/issue-<number>-<slug>` with a branch of the
same name. The slug is the kebab-case title, max 40 characters.

Change into the worktree and run the project's install step.

### Phase 1: TDD implementation

Invoke the `tdd` skill with the issue as the spec.

- On ambiguity, make a reasonable choice and record it for the report.
- If a choice is uncertain, open a new issue that documents the assumption.
- Make the smallest change that closes the issue. Fix the case the issue
  names, not every case that could happen.
- Continue until all tests pass.

### Phase 2: Proof

Proof is evidence you observed yourself in this session: command output, a
reproduction, a screenshot. Collect it for every change in the diff.

- Reproduce the original failure, apply the fix, watch the same reproduction
  pass. For a feature, show the new behaviour working.
- Run the checks the project's CI runs: format, lint, type-check, tests. Use
  the project's own commands (`just check`, a rake task, a package script).
- For UI or runtime behaviour, run the app and look at the change. Green tests
  with mocks do not prove that the user experience works.

If you cannot find a way to prove a change, you do not have confidence. Stop
and follow "On failure".

### Phase 3: Code review

Run `codex review --base <starting-branch>` and take its output as the review.

Also review the diff against the project's rules in `CLAUDE.md` and
`AGENTS.md`. The agent should have followed them already. Check anyway.

### Phase 4: Fix review findings

Apply a fix only when all three hold:

- **In scope:** touches only files changed in this implementation.
- **Small:** needs no new tests and no significant restructuring.
- **Low risk:** cannot introduce a regression.

Collect proof for each fix, as in Phase 2. Everything else becomes a new issue
with one label:

- `refactor`: code structure, duplication, coupling
- `tech-debt`: missing tests, error handling gaps, workarounds
- `enhancement`: new features or capabilities discovered

### Phase 5: Retrospective

Review the diff and the friction met during implementation. For each concrete
code finding ("module X was hard to test because of coupling to Y"), open a
labelled issue. Code findings only, not process observations.

### Phase 6: Merge gate

All of these must be true on the latest commit:

- Your proof covers every change in the diff, including review fixes.
- The project's checks pass on the final commit.
- Every review finding is fixed or has a new issue.
- The branch merges into the starting branch without conflicts. If the
  starting branch moved, rebase and run the checks again.

If the gate fails and you cannot fix it, follow "On failure".

### Phase 7: Close

1. Commit on the worktree branch.
2. Merge into the starting branch.
3. Remove the worktree and delete the branch.
4. Comment on the issue with the report below.
5. Close the issue.

## Report

Post the same report on the issue and as your final message:

```
Issue #N closed. Merge commit <sha> on <starting-branch>.
Proof: <one line per method: tests, checks, reproduction, app run>
Decisions: <each assumption made for the user, or "none">
Review: <findings fixed>, <findings deferred to issues>
New issues: #A (refactor), #B (tech-debt)
Risks: <what the proof does not cover, or "none">
```

## On failure

If a phase is stuck after reasonable effort:

1. **Stop.** Do not retry blindly. Do not destroy evidence.
2. **Comment on the issue** with the current phase, what failed, the branch
   name and worktree path, what was completed, and the exact error or blocker.
3. **Ask the user** with the harness's question tool (`AskUserQuestion` in
   Claude Code) so the thread shows it is waiting. Put the issue link, the
   blocker and the options in the question, your recommendation first.
4. Leave the worktree, branch and issue open. If no question tool is
   available, start your final message with the question.
