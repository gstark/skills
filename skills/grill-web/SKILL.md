---
name: grill-web
description: Grill the user relentlessly about a plan, decision, or idea by driving a live full-screen web page designed for Zoom and Google Meet screen sharing. Use when the user wants a web-based grill-me session, asks to grill on a shared screen or call, or invokes /grill-web.
---

# Grill Web

Interview the user relentlessly until you reach a shared understanding, driving a live full-screen web UI instead of printing long Q&A walls in chat. Designed for screen sharing on Zoom or Google Meet: large clickable option buttons, a large text area for custom answers or nuance, a running Decisions drawer, a **Wrap up** button whenever the user feels ready to move on, and downloadable human + agent-ready reports.

## Core method

Follow the same **design tree** discipline as `grilling`:

- Map the problem as a design tree: every decision branches into the decisions that hang off it.
- Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled — questions you can ask *now* without guessing at answers you haven't heard yet.
- Push the whole frontier as one round, with a clear **recommended** option on every question.
- Finding *facts* is your job, never the user's. Look up codebase/environment facts yourself (or via a subagent). Only put *decisions* to the user.
- Keep grilling until **either** the frontier is empty **or** the user clicks **Wrap up →** on the web page to indicate they've answered enough questions.
- At that point, move to the **Final Step**: ask the user what output they want (offering tailored suggestions based on what you learned, plus a freeform prompt box), then generate and publish a downloadable package containing **both a human-readable report and an agent-readable handoff report**.

## Driving the web page

Script path (relative to this skill directory): `scripts/grill.mjs`. Locate it from whichever skill root loaded this file (for example `~/.agents/skills/grill-web/scripts/grill.mjs` or `<repo>/skills/grill-web/scripts/grill.mjs`).

### 1. Start the session

```sh
node <skill-dir>/scripts/grill.mjs start --title "<short session title>" --open
```

This starts a local server (zero dependencies, auto-picked port unless `--port <n>` is passed), automatically exposes it on Tailscale via `tailscale serve` whenever Tailscale is available and running (pass `--no-tailscale` to disable, or `--tailscale-port <n>` to choose a specific port), opens the page in the browser if possible, and prints JSON with `url` (the Tailscale HTTPS URL like `https://<host>.<tailnet>.ts.net:<port>` when available, otherwise `http://localhost:<port>`) plus `localUrl`. Always share `url` with the user in chat so they can open and fullscreen it (including from another device on their tailnet) for their Zoom/Google Meet screen share.

Server state (current round, settled decisions, history, deliverables, and in-progress browser drafts) is persisted to disk automatically. If the server ever needs to be restarted mid-session, pass `--resume` to `start` to restore the exact state without losing progress.

### 2. Push a round and wait for answers

Pipe a round JSON payload into `ask` (or pass `--file <path>`). The browser updates immediately over SSE, and `ask` blocks until the user either submits the round or clicks **Wrap up →**, then prints JSON:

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

Check the `action` field in the returned JSON:
- `"action": "answers"` — user submitted the round; fold the answers into the design tree and either ask the next frontier or move to step 4 if the frontier is empty.
- `"action": "wrap_up"` — user clicked **Wrap up →** (any partial answers they already filled in on that round are included in `answers`). Fold those answers in and immediately move to step 4 (`output-options`).

If your shell tool times out while the group is still discussing a round, the round stays live on the web page — resume waiting with:

```sh
node <skill-dir>/scripts/grill.mjs wait
```

### 3. Show live progress while researching

While looking up code, synthesizing, or generating reports, update the screen so the call isn't staring at a generic message:

```sh
node <skill-dir>/scripts/grill.mjs status "Checking existing webhook handlers in src/webhooks/..."
```

### 4. Ask what output the user wants (`output-options`)

When the user clicks **Wrap up →** OR the design tree frontier is empty, propose 3–4 concrete output suggestions **tailored to what you learned during the session** (not generic boilerplate), and let the user pick one or more suggestions and/or type a custom prompt:

```sh
node <skill-dir>/scripts/grill.mjs output-options <<'EOF'
{
  "heading": "What output would you like to generate?",
  "body": "Choose one or more outputs tailored to our discussion, or write a custom prompt below. Your download will include both a human-readable report and an agent-ready handoff.",
  "multi": true,
  "suggestions": [
    {
      "id": "prd",
      "label": "Product Requirements Doc (PRD)",
      "description": "Goals, scope, settled decisions, user flows, edge cases, and acceptance criteria.",
      "recommended": true
    },
    {
      "id": "tech-spec",
      "label": "Technical Architecture & Implementation Plan",
      "description": "Data model, API contracts, phased vertical slices, and test strategy."
    },
    {
      "id": "adr-pack",
      "label": "Architecture Decision Records (ADRs)",
      "description": "Structured ADR per settled branch capturing context, options, and trade-offs."
    },
    {
      "id": "issue-breakdown",
      "label": "Task / Issue Breakdown",
      "description": "Sequenced, independently shippable tickets ready for engineering kickoff."
    }
  ]
}
EOF
```

`output-options` blocks until the user responds (resume with `wait --type output` if a shell call times out). Check the returned JSON:
- If `"action": "resume_grilling"`, the user clicked **← Keep grilling** — continue asking frontier questions.
- If `"action": "generate"`, read `selectedLabels` and `prompt` and generate the deliverable reports in step 5.

### 5. Generate and publish downloadable reports (`deliver`)

Update status (`grill.mjs status "Writing human-readable report and agent handoff..."`), then generate **two thorough, distinct Markdown reports** honoring the user's chosen output(s) and custom prompt:

1. **Human-Readable Report (`humanReport`)** — clear, well-structured document for humans/stakeholders (executive summary, the requested output sections, settled decisions with rationale, unresolved/deferred items if wrapped up early, and risks).
2. **Agent-Readable Handoff (`agentReport`)** — self-contained prompt/specification designed to be pasted or dropped directly into another coding agent to start work immediately:
   - Clear objective and exact scope
   - All settled decisions framed as concrete requirements & non-negotiables (explicitly calling out anything left open or assumed because the user wrapped up early)
   - Relevant repository paths, existing patterns, or constraints discovered during grilling
   - Ordered implementation steps and concrete verification / acceptance criteria

Publish them to the web page (either via `--human <file> --agent <file>` or JSON on stdin):

```sh
node <skill-dir>/scripts/grill.mjs deliver \
  --title "Partner API Auth — Final Reports" \
  --summary "PRD + implementation handoff ready for download." \
  --slug "partner-api-auth" \
  --human /tmp/human-report.md \
  --agent /tmp/agent-handoff.md
```

The web page immediately displays a tabbed preview of both reports plus one-click download buttons:
- **Download Package (.zip)** — bundles `human-report.md`, standalone printable `human-report.html`, `agent-handoff.md`, and `session-decisions.json`.
- **Individual downloads & copy buttons** for `human-report.md` and `agent-handoff.md`.

`deliver` returns immediately with the live `downloadUrls`. **Leave the server running** after `deliver` so the user has time to review and download the files from the web page, and share the download summary in chat.

### 6. Stop the server when finished

Once the user says they've downloaded the reports (or cancels the session), shut down the local server (this also removes its `tailscale serve` mapping automatically):

```sh
node <skill-dir>/scripts/grill.mjs stop
```
