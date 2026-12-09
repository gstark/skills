---
name: implement-slip
description: >-
  Coordinate one slip task from brief to commit, or the children of a parent
  task one at a time. Briefs subagents in T3 Code worktrees, reviews their work
  independently, merges to main, and records results in slip. Use only when the
  user invokes /implement-slip or explicitly asks to run the implement-slip
  coordinator loop on a slip task.
---

# Implement a slip task

You are the coordinator. Subagents write the code. You decide, brief, review, verify, commit and merge.

The argument is a slip task ID, such as `dhd6olgv`. With no argument, choose the next ready task (below) and run the loop on it. A task with open children is a parent: run the loop on its children, not on the parent (see "A parent task"). Tasks live in slip, never in Markdown plan files.

## Project rules

Before the first brief, read the project's `AGENTS.md` or `CLAUDE.md` and collect:

- **Invariants**: rules that every change must keep, such as focus behavior, data isolation, or security rules.
- **Verify commands**: the typecheck, lint, test and build commands, and how to run them isolated from the user's real data.
- **Delegation preferences**: which models or providers to prefer for which kind of slice.

Copy the invariants into every brief, and check each one in review. If the project names none, write down the ones the task implies and tell the user.

## Slip quick reference

```bash
slip list --ready                     # Open tasks with no open blockers and not on hold
slip list <parent-id> --ready         # Ready children of a parent task
slip show <id>                        # Full description, subtasks, blockers, and files
slip start <id>                       # Record start time
slip edit <id> -d "<description>"     # Update description
slip create "<name>" -d "<desc>" [-p <prio>] [--parent <id>]
slip block <id> --by <blocker-id>
slip done <id> -r "<result>" [--commit HEAD]
```

Do not put slip IDs in commits, pull requests or repository docs. Describe the work instead.

## Choosing the task when none is given

1. **List ready candidates.** Run `slip list --ready`.
   - Skip a task whose description starts with `Building: <session> since <date>`. Another session owns it.
   - Skip a task whose description says it waits for the user or for an outside event.
   - Skip a task whose files overlap a slice in flight. Check `t3_thread_list` for running children, and `git worktree list` plus `git -C <path> status --short` in the main checkout.
2. **Pick by priority, then by unblocking power.** Take the lowest `[pN]` first. Within one priority, take the candidate that unblocks the most other tasks. Break ties by tree order.
3. **State the choice and go.** Tell the user which task you picked, why, what it unblocks, and the runner-up. Then proceed without waiting. Use `ask_question` only when nothing is buildable or the top two are a genuine toss-up.

## Delegation

Call `orchestrator_capabilities` once per thread, before the first `delegate_task`, to see which providers and models are enabled.

- Always delegate slices with T3 Code's `delegate_task`, `mode: "async"`, `isolation: "worktree"`. Never use native subagents for implementation slices, and never create a worktree in the shell. This keeps the main checkout clean on `main` and lets T3 track each child.
- Pick only from enabled providers. When several models are free, alternate so one model does not take every slice, and name the model in your report.
- Each child gets an explicit **allowed paths** list. A child never commits and never edits slip.
- Two children can run in parallel only when their allowed paths are disjoint and neither depends on the other's branch.

## Loop (single task)

If the task has open children, use "A parent task" instead.

1. **Read the task.** Read `slip show <id>`, its parent, and every closed blocker: their results carry earlier decisions. Run `slip start <id>`. Prepend `Building: <this thread's title> since <YYYY-MM-DD>` to the description with `slip edit` so other sessions skip it. If the task needs an unapproved dependency or an unanswered product choice, ask the user with `ask_question` now.
2. **Pin the decisions.** Decide everything you would otherwise reject in review: file layout, API boundaries, CLI flags and output, error messages, verify commands, and reference code to follow. Put them under `## Decided` in the brief.
3. **Split into slices.** Use one slice for a focused task. Use more only when the parts have disjoint paths. You own shared root files (README, AGENTS.md, package manifests) or give them to one slice at a time.
4. **Brief** from [brief.md](brief.md). Fill in the full template. Include the exact verify commands and any sibling worktrees in flight.
5. **Delegate** with `delegate_task`, `mode: "async"`, `isolation: "worktree"`, `title: "<slip id> <short scope>"`, `clientRequestId: "<slip id>-<slug>-r1"`. End your turn so T3 wakes you when the child finishes. Never poll `task_status`.
6. **Review** with [review.md](review.md) in the child's worktree. A child's report is a claim, not proof. Fix small polish yourself. For substantive problems, start a fresh round-2 `delegate_task` (`-r2`) with the original brief, your findings and the child's answers. Never use `t3_thread_send` for this.
7. **Commit, merge and record.** Follow Steps 5 and 6 of review.md.
8. **Report** to the user: task closed, model used, commit hash, verification summary, notable decisions, and what is ready next.

## A parent task

When `slip show <id>` shows open subtasks:

1. **Read and claim the parent.** Read its description for phase rules and exit criteria. Run `slip start <parent id>` and prepend the `Building:` line.
2. **Collect decisions first.** Read all open children. If a child needs a decision from the user or a new dependency, ask all those questions in one `ask_question` before the first child. Write the answers into each child with `slip edit`.
3. **List ready children.** Run `slip list <parent id> --ready`. Order by lowest `[pN]`, then tree order. List again after every `slip done`, because a closed child can unblock others.
4. **Run the loop on each ready child.** Run Steps 1 to 7 on each one. Run two children at once only if their allowed paths are disjoint. Otherwise run them one at a time, so each worktree starts from a `main` that has the previous child.
5. **Stop after each priority level.** When the last `[pN]` child closes, report that level to the user and pause, unless the user asked you to run straight through.
6. **Stuck child.** If a child fails a second review round or meets an outside blocker, leave it open. Remove its `Building:` line. Record what happened and what it needs in its description, or use `slip hold` if it waits for an outside event. Continue with siblings that do not depend on it.
7. **Close the parent.** When all children are closed and the exit criteria are met, remove `Building:` and run `slip done <parent id> -r "<summary of children, commits and key decisions>"`.

## The user in a child thread

The user can answer or steer a child thread directly. Before every commit, check `git status` for unexpected files. Check `task_status` for a `latestTerminalRunId` newer than the run you reviewed, and call `t3_thread_read` on the child if anything changed.
