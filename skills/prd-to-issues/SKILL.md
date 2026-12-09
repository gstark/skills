---
name: prd-to-issues
description: Break a PRD into independently-grabbable issues using tracer-bullet vertical slices. Use when user wants to convert a PRD to issues, create implementation tickets, or break down a PRD into work
---

# PRD to Issues!

Break a PRD into independently-grabbable git-bug issues using vertical slices (tracer bullets).

Use the `git-bug` skill for command details and formatting constraints before creating or editing bugs.

## Prompting the user

Use your built in prompting tools/capability to prompt the user for one question at a time when you have questions.

## Process

### 1. Locate the PRD

Ask the user for the PRD git-bug issue ID.

If the PRD is not already in your context window, fetch it with:

```bash
git bug bug show <prd-id> -f json
```

Read the title and the first comment body from that JSON output.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code and to produce realistic vertical slices.

### 3. Draft vertical slices

Break the PRD into **tracer bullet** issues. Each issue must be a thin vertical slice that cuts through all relevant integration layers end-to-end, not a horizontal slice of one layer.

Slices may be `HITL` or `AFK`.

- `HITL`: requires human interaction, such as an architectural decision, design review, or approval step.
- `AFK`: can be implemented and merged without human interaction.

Prefer `AFK` over `HITL` where possible.

<vertical-slice-rules>
- Each slice delivers a narrow but complete path through every relevant layer.
- A completed slice is demoable or verifiable on its own.
- Prefer many thin slices over a few thick ones.
- Keep dependencies minimal and explicit.
</vertical-slice-rules>

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each slice, show:

- **Title**: short descriptive name
- **Type**: `HITL` / `AFK`
- **Blocked by**: which other slices (if any) must complete first
- **User stories covered**: which user stories from the PRD this addresses

Ask the user:

- Does the granularity feel right? (`too coarse` / `too fine`)
- Are the dependency relationships correct?
- Should any slices be merged or split further?
- Are the correct slices marked as `HITL` and `AFK`?

Iterate until the user approves the breakdown.

### 5. Create the git-bug issues

Create issues in dependency order, blockers first.

Important constraints for this repo:

- `~/bin/afk` parses only the first comment body of each git-bug issue.
- `~/bin/afk` only recognizes raw git-bug IDs matching `7+` hex characters in `Parent:` and `Blocked by:`.
- Do not use GitHub-style references such as `#123` in metadata.
- Do not rely on human-readable prose sections alone for dependency tracking.
- Create git-bug issues sequentially, not in parallel.

For each approved slice:

1. Build the full issue content in a temp file.
2. Put the issue title on the first line of the file.
3. Put the machine-readable metadata block immediately after the blank line below the title.
4. Create the issue with:

```bash
git bug bug new -F <file> --non-interactive
```

5. Read the created issue back with `git bug bug show <new-id> -f json`.
6. Verify that the first comment body still starts with the metadata block before creating dependent issues.

### Required metadata block

The issue body must begin with these exact fields near the top of the first comment body. Example:

```md
Parent: <7+ char git-bug id>
Blocked by: None
Execution: AFK
User stories: 3, 7
```

Rules:

- `Parent:` is the direct parent git-bug ID.
- `Blocked by:` is a comma-separated list of direct blocker git-bug IDs, or `None`.
- `Execution:` is exactly `AFK` or `HITL`.
- `User stories:` is a comma-separated list of user story numbers from the PRD, or `None`.
- Use raw git-bug IDs only.
- Use at least 7 hex characters for every referenced git-bug ID.
- Keep these fields stable and near the top so automation can parse them reliably.

### Required creation method

For multiline git-bug issues, always use `-F`.

Rules:

- Do not use `-t` or `-m` when using `-F`.
- When using `-F`, the first line of the file becomes the issue title.
- The rest of the file becomes the first comment body.

### Issue template

```md
<slice title>

Parent: <7+ char parent git-bug id>
Blocked by: None
Execution: AFK
User stories: 3, 7

## Parent PRD

[<parent git-bug id>] <parent title>

## What to build

A concise description of this vertical slice. Describe the end-to-end behavior, not layer-by-layer implementation. Reference the relevant sections or user stories from the parent PRD rather than duplicating the entire PRD.

## Acceptance criteria

- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

## Dependency Notes

None - can start immediately.

## User stories addressed

- User story 3
- User story 7
```

If the issue has blockers, replace `Blocked by: None` with a comma-separated list of raw git-bug IDs and update `## Dependency Notes` to name the same blockers.

### Verification checklist

After creating each issue, verify all of the following before moving on:

- The issue exists and has the expected title.
- The first comment body begins with `Parent:`, `Blocked by:`, `Execution:`, and `User stories:`.
- `Parent:` contains the correct direct parent git-bug ID.
- `Blocked by:` contains only real blocker git-bug IDs or `None`.
- Every referenced git-bug ID is at least 7 hex characters.
- The issue is correctly classified as `AFK` or `HITL`.

Do not close or modify the parent PRD issue.
