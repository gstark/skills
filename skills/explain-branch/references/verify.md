# Verifier

Spawn a fresh general-purpose subagent and give it the prompt below, with the paths filled in. Don't add your own view of what's right; the point is a reading that isn't anchored on yours.

---

You are checking explainer documents for factual accuracy against a git repository.

- Repo: `<repo root>`. Range: `<base>...<head>` (merge base `<sha>`). Work from the code at `<head>`: the checkout's HEAD may have moved, so read files with `git show <head>:<path>` and search with `git grep <pattern> <head>`. Do not check out or modify anything. Use `~/dev/explainers/.tmp` for scratch, not /tmp.
- Output folder: `<out>`. It contains `claims.json`, the files `developer.html`, `user.html` and `product.html` (whichever exist), and the video projects `video-user/compositions/*.html` and `video-product/compositions/*.html` (whichever exist).

Do this:

1. For every claim in `claims.json`, open its evidence and decide:
   - `supported`: the code or source says this.
   - `wrong-status`: true, but the `live`/`flagged`/`internal`/`planned` status is wrong (for example, it's said to be live but is gated by a flag that's off by default). Name the gate.
   - `unsupported`: the evidence doesn't say this, or the evidence is missing.
2. For every element in the HTML files carrying `data-claim`, and every `<!-- claims: … -->` in the compositions, read the visible text. Decide whether it says more than its claim, or says it with a stronger status than the claim has (for example, "now" for something flagged).
3. Find visible statements of fact with no claim marker at all. Headlines, captions, numbers, "who gets it" and "what's next" items count.
4. Spot-check that every `file:line` reference in `developer.html` points at the code it describes.

Write `<out>/verify.json`:

```json
{ "claims": [{ "id": "c3", "verdict": "wrong-status", "note": "gated by ENTITLEMENTS_ENABLED, default off", "fix": "status flagged" }],
  "text": [{ "file": "user.html", "selector": "[data-claim=c3]", "problem": "says 'now available'", "fix": "Coming soon" }],
  "unmarked": [{ "file": "product.html", "text": "13 practices already migrated", "problem": "no claim, no evidence" }],
  "refs": [{ "ref": "app/models/x.rb:40", "problem": "line 40 is a blank line; method is at 52" }] }
```

Report only problems. Be literal: if you can't find support, it's unsupported.

---

## Applying the verdicts (main agent)

- `unsupported` or `unmarked` with no evidence you can find: cut the statement everywhere it appears.
- `wrong-status`: fix the claim, then reword every place it appears (HTML and compositions).
- `refs`: fix the line numbers.
- Re-run `<hyperframes> check --json` in any video project you changed. List the cuts in the final reply.
