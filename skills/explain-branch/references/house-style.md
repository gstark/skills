# House style

One look for every explainer, in every repo. It comes from the entitlement-ledger video: a light product-UI look, with Inter and IBM Plex Mono and a single blue accent. `assets/house.css` implements the HTML side, and `assets/video-kit/` implements the video side. Use them; don't restyle.

## Tokens

| Token | Value | Use |
|---|---|---|
| ground | `#f3f4f6` | page and video background |
| surface | `#ffffff`, 1 px `#d1d5dc` border, radius 14 px, shadow `0 10px 30px rgba(16,24,40,.10)` | cards, windows, tables |
| surface-2 | `#f9fafb` | table headers, inset panels |
| ink | `#101828` | headlines, body |
| body | `#4a5565` | secondary text |
| muted | `#6a7282` | labels and captions (the lightest text allowed on ground) |
| rule | `#e5e7eb` | dividers, skeleton lines |
| band | `#101828` with white text | the title band on a box (a route, job or service name) |
| accent | `#155dfc` | the one thing that moves or matters in a shot: the travelling object, the payoff word, the newly unlocked UI. Never decoration. |
| done | `#00a63e` | ticks and completed milestones only |
| struck | `#e7000b` | strike-throughs and removed things only |
| integration | the third party's own brand colour (Stripe `#635bff`, for example) | only on objects that party owns |

## Type

- Display: Inter 700, tracking −0.02em. In video, headlines are 60 px at x = 192 and y = 110, one line. In HTML, slide headlines use `clamp(36px, 4.4vw, 60px)`.
- Body: Inter 500. 30 px in video, 18–20 px in HTML.
- Code and identifiers: IBM Plex Mono 500. Never under 26 px in video, or 14 px in HTML.
- At most one accent word per headline.

## Motion

- Enter: `expo.out`, 0.6–0.9 s. Move: `power2.inOut`, 0.8–1.2 s. Exit: `power3.in`, 0.35–0.45 s.
- Headline swap: blur swap. The old words go out in 0.18 s with an 8 px blur; the new ones come in word by word, 0.13 s each, 0.067 s apart.
- Rows append top-down with a 0.25 s clip-path wipe. List items stagger by 0.06 s.
- Camera moves: scale or x on a `#stage` wrapper, `power2.inOut`.
- A carrier object (the event, request or record being followed) crosses scene seams left to right at matched speed: it leaves with `power3.in` and arrives with `expo.out`.
- Nothing moves while it is being read.

## Banned

Dark backgrounds; glow, bloom and particles; purple-blue gradients; glass; cream paper with serif and mono caps; pill-chip clutter; everything centred; every element fading and sliding up; corner HUD labels; three identical cards in a row; a docked logo; bullet-point slides in video; breathing loops; the same entrance in every scene.

## Drawing the product

Draw UI the way the product draws it, from the component source: the same labels, order and icons. Prefer real screenshots (from `shots/`) placed on a surface card. Redrawn UI is flat and simplified: skeleton lines (`.skel`) for content that doesn't matter, and the real text only where it carries the point.
