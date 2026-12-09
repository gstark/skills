---
name: flux-epic-to-issues
description: Break a PRD or feature spec into actionable implementation issues and create them in Flux with priorities and dependency edges. Use when the user wants a requirements doc turned into a Flux backlog instead of using git-bug or afk workflows.
---

# PRD To Flux Issues

Turn a PRD, feature spec, or planning document into a concrete Flux backlog.

This skill replaces any `git-bug` or `afk` workflow. Use `flux` for issue creation and dependency management.

## Use This When

- The user has a PRD, roadmap slice, or feature outline that needs issue breakdown.
- The user wants issues created in Flux, not just drafted in chat.
- The user needs dependency ordering for orchestrator execution.

## Do Not Use

- `git-bug`
- `afk`
- speculative “future foundation” issues with no immediate consumer

## Prompting the user

Use your built in prompting tools/capability to prompt the user for one question at a time when you have questions.

Use the TUI-backed multiple-choice question tool whenever the question can
reasonably be answered with 2-6 options, even if one option is "Other" or
"Not sure yet". Only use freeform chat when the user truly needs open-ended
nuance or a longer explanation.

Do not batch several unresolved decomposition decisions into one freeform
question if they could be asked as separate one-at-a-time multiple-choice
questions.

## Workflow

1. Read the PRD and identify the smallest vertical slices that can be completed in a single session.
2. Remove speculative setup work. Keep only issues required to deliver the described outcome now.
3. Write issue titles that are specific, implementation-oriented, and testable.
4. Assign priorities deliberately:
   - `critical`: only drop-everything work
   - `high`: required for the core slice
   - `medium`: important but not blocking the first usable outcome
   - `low`: clearly optional follow-up
5. Add dependencies only when one issue must complete before another can start.
6. Determine if there is an associated Epic in Flux. If you are unsure, ask the user for the ID of the Epic.
7. Create the issues in Flux. If there is an epic, ensure that you specify the epic when creating the issue.
8. Add dependency edges in Flux.
9. Report the created issue IDs and the dependency graph back to the user.
10. After saving the final issue plan, end by offering exactly these next
    steps:
    - Submit Issues and Stop
    - Stop With Issue Draft available

## Issue Shape

Each issue should include:

- `title`: one concrete outcome
- `description`: enough implementation detail to execute without rereading the full PRD
- `priority`: `critical`, `high`, `medium`, or `low`

Prefer descriptions that include:

- the user-visible or system-visible outcome
- the main implementation constraints
- the completion boundary

Avoid combining multiple independent outcomes into one issue.

## Dependency Rules

Use dependency edges sparingly.

- If B cannot start until A is done: `A` is the blocker, `B` is blocked.
- Command form:

```bash
flux deps add --blockerId FLUX-1 --blockedId FLUX-2
```

Do not create “nice to have” dependencies just to express preferred order.

## Commands

Create one issue:

```bash
flux issues create \
  --title "Add auth middleware" \
  --description "Protect private routes and return an unauthorized response for anonymous requests." \
  --priority high
```

Create many issues at once:

```bash
flux issues bulk-create --issues '[
  {
    "title": "Add auth middleware",
    "description": "Protect private routes and return an unauthorized response for anonymous requests.",
    "priority": "high"
  },
  {
    "title": "Build login page",
    "description": "Render the email/password form, validation states, and submit flow against the auth endpoint.",
    "priority": "high"
  }
]'
```

Add dependencies:

```bash
flux deps add --blockerId FLUX-1 --blockedId FLUX-2
flux deps add --blockerId FLUX-1 --blockedId FLUX-3
```

Inspect dependencies:

```bash
flux deps list FLUX-2
```

## Execution Notes

- Run `flux` from the target repo so its `.flux` project binding is used.
- If the repo is not bound yet, establish `.flux` first or set `FLUX_PROJECT_ID`.
- Prefer `bulk-create` when creating a full backlog from a PRD.
- If the user asked for planning only, draft the issue list first and wait before creating anything.
- If the user asked to execute, create the issues immediately rather than stopping at a proposal.

## Output Format

When finished, provide:

- the created issues with their Flux IDs
- the dependency edges that were added
- any assumptions that affected decomposition

## Quality Bar

- Build vertical slices, not layers.
- No placeholder infra issues unless the PRD requires them now.
- No silent fallback stories like “investigate options” unless the uncertainty is the actual work item.
- Every issue should make orchestrator progress obvious.
