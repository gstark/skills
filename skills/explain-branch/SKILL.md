---
name: explain-branch
description: Explains the work on a git branch to three audiences, each as its own HTML file, in a shared house style. The developer file is an animated deck with an architecture map, a reading order and a data flow. The user file is a "What's new" page led by a silent HyperFrames video, with real before/after screenshots. The product owner file is a short executive deck led by a silent HyperFrames video. Every claim is checked against the code. Use when the user runs /explain-branch or asks to explain, present, brief or show off a branch, PR or set of commits to developers, users, a product owner or executives.
---

# Explain Branch

Skill directory: `~/.claude/skills/explain-branch/`. The `references/`, `assets/` and `scripts/` paths below are relative to it; give subagents absolute paths.

One run reads a branch once and writes up to three explainers, one per audience, in `~/dev/explainers/<project>/<branch-slug>/`. Nothing is written to the repo. Never commit, switch branches or edit tracked files in the repo being explained.

## Invocation

`/explain-branch [dev] [user] [po] [--base <ref>] [<commit> | <left>..<right>]`

- No audience names: build all three. One or more names: build only those.
- The base defaults to `main`. Resolve refs the way `~/.claude/skills/git-diff-presentation-report/SKILL.md` describes under "Supported Comparison Modes": three-dot from the merge base by default, a single commit as `<sha>^!`, two refs as `<left>...<right>`. Committed work only; if the worktree is dirty, say so in every file.

## Output folder

```
~/dev/explainers/<project>/
  recipe.md                 how to boot this repo's app (references/screenshots.md)
  <branch-slug>/            branch name with "/" replaced by "-"
    developer.html  user.html  product.html
    user.mp4  product.mp4  user-poster.png  product-poster.png
    shots/before/*.png  shots/after/*.png
    video-user/  video-product/      HyperFrames projects, kept for editing in Studio
    brief.md  claims.json  state.json
```

`<project>` is the basename of the main checkout, even from a worktree: `basename "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"`.

The HTML files inline their CSS and JS and refer to the videos and screenshots by relative path. To share them, send the whole folder or a zip of it.

## Workflow

Copy this checklist into your task list and work through it in order.

1. **Re-run check.** If `state.json` exists, follow `references/rerun.md` and update in place instead of starting fresh.
2. **Analyse** (main agent, once): first pin the head SHA (`git rev-parse --short HEAD`) and use it, not `HEAD`, for every later step. Then follow `references/analysis.md`. It produces `brief.md` (the story, the architecture, the intent, what's left) and `claims.json` (every statement the files may make, with evidence and status). If nothing states why the work was done, ask the user for one sentence of "why" before going on.
3. **Screenshots** (main agent, only when `user` or `po` is built): follow `references/screenshots.md`. It covers the recipe, booting the branch, booting the base when the diff changes screens users already have, local seed data only, and a privacy pass over every image.
4. **Build** (parallel): spawn one fresh general-purpose subagent per audience, in a single message. Give each one the output folder path, its audience reference file and `references/house-style.md`, and tell it to read `brief.md` and `claims.json` first. Builders must not render videos.
   - Developer: `references/developer.md`
   - User: `references/user.md`
   - Product owner: `references/product.md`
5. **Verify**: run `node ~/.claude/skills/explain-branch/scripts/check-claims.mjs <out>` and fix what it reports. Then spawn one fresh subagent with the prompt in `references/verify.md`. Don't give it your conclusions. Apply its verdicts as that file describes, then run the script again.
6. **Render**: render `video-user` and then `video-product`, one at a time, following "Render" in `references/video.md`. Renders run without asking for approval. Then put the MP4s and posters in place.
7. **Finish**: open each HTML file in a browser and check it: console errors, broken media, and layout at 1440 and 390 px wide. Copy the HTML files to `.last/` and write `state.json` (see `references/rerun.md`). Then reply.

## Final reply

Keep it short. Link each file with its absolute path, and give the range covered (base, merge base, head SHA). If the branch head moved during the run, name the commits not covered. List anything the verifier cut, any screens that were mock-ups instead of real screenshots, and anything skipped and why. Then list the "Findings from running the branch" from `brief.md` (bugs the screenshot step hit, with file and line), since the explainers don't fix them and the user may not read the brief. Offer to open the video projects in HyperFrames Studio for editing.

## Rules that apply to every audience

- Every visible statement of fact traces to a claim id in `claims.json`. In HTML, mark the element with `data-claim="c12"`; in video compositions, use an HTML comment `<!-- claims: c12 c14 -->` beside the element.
- A claim's status decides its wording. `live`: "now". `flagged`: "behind the X flag" for developers, "coming soon" or "upcoming" for users and the PO. `planned`: only in "what's next".
- Use the product's words for anything users see (labels, menu names) and the code's names only in the developer file.
- No invented numbers. Illustrative values (IDs, dates, counts) are either real from seed data or plainly marked as examples.
