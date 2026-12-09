# Report Design Contract

Use this file with `examples/page-header-consolidation-report.html` to preserve the report family style. The example is the source of truth for layout, interaction, and visual tone.

## Identity

- Editorial engineering presentation, not a dashboard.
- Warm paper grid background, dark ink typography, restrained green/gold/blue/red accents.
- Large serif slide headlines with compact mono metadata.
- Single-file HTML: inline CSS, inline JS, no sidecar runtime assets.

## Required Structure

- A scroll-snapping vertical deck.
- Each slide uses:
  - `.slide`
  - `.slide-kicker`
  - `.slide-body`
  - `.slide-footer`
- Include dot navigation, Prev/Next buttons, and keyboard controls.
- Include print CSS.
- Keep the final result readable when opened directly from `file://`.

## Visual Components To Reuse

Reuse the CSS/component language from the example unless the content requires a small extension:

- `.masthead-grid`, `.stamp`, `.stat-strip`, `.stat`
- `.two-col`, `.three-col`, `.panel`
- `.browser`, `.ui-page`, `.ui-header`, `.ui-controls`, `.ui-table`
- `.label.before`, `.label.after`
- `.bullets`, `.bullet`
- `.code-pair`, `.code-box`, `.code-title`, `.formatter-pill`
- `.change-table`
- `.badge`
- `.file-grid`, `.file`
- `.bar-chart`, `.bar`, `.bar-track`, `.bar-fill`
- `.callout`
- `.nav`, `.controls`

## Slide Composition

- Prefer 9-12 slides for substantial branch work.
- Keep each slide to one message.
- Use one strong headline and one primary visual/table/list per slide.
- Do not make every slide a table.
- Include at least one before/after visual sketch when the diff changes UI, API shape, architecture, or workflow.
- Include one deep-dive slide for the largest or riskiest subsystem.
- Include a final readout with UX/code/architecture or equivalent review framing.

## Code Formatting

- Format snippets before embedding when possible.
- Use the example's dark code cards and `formatter-pill`.
- If adding in-browser formatting, it must be optional. The static HTML should still display formatted code if network access is unavailable.
- Keep snippets short. Prefer shape and contrast over full file dumps.

## Consistency Checks

Before finishing:

- Compare against `examples/page-header-consolidation-report.html` for visual continuity.
- Confirm the report is one HTML file.
- Confirm there are no local linked CSS/JS/image dependencies.
- Run the repo formatter or Prettier on the HTML when available.
- Open in a browser or inspect the HTML if browser tooling is available.
