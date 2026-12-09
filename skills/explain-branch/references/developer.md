# Developer file: `developer.html`

**Reader:** a developer who knows the system but hasn't read this branch. **Goal:** after 10 minutes they know where the new code lives, how a request flows through it, why it's shaped this way, and where to start reading.

## Inputs

Read `brief.md`, `claims.json`, `references/house-style.md`, `assets/house.css` and `assets/deck.js`. Read the code the brief cites; don't work from the brief alone.

For structure and interaction patterns only (code cards, file grid, before/after sketches, keyboard nav), you may look at `~/.claude/skills/git-diff-presentation-report/references/report-design-contract.md` and its example. Their look (paper, serif) does **not** apply. Use the house style.

## Format

One HTML file: `house.css` inlined in `<style>`, `deck.js` inlined in `<script>`, slides as `<main class="deck"><section class="slide" id="…">`. Images refer to `shots/…` by relative path. No other local sidecar files. You may load GSAP 3 from a CDN for bespoke animations. Every animation must end in a readable static state, so the slide still makes sense with JS off, offline, in print, or with reduced motion on.

## Slides (adapt; 9–13 total, one message per slide)

1. **Title.** Branch, range (base…head, merge base), date, commit count, files and +/− lines. One-line story.
2. **The map** (lead slide). An SVG architecture diagram: existing parts in ink outline, new parts filled white with an accent outline, changed parts with an accent dot, external services in their brand colour. Edges are labelled with what flows. Animate it: existing parts settle first, then new parts and edges draw in (stroke-dashoffset). Show a legend.
3. **Reading order.** A numbered path through the code, entry points first, 5–8 stops. Each stop has `file:line` (linked to the GitHub blob at head when there's a remote; otherwise plain text), one sentence on what it does, and the claim ids.
4. **One real flow.** The brief's flow as a sequence or swimlane diagram. A dot travels the path step by step as the slide enters, and each step lights its `file:line`.
5. **Data model.** New and changed tables, columns, types or schemas, drawn as tables with new fields highlighted. Include migrations and backfills.
6. **Deep dive.** The largest or riskiest subsystem: a short code card (formatted, with highlighted added lines) and a plain explanation of why it's built this way.
7. **Integrations.** Each external service: direction, auth or signing, idempotency, retries, failure handling.
8. **Decisions and gotchas.** Non-obvious choices, compatibility boundaries and flags (`status flagged`, naming the gate).
9. **Tests.** What each test file pins, grouped by layer. Note gaps honestly.
10. **What's next.** Only if the brief has plan sources: technical TODOs with their sources.
11. **Appendix.** Changed files grouped by subsystem (a file grid with +/− bars), and the commits.

## Animation guidance

Animate only where motion explains something: an architecture graph assembling, a request travelling the flow, a row appending to a table, a before→after wipe. Use the house motion eases (`expo.out` enter, `power2.inOut` move). Trigger on slide enter via `window.slideEnter["<slide-id>"] = (el) => {…}` (see `deck.js`). Never loop. Plain text slides use `data-anim` stagger only.

## Done when

- Every factual element has a `data-claim`, and every `file:line` points at a line that exists at head.
- The file opens from `file://` with no console errors and reads at 1440 and 390 px widths.
- The code snippets are formatted (Prettier or the repo's formatter) before embedding.
