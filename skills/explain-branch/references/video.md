# Videos (user and product owner)

Each video is a HyperFrames project inside the output folder: `video-user/` or `video-product/`. Load the `hyperframes:hyperframes` skill first and follow its contract and CLI rules. When it runs as a plugin, call the CLI as its plugin-installation reference says. This file only adds what's specific to explainers.

`<hyperframes>` below means the CLI. With the plugin install it is `node <plugin dir>/skills/hyperframes/scripts/plugin-cli.mjs` (find it with `ls -d ~/.claude/plugins/cache/hyperframes/hyperframes/*/ | tail -1`); otherwise `npx hyperframes`. Give builders the resolved command, not the placeholder.

Use `~/dev/explainers/.tmp/` for scratch output (snapshots, generators), never /tmp: on some boxes it is a small tmpfs and renders fill it.

## Decisions already made (don't ask)

- **Silent.** No `<audio>`, no music, no SFX, no voiceover. The user chose silence, which overrides the HyperFrames default of music on films over 15 s. On-screen headlines carry the whole story.
- 1920×1080, 30 fps.
- The look comes from `references/house-style.md`. Start each scene from `assets/video-kit/scene-template.html`.
- Storyline: pick one yourself from the audience file's beats. Don't offer three storylines and don't stop for a pick.
- No stop at the Studio preview. Build, check, review, then hand back to the main agent, which renders after the verifier has run.

## Setup

```bash
cd <out>/video-<audience>
<hyperframes> init . --non-interactive --example blank --skill hyperframes   # once; skip if index.html exists
mkdir -p assets/shots && cp -r ../shots/* assets/shots/
```

`index.html` holds only the scene hosts (one `data-composition-src` per scene, `data-track-kind="graphics"`). Root `data-duration` is the sum of the scenes.

## Building

- Write `SPEC.md` first, briefly: a goal sentence, the shots by second, and which claim ids each shot shows. Skip the storylines file.
- One scene per beat. Ids are short and stable (`s1`…`s6`).
- Screenshots go on `.shot` cards. Push in (scale on `#sN-stage`) to the changed region. If the before and after shots are the same size, wipe between them (clip-path) on the same card.
- Where a capability is `flagged`, the headline says "coming soon" or "upcoming", never "now".
- Mark claims with `<!-- claims: c3 c7 -->` beside the element that shows them.
- An end card holds for 2.5–3 s. It carries the one-line story, plus "Mock-up drawn from source" if any screen fell back.

## Check and review

```bash
<hyperframes> check --json      # fix every error; weigh every warning
<hyperframes> snapshot --review # look at every frame it lists
<hyperframes> snapshot --range <a>-<b> --output ~/dev/explainers/.tmp/<audience>-strip   # each scene transition
```

Read the review frames yourself (Read the image files). Check that text isn't clipped, the beats are in order, headlines are readable, nothing appears empty at t = 0.2, and no private data is visible. Write a short `REVIEW.md` covering the warnings you kept and why, and the weakest shot. Judge motion from the `--range` strips across every scene change, not from single stills.

## Render (main agent, after the verifier)

```bash
cd <out>/video-<audience>
<hyperframes> check --json
<hyperframes> render . --quality delivery --output ../<audience>.mp4 --skill hyperframes
<hyperframes> snapshot . --at <end-card second> --no-end --output ~/dev/explainers/.tmp/poster-<audience>
cp ~/dev/explainers/.tmp/poster-<audience>/frame-00-at-*.png ../<audience>-poster.png
```

`<audience>` is `user` or `product`. Render one video at a time; each render starts several Chrome workers. If memory is tight, pass `--workers 2`.

## Embedding

```html
<video class="hero-video" src="user.mp4" poster="user-poster.png" autoplay muted loop playsinline controls></video>
```

The video is silent, so there's no unmute button. Set `loop` on the user page; on the product deck use no `loop`, so the end card holds.
