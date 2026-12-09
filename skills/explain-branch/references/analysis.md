# Analysis

The main agent does this once. Everything downstream (builders, verifier, renders) works only from `brief.md`, `claims.json` and the code, so put everything they need into those two files.

## 1. Context

Pin the head first and use the pinned SHA for everything after, never `HEAD`. Branches move during a run (new commits, rebases), and later steps must agree with the analysis. Read files with `git show <head>:<path>`, not from the working tree.

```bash
git rev-parse --show-toplevel
git status --short --branch
HEAD_SHA=$(git rev-parse --short HEAD)          # pin; write it into claims.json range.head now
MB=$(git merge-base <base> $HEAD_SHA)
git log --format='%h %s%n%b' $MB..$HEAD_SHA     # two dots: three dots would also list base's commits
git diff --stat $MB $HEAD_SHA
git diff --name-status $MB $HEAD_SHA
git diff --shortstat $MB $HEAD_SHA
```

Every number in `brief.md` (commits, files, lines added and removed, test lines, generated lines) must come from a command run in this session; paste its output into a scratch note before writing the number. Never estimate or recall them.

Before the final reply, check `git rev-parse --short HEAD` again. If it differs from the pin, say in `brief.md` and in every file which commits are not covered.

Group changed files by subsystem, and set apart generated files, lockfiles and churn (formatting, renames) from behaviour changes. Then read the meaningful files: entry points first (routes, controllers, jobs, webhooks, UI routes), then the models and services they call, then tests. Tests tell you what contract the branch promises.

## 2. Intent: the "why"

Look in this order and stop collecting once the purpose is clear:

1. Commit message bodies.
2. The PR: `gh pr view --json title,body,url,state 2>/dev/null` from the branch.
3. Plan, spec or ADR docs added or changed on the branch (`docs/`, `doc/`, `plans/`, `*.md` in the diff).
4. ClickUp task ids (`868…`, `CU-…`) in the branch name, commits or PR body. If ClickUp tools are available, read the task and its subtasks.

If none of these states a purpose, ask the user for one sentence of "why" (AskUserQuestion, with your best inferred guess as the first option). Never present an inferred purpose as stated.

## 3. What's left

Gather remaining work only from:

- unchecked items (`- [ ]`) in the PR body or the branch's plan docs;
- phases or milestones marked not done in plan docs. Checkboxes often lag: read the "Done <date>" / "Left:" sub-bullets under each item and trust those over the box;
- open ClickUp subtasks of the linked task;
- `TODO` or `FIXME` comments added on this branch.

If there are no plan sources, there is no "what's next" section in any file. Do not guess.

## 4. Visibility

For each capability, decide how a user would meet it:

- **live**: reachable by a user on deploy with no flag or setting change;
- **flagged**: behind a feature flag, setting, env var or role gate that is off by default; name the gate;
- **internal**: no user ever sees it (refactor, infra, data model, admin-only tooling, which is internal for end users but may be live for staff);
- **planned**: not on the branch.

Decide visibility for the effect, not just the screen. A form can be live while what it does is gated (an admin can record a grant today, but access still comes from the old rule until a cutover flag is on). Split such a capability into two claims: the live action and the flagged effect, with the gate named. Trace each capability to the check that finally answers "does this user get it?" and look for tests asserting the before-cutover behaviour. Screenshots taken with the gate turned on locally show the flagged state, so their captions take the flagged wording.

Also record whether the diff changes a screen users already have (this triggers "before" screenshots) or only adds new screens.

## 5. `brief.md`

Write it for a reader who has seen nothing else. Use these sections:

- **One-line story**: what exists now that didn't before, in the user's terms.
- **Why**: quoted from the source (with the source named), or the user's sentence.
- **Architecture**: the parts the branch adds or changes, the existing parts they connect to, and the integrations (external services, queues, webhooks). Give it as an edge list (`A -> B: what flows`) the builders can draw from.
- **One real flow**: a single request or event traced step by step through the new code, with `file:line` at each step.
- **Capabilities**: one entry each, with visibility, who gets it (plan, role, tenant), where it shows in the UI, and the claim ids.
- **Decisions and gotchas**: non-obvious choices, the compatibility boundaries they create, and the risky spots.
- **Tests**: what each new or changed test file pins.
- **What's next**: from section 3, or "none recorded".
- **Screens**: filled in by the screenshot step (references/screenshots.md).
- **Findings from running the branch**: also filled in by the screenshot step; bugs found by using the app, each with file:line and a claim id. Write "none" if there were none.

## 6. `claims.json`

```json
{
  "range": { "base": "main", "mergeBase": "abc1234", "head": "def5678" },
  "claims": [
    {
      "id": "c1",
      "text": "Stripe webhooks are stored once per event id before any processing.",
      "status": "live",
      "gate": null,
      "evidence": ["app/controllers/webhooks/stripe_controller.rb:24", "test/controllers/webhooks/stripe_controller_test.rb:40"],
      "audiences": ["dev", "po"]
    }
  ]
}
```

- `status` is one of `live`, `flagged`, `internal`, `planned`, `example`.
- `gate` names the flag or setting when the status is `flagged`.
- `evidence` points at code or tests for built work, and at the plan source (`docs/plan.md:88`, `PR body`, `ClickUp 868abc`) for `planned`.
- Write one claim per fact. Builders may reword a claim for their audience but may not add facts without adding a claim (with evidence) to the file.
