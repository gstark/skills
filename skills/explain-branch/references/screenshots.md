# Screenshots

Needed when `user` or `po` is built and the brief lists a capability with `live` or `flagged` visibility. If every capability is `internal`, skip this step and record that in `brief.md` under Screens.

## Recipe

The recipe lives at `~/dev/explainers/<project>/recipe.md`, outside the repo. If it is missing, draft it from `assets/recipe-template.md` by reading the repo's justfile, Procfile, package.json scripts, README, bin/ scripts and any project skill that launches the app. Then show the user the draft and get confirmation with one AskUserQuestion before booting anything. Save the confirmed version.

The recipe states: boot commands, the ports to use for the branch and for the base, readiness URLs, how to sign in, which seed accounts are safe, how to turn on a flag locally, and teardown.

## Where to boot

Never boot from the checkout being explained: it may be dirty, and its head can move mid-run. Boot each side from a detached worktree at the pinned SHA, under `~/dev/explainers/.worktrees/` (not /tmp, which may be a small tmpfs):

```bash
git worktree add --detach ~/dev/explainers/.worktrees/after-<slug>  <head>        # claims.json range.head
git worktree add --detach ~/dev/explainers/.worktrees/before-<slug> <merge-base>  # only if needed
```

Give each worktree its own database, named in the recipe. Before booting, check that the repo's worktree tooling doesn't auto-start the app with the main checkout's settings (some `just worktree` recipes run `just dev`, which may publish on the tailnet). Boot by the recipe's explicit commands instead.

Keep capture scripts (`capture.mjs`, data setup) in `shots/` in the output folder, not in the worktree, so a re-run can reuse them.

## Capture the branch ("after")

1. Boot the after worktree using the recipe's branch ports. Wait for the readiness URL.
2. Sign in as a seed account. Turn on any flag a `flagged` capability needs, locally only.
3. For each screen listed under the brief's capabilities, capture at 1440×900, device scale 2: the whole screen, plus a tight crop of the subject whenever it is small (a changed element, a form, a field, a lock icon). If the change is an interaction, also capture each step of it.
4. Save as `shots/after/<nn>-<slug>.png` and list each file in `brief.md` under Screens, with the URL, the account used, the claim ids it shows and a one-line caption. Note any internal wording the app itself prints on screen (code names, "ledger", table names) so builders can crop around it, and any step on a third-party page (Stripe Checkout) that can't be captured.

Use whatever browser automation is at hand: T3 `preview_*` tools, the repo's Playwright, or puppeteer-core from the HyperFrames install. Note which one in the recipe.

### Capture pitfalls

- **Stacked modals.** Policy or welcome modals can stack (EULA, then Privacy Policy). Dismiss in a loop until none is left, scrolling each to the bottom first. A first-visit product tour may overlay the landing page; skip it by default (its Skip button), and keep it only when the tour is the subject.
- **Actions that don't stick.** If an Accept, Save or similar does nothing, log the API responses (status ≥ 400) before working around it. A 403 or 500 on the branch is a finding about the branch, not a capture problem: record it in `brief.md` under "Findings from running the branch", with the file and line, add a `flagged` claim for it if the audience should hear it, and work around it in the local data only.
- **Gated users.** For every account the branch restricts (role, plan, product-only), load each screen it can reach and check the network panel and toasts. Locked screens that still fire their API calls and show error toasts are findings too.
- **Crops.** Many apps scroll inside a container, so `fullPage` and off-screen clips come back blank or short. Raise the viewport height instead, then clip in viewport coordinates. A locator screenshot of a heading gives only the heading; clip a fixed box from its bounding box, or the panel's known position (a 480 px drawer at the right edge of 1440).
- **Real-looking media.** Seed avatars and logos can be photos of real people or brands. Hide them with a CSS class before capture, and hide broken images (`naturalWidth === 0`).

## Capture the base ("before")

Only when the brief says the diff changes a screen users already have:

1. Use the before worktree from "Where to boot".
2. Boot it with the recipe's base ports (different from the branch's, so both can run), following any recipe notes for a second checkout (dependencies, database).
3. Capture the same screens and states as `shots/before/<nn>-<slug>.png`, with matching numbers. Where the branch adds an element, the before shot shows the spot where it would be (for example, the end of the drawer).
4. Stop the base app.

## Data safety

- Capture against local development with seed data only. Never staging, preview or production, even when it would be easier.
- Repo seeds can be anonymized production data that still carry real organization, tenant and pod names. Rename them to fictional ones in the explain database before capture (a `shots/setup-data.rb` or similar), and list the renames in the recipe.
- Before handing off, look at every image yourself (Read the PNG). Watch for anything that looks like a real person, practice, patient, email, phone number, address, card number, API key or token. Blur or replace it. You can re-capture after editing the DOM with fake values, or cover it with a solid box. Note each fix in the Screens section.
- Do the same for any value that will appear in a video composition.

## When the app can't run

If boot fails and one fix from the recipe doesn't solve it, stop trying and fall back. Builders then redraw the affected screens in HTML/CSS from the component source, using the same labels, order and layout. Every redrawn screen carries a small "Mock-up drawn from source" note on the page; in the video, mention it once in the end card. Record which screens fell back, and why, in `brief.md`.

## Teardown

Stop everything you started (app servers, workers, browsers), drop the explain databases, and `git worktree remove --force` each worktree under `~/dev/explainers/.worktrees/`. Check that the recipe ports are free and that nothing is still published on the tailnet (`tailscale serve status`) afterwards.
