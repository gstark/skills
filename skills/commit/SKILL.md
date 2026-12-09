---
name: commit
description: Make a commit with a clear message and no attribution. Use when the user asks to commit, or invokes /commit.
---

# Commit

1. Run `git status` and `git diff --staged`. If nothing is staged, stage the files of the current change only. Never stage secrets such as `.env` files.
2. Read `git log --oneline -10` and match the style of the repository.
3. Write the subject line as one imperative sentence that says what the change does, under 72 characters.
4. Add a body only when the reason for the change is not clear from the subject. Wrap it at 72 characters.
5. Do not add attribution: no `Co-Authored-By`, no "Generated with" lines, no tool names.
6. Commit. If a hook fails, fix the cause and make a new commit. Do not use `--no-verify` or `--amend` unless the user asks.
