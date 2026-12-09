---
name: next-phase
description: Fire off a team of opus agents to implement the next phase of the current feature plan in parallel, merge their work back, run a CodeRabbit review, fold in valid findings, then clean up.
---

# Implement the next phase with a team of opus agents

## 1. Identify the phase

- Find the plan doc for the current branch's feature (e.g. `doc/lms/plan.md` on the `lms` branch). Phases are marked ✅ COMPLETED / 🚧 IN PROGRESS.
- The target is the IN PROGRESS phase, or the first phase with no completion marker. Read its full section: deliverables, dependencies, notes.
- Record the base commit for the later review BEFORE any work: `BASE=$(git rev-parse HEAD)`.

## 2. Decompose and parallelize

- Split the phase into work items. Items touching disjoint areas (e.g. backend models/API vs SPA routes/components vs tests-only) run in parallel; genuinely dependent items run as sequential stages.
- Before spawning, gather the style/testing context each agent needs and put it IN their prompts — agents don't inherit this conversation.

## 3. Spawn the team

- Use the Agent tool with `model: 'opus'`. Launch independent agents in ONE message so they run concurrently.
- Any agent that edits files gets `isolation: 'worktree'` so parallel edits don't collide.
- Every agent prompt must include:
  - The exact plan-section text for its work item.
  - "Match existing code style and testing patterns — read neighboring code/tests first and mirror them" plus concrete pointers (an existing model + its test, an existing raxon route file, an existing SPA feature dir).
  - Project conventions: `bundle exec` for all Rails commands; run engine tests from the app root (`rails test engines/<name>/test`), never `cd` into the engine; SPA checks via `npm run typecheck` / `npm run lint` in `spa/`; no `any` in TS; no test-specific code in production code.
  - "Commit your work in your worktree when green, and report your branch name and commit SHAs."
- Verify each agent's result as it completes; send follow-ups via SendMessage rather than respawning.

## 4. Merge back

- Merge each agent's worktree branch into the current branch (`git merge <branch>`); resolve conflicts yourself.
- After all merges: run the full affected test suites, SPA typecheck/lint. Fix anything red before proceeding.

## 5. CodeRabbit review

- Run against the pre-phase base: `coderabbit review --agent --type committed --base-commit $BASE`
  (the CLI is `coderabbit`, not `coderabit`).
- Reviews can take a LONG time — run in the background with a generous timeout and poll; `coderabbit review findings` re-prints the last results.
- Triage findings yourself: fold in the ones that are correct, skip false positives/style-opinion noise (note briefly why). Commit the fixes and re-run affected tests.

## 6. Clean up and stop

- Stop any still-running subagents (TaskStop).
- Remove merged worktrees and branches: `git worktree remove <path>` then `git branch -d <branch>`; `git worktree prune`.
- Update the plan doc's phase marker (✅ COMPLETED) if the phase is fully done.
- Summarize what shipped, what was folded in from review, and anything deferred — then stop. Do not start the next phase.
