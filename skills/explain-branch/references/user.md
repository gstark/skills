# User file: `user.html` and `video-user/`

**Reader:** someone who uses the app, not technical. **Goal:** they know what they can now do, where to find it, and whether it's theirs yet.

## Inputs

Read `brief.md` (especially Capabilities and Screens), `claims.json` (claims for the `user` audience, and `live`/`flagged` claims), `shots/`, `references/house-style.md`, `references/video.md` and `assets/house.css`.

## Voice

Use the product's own words: menu labels, page titles, button text, exactly as on screen. No code names, table names, services or frameworks. Use "you". Present tense for `live`; "coming soon" for `flagged`. Never mention `internal` work.

## When nothing changes for users

If no capability is `live` or `flagged`, write a short page that says so plainly: "Nothing changes for you in this update." Add one sentence on what the work is for, in user terms, if the brief's "why" has one. Build no video; tell the main agent so.

If capabilities are only `flagged`, the page and the video are framed as "Coming soon", and every card says when it turns on if a source states it.

## The video (30–60 s)

Follow `references/video.md`. Use these beats; drop any that don't apply.

1. **Hook (3–5 s):** the screen as users know it today (a before shot, or the nearest existing screen), with a headline naming what's new.
2. **One beat per capability (6–12 s each, at most 4):** push into the screenshot where it lives. The new element lands in accent, then the steps to use it play as a short click path (cursor dot, highlight ring, next shot).
3. **Who gets it (3–4 s):** plans or roles, only if the brief states them.
4. **End card (2.5–3 s):** "What's new: <one line>". Add "Coming soon" for flagged work.

## The page

One scrolling page (not a deck), `house.css` inlined:

1. **Header:** product name, "What's new", the date, and a one-line story.
2. **Hero:** the video (see "Embedding" in `references/video.md`), with the one-line story beneath it.
3. **One card per capability**, in the video's order:
   - a plain headline ("Grant access to a product from the organization page");
   - a status (`live` "Available now" / `flagged` "Coming soon");
   - a before/after pair (`.ba`) when a before shot exists, otherwise one after shot; mock-ups carry `.mock-note`;
     use the tight crop when the subject is small (a form, a field, a padlock); full-page shots shrink it unreadably;
     screens hosted by a third party (Stripe Checkout, an identity provider) can't be captured locally: draw a minimal stand-in in the brand's neutral style and label it with `.mock-note`, or leave the step as text;
   - "How to use it": 2–5 numbered steps with the exact labels;
   - "Who gets it", if known.
4. **Coming next:** only `planned` items that a user would notice, in plain words, and only if the brief has plan sources.

Animate with `data-anim` entrances as cards scroll in (copy the IntersectionObserver pattern from `deck.js`, observing the cards instead of slides). Keep it calm: no loops.

## Done when

- Every card element that states a fact has a `data-claim`.
- No technical vocabulary anywhere (scan for the code names in `brief.md`).
- The page reads at 1440 and 390 px. The video plays from `file://` once rendered.
