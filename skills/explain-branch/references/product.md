# Product owner file: `product.html` and `video-product/`

**Reader:** a busy executive or product owner. **Goal:** in under two minutes they can say what now exists, why it matters to the business, how far along it is, and what's next. High level only. No code, and no detailed risk or rollout analysis.

## Inputs

Read `brief.md` (the story, why, capabilities, what's next), `claims.json`, `shots/`, `references/house-style.md`, `references/video.md` and `assets/house.css` plus `assets/deck.js`.

## Voice

Plain business language. Name systems only when an executive would know them (Stripe, for example, yes; a job class, no). Outcomes over mechanisms: "access now updates the moment a practice pays", not "a webhook enqueues a job".

## The video (30–45 s)

Follow `references/video.md`. Beats:

1. **Before (4–6 s):** how it worked, or what was missing, in one picture.
2. **What exists now (12–20 s):** 2–3 capabilities. Each is a screenshot or a simple diagram, with a headline that states the outcome.
3. **How far along (5–8 s):** a milestone line (stations, done in green, next in outline), only from plan sources. If there are no plan sources, use one line instead: "Built and tested on the branch" or "Behind a flag, off by default".
4. **End card (2.5–3 s):** the one-line story.

## The deck (3–5 slides after the video)

`house.css` and `deck.js` inlined, in deck format (like the developer file, much shorter):

1. **Video slide:** the title, the video (with no `loop`, so the end card holds), and the one-line story.
2. **What exists now:** 2–4 outcome statements, each with a small screenshot or icon and a status (`Available now` / `Coming soon`).
3. **Why it matters:** the brief's "why", in business terms, quoted or attributed to its source. If the source names internal systems or code (service names, apps, tables), paraphrase it and attribute it ("from the plan") rather than quoting.
4. **Where we are:** the milestone line, as a static SVG that draws in on enter.
5. **What's next:** 2–4 items, only from plan sources. Omit the slide if there are none.

## Done when

- The whole deck reads in under two minutes. Each slide has one headline and at most 4 supporting lines.
- Every statement has a `data-claim`. Nothing is `live` that the claims mark `flagged`.
