---
name: git-bug
description: Manage issues with git-bug (list, create, update, close, comment, label). Use when creating issues, tracking bugs, managing project tasks, or when other skills reference GitBug/git-bug. Prefer git-bug over GitHub issues when git-bug is configured for the repo.
---

git-bug is a bug tracker embedded in git. Issues are stored as git objects, not in a remote service.

## Detecting git-bug

git-bug is configured for a repo when the `.git/git-bug/` directory exists. Check for it before defaulting to GitHub issues:

```bash
test -d .git/git-bug && echo "git-bug active"
```

You can also verify the CLI is installed:

```bash
git bug version
```

If `.git/git-bug/` exists and the CLI is available, use git-bug. Otherwise fall back to GitHub issues.

## Repo Metadata Convention

When creating or editing git-bug issues in this repo, include machine-readable metadata fields near the top of the first comment body:

```md
Parent: 349e3b3
Blocked by: 8abdd22, 14f33dd
Execution: AFK
User stories: 3, 7
```

Rules:

- `Parent:` is the direct parent issue ID, or `None` for a root issue.
- `Blocked by:` is a comma-separated list of issue IDs, or `None`.
- `Execution:` is `AFK` or `HITL`.
- `User stories:` is a comma-separated list of story numbers from the parent PRD, or `None`.
- Keep these fields stable and near the top of the body so tooling can parse them reliably.
- Treat these structured fields as the source of truth for automation. Human-readable sections may mirror them, but should not replace them.

If local automation still depends on older conventions, either emit both formats during a migration period or update the parser first.

## Command Reference

All commands use the `git bug` prefix (space, not hyphen — git resolves to the `git-bug` binary).

### List bugs

```bash
git bug bug                              # all open bugs
git bug bug --status closed              # closed bugs
git bug bug --label "feature"            # filter by label
git bug bug -f json                      # JSON output (useful for parsing)
git bug bug "search text"                # full-text search
git bug bug status:open sort:edit-desc   # query language
```

### Show a bug

```bash
git bug bug show <BUG_ID>                # full details
git bug bug show -f json <BUG_ID>        # JSON output
git bug bug show --field title <BUG_ID>  # single field
```

Short IDs work (e.g. `2f15` instead of the full hash).

### Create a bug

Simple (short body):

```bash
git bug bug new -t "Title" -m "Description body" --non-interactive
```

Long body (write to temp file, pipe with `-F`):

```bash
# Write body to temp file — first line becomes the title
cat > /tmp/bug.md <<'EOF'
My Bug Title

Parent: 349e3b3
Blocked by: None
Execution: AFK
User stories: 3, 7

Body content goes here.
Multiple lines, markdown, etc.
EOF

git bug bug new -F /tmp/bug.md --non-interactive
```

**`-F` is the ONLY way to create bugs with long/multiline bodies.** When using `-F`, the first line of the file becomes the title and the rest becomes the body.

### Common Mistakes

**NEVER combine `-F` with `-t` or `-m`.** `-F` silently overrides both — the title and message you pass via `-t`/`-m` are discarded without warning. This has caused bugs repeatedly.

```bash
# WRONG — -t is silently ignored, first line of stdin becomes the title
cat body.md | git bug bug new -t "My Title" -F - --non-interactive

# CORRECT — put the title as the first line of the file
printf "My Title\n\n" | cat - body.md | git bug bug new -F - --non-interactive

# CORRECT — write a temp file with title as first line
echo "My Title" > /tmp/bug.md && echo >> /tmp/bug.md && cat body.md >> /tmp/bug.md
git bug bug new -F /tmp/bug.md --non-interactive
```

Always pass `--non-interactive` when the command supports it to avoid hanging on stdin prompts.

### Close / Reopen

```bash
git bug bug status close <BUG_ID>
git bug bug status open <BUG_ID>
```

### Edit title

```bash
git bug bug title edit <BUG_ID> -t "New title" --non-interactive
```

### Delete a bug

```bash
git bug bug rm <BUG_ID>
```

Only removes the local copy. Does not affect bridged remotes.

### Comments

```bash
git bug bug comment <BUG_ID>                             # list comments
git bug bug comment new <BUG_ID> -m "Comment text"      # add comment
git bug bug comment edit <COMMENT_ID> -m "Edited text"  # edit comment
```

For long comments, write to a temp file and use `-F`:

```bash
git bug bug comment new <BUG_ID> -F /tmp/comment.md
git bug bug comment edit <COMMENT_ID> -F /tmp/comment.md
```

When editing an issue's first comment, preserve and update the structured metadata fields if they exist.

### Labels

```bash
git bug label                                       # list all labels in use
git bug bug label <BUG_ID>                          # show labels on a bug
git bug bug label new <BUG_ID> "feature" "v2"       # add labels
git bug bug label rm <BUG_ID> "feature"             # remove a label
```

Labels are useful for categorization and search, but do not use them as the sole source of dependency truth when structured metadata fields are available.

### Implicit selection

To avoid repeating the BUG_ID on every command:

```bash
git bug bug select <BUG_ID>    # set implicit bug
git bug bug show               # operates on selected bug
git bug bug comment            # operates on selected bug
git bug bug deselect           # clear selection
```

**Always deselect when done** to avoid accidentally modifying the wrong bug in later commands.

## Agent Guidelines

1. **Prefer git-bug over GitHub issues** when `git bug version` succeeds in the repo.
2. **Always use `--non-interactive`** on commands that support it (`new`, `title edit`, `comment new`, `comment edit`).
3. **Use `-f json`** when you need to parse output programmatically.
4. **Short IDs are sufficient** — use the first 4-8 characters of the bug ID.
5. **NEVER combine `-F` with `-t`/`-m`** — `-F` silently overrides them. When using `-F`, the title MUST be the first line of the file/stdin. This is the #1 source of bugs with this tool.
6. **Preserve structured metadata fields** (`Parent:`, `Blocked by:`, `Execution:`, `User stories:`) when creating or editing issues used by automation.
7. **Avoid parallel git-bug mutations** — the repo lock is easy to trip. Prefer sequential writes when creating or editing multiple issues.
8. **Deselect after using `select`** — stale selections cause hard-to-debug issues.
9. **Don't push git-bug refs** unless the user explicitly asks — `git bug push` syncs to the remote.
