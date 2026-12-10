---
name: grill-web
description: Grill the user relentlessly about a plan, decision, or idea by driving a live full-screen web page designed for Zoom and Google Meet screen sharing. Use when the user wants a web-based grill-me session, asks to grill on a shared screen or call, or invokes /grill-web.
---

# Grill Web

Interview the user relentlessly until you reach a shared understanding, driving a live full-screen web UI instead of printing long Q&A walls in chat. Designed for screen sharing on Zoom or Google Meet: large clickable option buttons, a large text area for custom answers or nuance, and a running Decisions drawer.

## Core method

Follow the same **design tree** discipline as `grilling`:

- Map the problem as a design tree: every decision branches into the decisions that hang off it.
- Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled — questions you can ask *now* without guessing at answers you haven't heard yet.
- Push the whole frontier as one round, with a clear **recommended** option on every question.
- Finding *facts* is your job, never the user's. Look up codebase/environment facts yourself (or via a subagent). Only put *decisions* to the user.
- The session is done when the frontier is empty: every branch visited, nothing silently assumed. Push the final **Shared Understanding** summary and do not act on it until the user confirms on the web page.

## Driving the web page

Script path (relative to this skill directory): `scripts/grill.mjs`. Locate it from whichever skill root loaded this file (for example `~/.agents/skills/grill-web/scripts/grill.mjs` or `<repo>/skills/grill-web/scripts/grill.mjs`).

### 1. Start the session

```sh
node <skill-dir>/scripts/grill.mjs start --title "<short session title>" --open
```

This starts a local server (zero dependencies, auto-picked port unless `--port <n>` is passed), automatically exposes it on Tailscale via `tailscale serve` whenever Tailscale is available and running (pass `--no-tailscale` to disable, or `--tailscale-port <n>` to choose a specific port), opens the page in the browser if possible, and prints JSON with `url` (the Tailscale HTTPS URL like `https://<host>.<tailnet>.ts.net:<port>` when available, otherwise `http://localhost:<port>`) plus `localUrl`. Always share `url` with the user in chat so they can open and fullscreen it (including from another device on their tailnet) for their Zoom/Google Meet screen share.

Server state (current round, settled decisions, history, and in-progress browser drafts) is persisted to disk automatically. If the server ever needs to be restarted mid-session, pass `--resume` to `start` to restore the exact state without losing progress.

### 2. Push a round and wait for answers

Pipe a round JSON payload into `ask` (or pass `--file <path>`). The browser updates immediately over SSE, and `ask` blocks until the user submits all questions in the round, then prints the answers as JSON:

```sh
node <skill-dir>/scripts/grill.mjs ask <<'EOF'
{
  "questions": [
    {
      "id": "auth",
      "title": "How should external API clients authenticate?",
      "body": "We already issue short-lived JWTs for browser sessions, but partner integrations need unattended access.",
      "recommendation": "Scoped API keys keep rotation and revocation simple without forcing OAuth dance on small partners.",
      "options": [
        {
          "id": "api-keys",
          "label": "Scoped API keys",
          "description": "Per-tenant prefix + SHA-256 hash stored in DB, revocable anytime.",
          "recommended": true
        },
        {
          "id": "oauth-cc",
          "label": "OAuth 2.0 client credentials",
          "description": "Standard token exchange with short-lived bearer tokens."
        },
        {
          "id": "mtls",
          "label": "Mutual TLS",
          "description": "Client certificates terminated at the edge."
        }
      ]
    }
  ]
}
EOF
```

Question fields:
- `id` (string): stable identifier for the question.
- `title` (string): crisp headline (shown large on screen — keep it short and scannable).
- `body` (string, optional): 1–3 concise paragraphs or bullet points of context. Supports `**bold**`, `*italic*`, `` `code` ``, and `-` lists.
- `recommendation` (string, optional): brief rationale callout explaining why you recommend an option.
- `options` (array, optional): clickable buttons with `{ id, label, description?, recommended? }`. Keep labels short (2–6 words) so buttons stay big and readable on Zoom/Meet. Omit `options` for a purely open-ended question (the large textarea expands automatically).
- `multi` (boolean, optional): set `true` when multiple options can be selected together.
- `placeholder` (string, optional): custom placeholder for the textarea.

If your shell tool times out while the group is still discussing a round, the round stays live on the web page — resume waiting with:

```sh
node <skill-dir>/scripts/grill.mjs wait
```

### 3. Show live progress while researching

While looking up code or preparing the next round, update the screen so the call isn't staring at a generic message:

```sh
node <skill-dir>/scripts/grill.mjs status "Checking existing webhook handlers in src/webhooks/..."
```

### 4. Confirm shared understanding

When the frontier is empty, push the final summary and wait for the user to click **Confirm Shared Understanding** (or **Keep Grilling** with feedback):

```sh
node <skill-dir>/scripts/grill.mjs summary <<'EOF'
{
  "heading": "Shared Understanding: Partner API Auth",
  "overview": "We will ship scoped per-tenant API keys with prefix lookup and instant revocation.",
  "decisions": [
    {
      "title": "Authentication mechanism",
      "decision": "Scoped API keys",
      "rationale": "Simple for partners to adopt; easy to rotate and audit."
    }
  ],
  "openItems": []
}
EOF
```

If the response JSON has `"confirmed": false`, read `"feedback"` and run another round.

### 5. Stop the server when finished

Once confirmed (or if the user cancels), shut down the local server (this also removes its `tailscale serve` mapping automatically):

```sh
node <skill-dir>/scripts/grill.mjs stop
```
