---
name: git-diff-presentation-report
description: Generate a polished single-file HTML slide report that explains a git commit, current branch versus another ref, or two arbitrary refs. Use when the user asks for a presentation, visual report, slide deck, or transportable HTML summary of code differences, branch work, commits, PR-style changes, or "what changed compared to main".
---

# Git Diff Presentation Report

Create a presentation-quality, single-file HTML report explaining git changes. The report should feel like a thoughtful slide deck: concise, visual, grounded in the actual diff, and useful for reviewing work with a human.

Skill files live in:

`~/.config/agent-manager/skills/git-diff-presentation-report/`

Load any future supporting files from that directory. The generated report itself must remain one portable `.html` file.

Before generating a report, load these associated files from the skill directory:

- `references/report-design-contract.md` - the stable design rules and required slide/report components.
- `examples/page-header-consolidation-report.html` - the golden example for format, capability, interaction, and visual style. Use it as the design source of truth and adapt its structure to the current diff.

## Supported Comparison Modes

Infer the mode from the user request. Ask only if the target cannot be reasonably inferred.

- **Single commit**: use `<commit>^!` for normal commits. For merge commits, use `<commit>^1..<commit>` unless the user specifies another parent.
- **Current branch head against another branch/ref**: default to `<base>...HEAD` because it summarizes branch work since the merge base. If the user says "tip to tip", use `<base>..HEAD`.
- **Two arbitrary branches/refs**: default to `<left>...<right>` for review-style branch comparison. Use `<left>..<right>` when the user asks for commits reachable from right but not left, or explicitly says two-dot.
- **Working tree changes**: include uncommitted changes only if the user asks. Otherwise note when the worktree is dirty and say the report covers committed diff only.

Common defaults:

- If the user says "main", use `main`.
- If the user says "this branch", use `HEAD` and compare with `main` unless a different base is stated.
- If the user asks for a temporary report, write under `/tmp`.
- If the user asks to store it in the repo, prefer `doc/<short-topic>-report.html` if `doc/` exists, otherwise `docs/`, otherwise the repo root.

## Workflow

1. Identify the repo root with `git rev-parse --show-toplevel`.
2. Capture branch/worktree context:
   - `git status --short --branch`
   - `git branch --show-current`
   - `git rev-parse --short HEAD`
3. Resolve the comparison range and record it explicitly in the report.
4. Gather evidence:
   - `git log --oneline <range>` or commit metadata for a single commit.
   - `git diff --stat <range>`
   - `git diff --numstat <range>`
   - `git diff --name-status <range>`
   - Targeted `git diff --unified=<n> <range> -- <files>` for important files.
5. Inspect the changed code enough to explain intent, not just file names. Use `rg`, `sed`, and focused file reads.
6. Identify:
   - High-level story.
   - User-visible differences.
   - API/architecture differences.
   - Major files and subsystems.
   - Tests added or changed.
   - Risks, review focus, and remaining compatibility boundaries.
7. Load `references/report-design-contract.md` and inspect `examples/page-header-consolidation-report.html` for the canonical design language.
8. Generate a single HTML file with inline CSS and inline JavaScript. Do not create sidecar CSS, JS, image, or font files.
9. Verify the HTML:
   - Run a formatter on the HTML file when available.
   - Open or inspect it if browser tooling is available.
   - Check for console errors when practical.
   - Confirm it is still a single file.

## Report Design Requirements

The output should be a "slide" report, not a long prose document.

Required sections, adapted to the diff:

1. Title slide with repo/branch/range/date.
2. Executive summary: what changed and why it matters.
3. Diff footprint: files, insertions, deletions, commits, major directories.
4. Before/after slide for the central pattern or behavior.
5. System or page inventory: what changed where.
6. Deep dive on the largest or riskiest subsystem.
7. Code/API delta with formatted code snippets.
8. Tests and validation.
9. Boundaries, risks, and review focus.
10. Appendix with changed files or notable commits when useful.

Use the bundled golden example as the default visual system. Preserve its editorial engineering presentation style unless the user explicitly asks for a different design. Avoid generic dashboards. Prefer:

- Large slide headings.
- High-contrast readable type.
- Tables only when they clarify.
- Small visual sketches for before/after structure.
- Inline navigation controls and keyboard navigation.
- Print-friendly CSS when reasonable.

For visual consistency, reuse the example's component vocabulary where applicable: masthead, stamp, stat strip, panels, before/after browser sketches, dark code cards, change tables, badges, file grid, bar chart, callouts, dot navigation, and Prev/Next controls.

## Single-File HTML Rules

- Inline all CSS in `<style>`.
- Inline all report JavaScript in `<script>`.
- Do not create external local assets.
- If an image is essential, embed it as a base64 data URI.
- Prefer static generated content over runtime dependencies.
- If using a runtime helper from a CDN, include an embedded fallback and make the report useful offline. Call out that it is optional.
- The report must remain readable by opening the `.html` file directly in a browser.

## Code Formatting Rules

Code snippets in the report must be nicely formatted.

Preferred approach:

1. Format snippets before embedding using the local formatter when available:
   - JavaScript/TypeScript/HTML/CSS: `npx prettier` or project Prettier.
   - Ruby: project formatter if available.
   - Other languages: use the repo's formatter when clear.
2. Embed the formatted result statically in the HTML.
3. Add lightweight inline syntax highlighting with CSS classes or a tiny inline highlighter if useful.

Optional approach:

- The HTML may include an in-browser formatter for demonstration, but it must not be required for readability.
- If using Prettier Standalone from a CDN, dynamically import it and provide an inline fallback formatter.
- Keep the user-facing output a single HTML file.

## Analysis Guidance

Do not merely restate `git diff --stat`. Explain the work:

- Turn file-level changes into a coherent narrative.
- Mention concrete files and functions only when they help the review.
- Distinguish mechanical churn from meaningful behavior changes.
- Identify compatibility decisions and migration boundaries.
- Call out likely review risks, especially responsive layout, data behavior, permissions, routing, tests, and generated files.
- If the diff includes generated files, say why they changed.
- If the diff includes tests, explain what contract they pin.

## Output Location

When the user does not specify an output location:

- For a persistent repo artifact: `doc/<topic>-report.html`.
- For a temporary artifact: `/tmp/<repo>-<topic>-report.html`.

If the user says "store in one of the branches", do not switch branches casually. Ask which branch should receive the file, or use a new worktree only if necessary and safe.

## Final Response

Keep the final response short:

- Link the generated HTML file with an absolute path.
- State the comparison range used.
- Mention verification performed.
- Mention if tests/build were not run because this was a documentation artifact.
