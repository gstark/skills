# Re-runs: update in place

`state.json` records the last run:

```json
{
  "base": "main",
  "mergeBase": "abc1234",
  "head": "def5678",
  "generatedAt": "2026-10-28T12:00:00Z",
  "audiences": ["dev", "user", "po"],
  "videos": { "user": { "renderedAt": "…", "duration": 48 }, "product": { "renderedAt": "…", "duration": 40 } },
  "screens": "real | mock | none"
}
```

## Steps

1. Read `state.json`. If `head` equals the current HEAD and the base hasn't moved, there's nothing new. Say so, and stop unless the user asked for a rebuild.
2. Find what's new: `git log --oneline <old head>..HEAD` and `git diff --stat <old head>..HEAD`. If the old head isn't an ancestor of HEAD (the branch was rebased), compare the old `claims.json` against a fresh analysis of the full range instead.
3. Find the user's edits since the last run, and keep them:
   - Video projects: run `<hyperframes> history` in each project (see the hyperframes CLI skill). Treat every edit there as intentional. Build on it; never revert it.
   - HTML files: if the file's modified time is later than `generatedAt`, diff it against the copy saved at `.last/<file>` and carry the edits forward.
4. Update `brief.md` and `claims.json`. Mark removed claims `"retired": true` rather than deleting them, so the verifier can catch text that still states them.
5. Re-capture only the screens touched by the new commits.
6. Builders update their files rather than rewriting them: pass each one the list of new, changed and retired claims, and the user's edits to keep.
7. Verify, render, and finish as on a first run. Before writing the new `state.json`, copy each HTML file to `.last/` so the next run can see the user's edits.
