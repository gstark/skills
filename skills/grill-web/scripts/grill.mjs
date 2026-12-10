#!/usr/bin/env node
/**
 * grill.mjs — Local web server & CLI driver for the grill-web skill.
 * Zero external dependencies (Node 18+ built-ins only).
 *
 * Subcommands:
 *   start   [--title "..."] [--port 4321] [--session <dir>] [--state <file>] [--resume] [--open] [--no-tailscale] [--tailscale-port <n>]
 *   ask     [--file <json>] [--session <dir>] [--timeout 0] [--no-wait]
 *   wait    [--round <n>] [--session <dir>] [--timeout 0]
 *   status  <message> [--session <dir>]
 *   summary [--file <json>] [--session <dir>] [--timeout 0] [--no-wait]
 *   state   [--session <dir>]
 *   stop    [--session <dir>]
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SKILL_DIR = path.resolve(__dirname, "..");
const HTML_PATH = path.join(SKILL_DIR, "assets", "index.html");
const DEFAULT_SESSION_FILE = path.join(os.tmpdir(), "grill-web-current.json");

// ---------------------------------------------------------------------------
// Argument parsing
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

function getSessionPointerPath(args) {
  if (args.session) {
    return path.resolve(args.session);
  }
  return DEFAULT_SESSION_FILE;
}

function readSessionInfo(args) {
  const pointer = getSessionPointerPath(args);
  if (!fs.existsSync(pointer)) {
    throw new Error(
      `No active grill-web session found at ${pointer}. Run 'grill.mjs start' first.`
    );
  }
  return JSON.parse(fs.readFileSync(pointer, "utf8"));
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function readJsonInput(args) {
  if (args.file) {
    return JSON.parse(fs.readFileSync(path.resolve(args.file), "utf8"));
  }
  if (!process.stdin.isTTY) {
    const raw = (await readStdin()).trim();
    if (raw) return JSON.parse(raw);
  }
  throw new Error("Provide JSON input via --file <path> or stdin.");
}

// ---------------------------------------------------------------------------
// HTTP client helpers (for CLI commands talking to the running server)
// ---------------------------------------------------------------------------

function httpRequest(urlStr, method = "GET", body = null, timeoutMs = 0) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const payload = body !== null ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: payload
          ? {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(payload),
            }
          : {},
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let data;
          try {
            data = JSON.parse(text);
          } catch {
            data = { raw: text };
          }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            reject(
              new Error(
                `HTTP ${res.statusCode}: ${data.error || text || "Request failed"}`
              )
            );
          }
        });
      }
    );

    req.on("error", reject);
    if (timeoutMs > 0) {
      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error(`Timed out after ${timeoutMs}ms waiting for response`));
      });
    }
    if (payload) req.write(payload);
    req.end();
  });
}

function getApiBaseUrl(info) {
  return info.localUrl || info.url;
}

// ---------------------------------------------------------------------------
// Tailscale Serve helpers (best-effort; falls back cleanly to localhost)
// ---------------------------------------------------------------------------

function runTailscale(tsArgs, timeoutMs = 4000) {
  const res = spawnSync("tailscale", tsArgs, {
    encoding: "utf8",
    timeout: timeoutMs,
    stdio: ["ignore", "pipe", "pipe"],
  });
  return {
    ok: !res.error && res.status === 0,
    stdout: res.stdout || "",
    stderr: res.stderr || "",
    error: res.error || null,
  };
}

function getTailscaleStatus() {
  const res = runTailscale(["status", "--json"], 2500);
  if (!res.ok || !res.stdout.trim()) return null;
  try {
    const data = JSON.parse(res.stdout);
    if (data.BackendState !== "Running") return null;
    const rawDns = data.Self && data.Self.DNSName ? String(data.Self.DNSName) : "";
    const dnsName = rawDns.replace(/\.$/, "");
    if (!dnsName) return null;
    const caps = Array.isArray(data.Self?.Capabilities) ? data.Self.Capabilities : [];
    const capMap = data.Self?.CapMap && typeof data.Self.CapMap === "object" ? data.Self.CapMap : {};
    const hasHttps = caps.includes("https") || Object.prototype.hasOwnProperty.call(capMap, "https");
    return { dnsName, hasHttps };
  } catch {
    return null;
  }
}

function getUsedTailscaleServePorts() {
  const used = new Set();
  const res = runTailscale(["serve", "status", "--json"], 2500);
  if (!res.ok || !res.stdout.trim()) return used;
  try {
    const data = JSON.parse(res.stdout);
    if (data.TCP && typeof data.TCP === "object") {
      for (const k of Object.keys(data.TCP)) {
        const n = Number(k);
        if (Number.isInteger(n) && n > 0) used.add(n);
      }
    }
    if (data.Web && typeof data.Web === "object") {
      for (const hostPort of Object.keys(data.Web)) {
        const match = hostPort.match(/:(\d+)$/);
        if (match) used.add(Number(match[1]));
      }
    }
  } catch {
    // ignore parse errors
  }
  return used;
}

function pickTailscalePort(localPort, requestedPort) {
  if (requestedPort !== undefined && requestedPort !== true) {
    const parsed = Number(requestedPort);
    if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
      return parsed;
    }
  }
  const used = getUsedTailscaleServePorts();
  if (!used.has(localPort)) return localPort;
  for (let i = 0; i < 30; i++) {
    const candidate = 20000 + crypto.randomInt(0, 40000);
    if (!used.has(candidate)) return candidate;
  }
  return localPort;
}

function setupTailscaleServe(localPort, requestedPort) {
  const ts = getTailscaleStatus();
  if (!ts) return null;

  const tsPort = pickTailscalePort(localPort, requestedPort);
  const target = `http://127.0.0.1:${localPort}`;
  const modes = ts.hasHttps ? ["https", "http"] : ["http", "https"];

  for (const mode of modes) {
    let res = runTailscale(
      ["serve", "--bg", "--yes", `--${mode}=${tsPort}`, target],
      5000
    );
    if (!res.ok && /flag provided but not defined: -yes/i.test(res.stderr)) {
      res = runTailscale(
        ["serve", "--bg", `--${mode}=${tsPort}`, target],
        5000
      );
    }
    if (res.ok) {
      const defaultPort = mode === "https" ? 443 : 80;
      const portSuffix = tsPort === defaultPort ? "" : `:${tsPort}`;
      return {
        mode,
        port: tsPort,
        dnsName: ts.dnsName,
        url: `${mode}://${ts.dnsName}${portSuffix}`,
      };
    }
  }
  return null;
}

function teardownTailscaleServe(tailscale) {
  if (!tailscale || !tailscale.mode || !tailscale.port) return;
  try {
    runTailscale(["serve", `--${tailscale.mode}=${tailscale.port}`, "off"], 4000);
  } catch {
    // Non-fatal cleanup error
  }
}

function openBrowser(url) {
  const platform = process.platform;
  let cmd;
  let cmdArgs;
  if (platform === "darwin") {
    cmd = "open";
    cmdArgs = [url];
  } else if (platform === "win32") {
    cmd = "cmd";
    cmdArgs = ["/c", "start", "", url];
  } else {
    cmd = "xdg-open";
    cmdArgs = [url];
  }
  try {
    const child = spawn(cmd, cmdArgs, {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
  } catch {
    // Non-fatal if browser open fails (e.g. headless/remote VM)
  }
}

// ---------------------------------------------------------------------------
// Server mode (spawned in background by `start`)
// ---------------------------------------------------------------------------

function runServer(args) {
  const port = args.port !== undefined ? Number(args.port) : 0;
  const host = args.host || "127.0.0.1";
  const title = args.title || "Design Interview";
  const sessionPointer = getSessionPointerPath(args);
  const stateFile = args["state-file"]
    ? path.resolve(args["state-file"])
    : path.join(os.tmpdir(), "grill-web-state.json");

  let state = {
    sessionId: crypto.randomBytes(6).toString("hex"),
    title,
    phase: "waiting", // waiting | round | thinking | summary | complete
    statusMessage: "Waiting for the first round of questions...",
    currentRound: null,
    summary: null,
    history: [], // completed rounds: { round, questions, answers, submittedAt }
    decisions: [], // flattened list of { round, questionId, title, answer, note }
    drafts: {}, // in-progress browser drafts for the current round
    activeIndex: 0,
    reviseText: "",
    draftUpdatedAt: 0,
    summaryResponse: null,
    roundCounter: 0,
    updatedAt: new Date().toISOString(),
  };

  if (args.resume && fs.existsSync(stateFile)) {
    try {
      const saved = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      state = { ...state, ...saved };
      if (args.title) state.title = args.title;
    } catch {
      // Ignore corrupt state file and start fresh
    }
  }

  const sessionId = state.sessionId;

  function persistState() {
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true });
      const tmp = `${stateFile}.tmp.${process.pid}`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
      fs.renameSync(tmp, stateFile);
    } catch {
      // Non-fatal if disk write fails
    }
  }

  persistState();

  /** @type {Set<http.ServerResponse>} */
  const sseClients = new Set();

  /** @type {Map<string, Array<{resolve: Function, res: http.ServerResponse}>>} */
  const waiters = new Map(); // key: `round:<n>` or `summary`

  function broadcastState() {
    state.updatedAt = new Date().toISOString();
    persistState();
    const payload = `event: state\ndata: ${JSON.stringify(state)}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  function resolveWaiters(key, data) {
    const list = waiters.get(key);
    if (!list || list.length === 0) return;
    waiters.delete(key);
    for (const waiter of list) {
      try {
        waiter.resolve(data);
      } catch {
        // ignore closed client
      }
    }
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        if (!text) return resolve({});
        try {
          resolve(JSON.parse(text));
        } catch (err) {
          reject(new Error(`Invalid JSON body: ${err.message}`));
        }
      });
      req.on("error", reject);
    });
  }

  function sendJson(res, statusCode, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(statusCode, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(body);
  }

  function normalizeQuestions(input) {
    const rawList = Array.isArray(input.questions)
      ? input.questions
      : [input];

    return rawList.map((q, idx) => {
      const id = q.id || `q${idx + 1}`;
      const options = Array.isArray(q.options)
        ? q.options.map((opt, optIdx) => {
            if (typeof opt === "string") {
              return {
                id: `opt_${optIdx + 1}`,
                label: opt,
                description: "",
                recommended: false,
              };
            }
            return {
              id: opt.id || `opt_${optIdx + 1}`,
              label: opt.label || String(opt.value || `Option ${optIdx + 1}`),
              description: opt.description || "",
              recommended: Boolean(opt.recommended),
            };
          })
        : [];

      // If recommendation is given as a string/index at question level, mark matching option
      if (q.recommended && options.length > 0 && !options.some((o) => o.recommended)) {
        const match = options.find(
          (o) =>
            o.id === q.recommended ||
            o.label.toLowerCase() === String(q.recommended).toLowerCase()
        );
        if (match) match.recommended = true;
      }

      return {
        id,
        title: q.title || q.question || `Question ${idx + 1}`,
        body: q.body || q.context || "",
        recommendation: q.recommendation || "",
        multi: Boolean(q.multi),
        placeholder:
          q.placeholder ||
          (options.length > 0
            ? "Add nuance, constraints, or type your own answer..."
            : "Type your answer here..."),
        options,
      };
    });
  }

  let tailscaleInfo = null;
  let cleanedUp = false;

  function cleanupServerResources() {
    if (cleanedUp) return;
    cleanedUp = true;
    teardownTailscaleServe(tailscaleInfo);
    try {
      if (fs.existsSync(sessionPointer)) {
        const current = JSON.parse(fs.readFileSync(sessionPointer, "utf8"));
        if (current.sessionId === sessionId) {
          fs.unlinkSync(sessionPointer);
        }
      }
    } catch {
      // ignore cleanup errors
    }
  }

  process.on("SIGTERM", () => {
    cleanupServerResources();
    process.exit(0);
  });
  process.on("SIGINT", () => {
    cleanupServerResources();
    process.exit(0);
  });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;

    try {
      // Serve the web UI
      if (req.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        const html = fs.readFileSync(HTML_PATH, "utf8");
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(html);
        return;
      }

      // SSE stream for live UI updates
      if (req.method === "GET" && pathname === "/events") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        });
        res.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
        sseClients.add(res);

        const keepAlive = setInterval(() => {
          try {
            res.write(": ping\n\n");
          } catch {
            clearInterval(keepAlive);
            sseClients.delete(res);
          }
        }, 20000);

        req.on("close", () => {
          clearInterval(keepAlive);
          sseClients.delete(res);
        });
        return;
      }

      // Get current state
      if (req.method === "GET" && pathname === "/api/state") {
        sendJson(res, 200, state);
        return;
      }

      // Health check
      if (req.method === "GET" && pathname === "/api/health") {
        sendJson(res, 200, { ok: true, sessionId, pid: process.pid });
        return;
      }

      // Agent pushes a new round of questions
      if (req.method === "POST" && pathname === "/api/round") {
        const body = await readBody(req);
        if (body.title) state.title = body.title;

        const questions = normalizeQuestions(body);
        if (questions.length === 0) {
          sendJson(res, 400, { error: "At least one question is required." });
          return;
        }

        state.roundCounter += 1;
        const roundNumber = body.round || state.roundCounter;
        state.currentRound = {
          round: roundNumber,
          heading: body.heading || "",
          subtitle: body.subtitle || "",
          questions,
          createdAt: new Date().toISOString(),
        };
        state.drafts = {};
        state.activeIndex = 0;
        state.draftUpdatedAt = 0;
        state.phase = "round";
        state.statusMessage = "";
        broadcastState();

        sendJson(res, 200, { ok: true, round: roundNumber, questionCount: questions.length });
        return;
      }

      // Browser saves in-progress drafts (survives refresh / tab switch / reconnect)
      if (req.method === "POST" && pathname === "/api/draft") {
        const body = await readBody(req);
        const incomingTs = Number(body.updatedAt) || Date.now();
        if (
          body.phase === "round" &&
          state.phase === "round" &&
          state.currentRound &&
          (body.round === undefined || Number(body.round) === state.currentRound.round)
        ) {
          if (incomingTs >= (state.draftUpdatedAt || 0)) {
            if (body.drafts && typeof body.drafts === "object") {
              state.drafts = body.drafts;
            }
            if (typeof body.activeIndex === "number" && Number.isFinite(body.activeIndex)) {
              state.activeIndex = Math.max(
                0,
                Math.min(body.activeIndex, state.currentRound.questions.length - 1)
              );
            }
            state.draftUpdatedAt = incomingTs;
            persistState();
          }
        } else if (body.phase === "summary" && state.phase === "summary") {
          if (typeof body.reviseText === "string") {
            state.reviseText = body.reviseText;
            state.draftUpdatedAt = incomingTs;
            persistState();
          }
        }
        sendJson(res, 200, { ok: true });
        return;
      }

      // User submits answers from the browser (idempotent per round)
      if (req.method === "POST" && pathname === "/api/answer") {
        const body = await readBody(req);
        if (body.round !== undefined) {
          const already = state.history.find((h) => h.round === Number(body.round));
          if (already) {
            sendJson(res, 200, { ok: true, round: already.round, duplicate: true });
            return;
          }
        }
        if (state.phase !== "round" || !state.currentRound) {
          sendJson(res, 409, { error: "No active round waiting for answers." });
          return;
        }

        const submittedAnswers = body.answers || {};
        const roundObj = state.currentRound;
        const submittedAt = new Date().toISOString();

        const formattedAnswers = roundObj.questions.map((q) => {
          const raw = submittedAnswers[q.id] || {};
          const selectedIds = Array.isArray(raw.selected)
            ? raw.selected
            : raw.selected
              ? [raw.selected]
              : [];
          const selectedLabels = selectedIds
            .map((id) => q.options.find((o) => o.id === id)?.label || id)
            .filter(Boolean);
          const text = typeof raw.text === "string" ? raw.text.trim() : "";

          return {
            id: q.id,
            title: q.title,
            selectedIds,
            selectedLabels,
            text,
          };
        });

        const record = {
          round: roundObj.round,
          questions: roundObj.questions,
          answers: formattedAnswers,
          submittedAt,
        };

        state.history.push(record);
        for (const ans of formattedAnswers) {
          const summaryAnswer =
            ans.selectedLabels.length > 0
              ? ans.selectedLabels.join(", ")
              : ans.text || "(no response)";
          state.decisions.push({
            round: roundObj.round,
            questionId: ans.id,
            title: ans.title,
            answer: summaryAnswer,
            note: ans.selectedLabels.length > 0 ? ans.text : "",
          });
        }

        state.currentRound = null;
        state.drafts = {};
        state.activeIndex = 0;
        state.draftUpdatedAt = 0;
        state.phase = "thinking";
        state.statusMessage = "Reviewing your answers and preparing the next round...";
        broadcastState();

        resolveWaiters(`round:${record.round}`, record);
        resolveWaiters("round:latest", record);

        sendJson(res, 200, { ok: true, round: record.round });
        return;
      }

      // Agent updates live thinking/research status
      if (req.method === "POST" && pathname === "/api/status") {
        const body = await readBody(req);
        if (body.title) state.title = body.title;
        state.statusMessage = body.message || "Working...";
        if (body.phase) {
          state.phase = body.phase;
        } else if (state.phase === "waiting") {
          state.phase = "thinking";
        }
        broadcastState();
        sendJson(res, 200, { ok: true });
        return;
      }

      // Agent pushes final shared-understanding summary for confirmation
      if (req.method === "POST" && pathname === "/api/summary") {
        const body = await readBody(req);
        if (body.title) state.title = body.title;
        state.summary = {
          heading: body.heading || "Shared Understanding",
          overview: body.overview || body.body || "",
          decisions: Array.isArray(body.decisions)
            ? body.decisions
            : state.decisions.map((d) => ({
                title: d.title,
                decision: d.answer,
                rationale: d.note,
              })),
          openItems: Array.isArray(body.openItems) ? body.openItems : [],
          confirmLabel: body.confirmLabel || "Confirm Shared Understanding",
          reviseLabel: body.reviseLabel || "Keep Grilling",
          createdAt: new Date().toISOString(),
        };
        state.summaryResponse = null;
        state.reviseText = "";
        state.phase = "summary";
        broadcastState();
        sendJson(res, 200, { ok: true });
        return;
      }

      // User confirms or requests revisions on the summary (idempotent)
      if (req.method === "POST" && pathname === "/api/summary/respond") {
        if (state.summaryResponse && state.phase !== "summary") {
          sendJson(res, 200, {
            ok: true,
            confirmed: state.summaryResponse.confirmed,
            duplicate: true,
          });
          return;
        }
        if (state.phase !== "summary") {
          sendJson(res, 409, { error: "No active summary waiting for response." });
          return;
        }
        const body = await readBody(req);
        const confirmed = Boolean(body.confirmed);
        const feedback = typeof body.feedback === "string" ? body.feedback.trim() : "";
        const response = {
          confirmed,
          feedback,
          submittedAt: new Date().toISOString(),
        };
        state.summaryResponse = response;
        state.reviseText = "";
        if (confirmed) {
          state.phase = "complete";
          state.statusMessage = "Shared understanding confirmed.";
        } else {
          state.phase = "thinking";
          state.statusMessage = "Incorporating your feedback for the next round...";
        }
        broadcastState();
        resolveWaiters("summary", response);
        sendJson(res, 200, { ok: true, confirmed });
        return;
      }

      // Agent long-polls for answers to a round or summary confirmation
      if (req.method === "GET" && pathname === "/api/wait") {
        const type = url.searchParams.get("type") || "round";
        if (type === "summary") {
          if (state.summaryResponse) {
            sendJson(res, 200, state.summaryResponse);
            return;
          }
          const key = "summary";
          if (!waiters.has(key)) waiters.set(key, []);
          const entry = {
            res,
            resolve: (data) => sendJson(res, 200, data),
          };
          waiters.get(key).push(entry);
          req.on("close", () => {
            const list = waiters.get(key);
            if (list) {
              const idx = list.indexOf(entry);
              if (idx >= 0) list.splice(idx, 1);
            }
          });
          return;
        }

        const roundParam = url.searchParams.get("round");
        const targetRound = roundParam ? Number(roundParam) : state.roundCounter;
        const existing = state.history.find((h) => h.round === targetRound);
        if (existing) {
          sendJson(res, 200, existing);
          return;
        }

        const key = roundParam ? `round:${targetRound}` : "round:latest";
        if (!waiters.has(key)) waiters.set(key, []);
        const entry = {
          res,
          resolve: (data) => sendJson(res, 200, data),
        };
        waiters.get(key).push(entry);
        req.on("close", () => {
          const list = waiters.get(key);
          if (list) {
            const idx = list.indexOf(entry);
            if (idx >= 0) list.splice(idx, 1);
          }
        });
        return;
      }

      // Shutdown server cleanly
      if (req.method === "POST" && pathname === "/api/shutdown") {
        cleanupServerResources();
        sendJson(res, 200, { ok: true });
        setTimeout(() => {
          process.exit(0);
        }, 50);
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
  });

  server.listen(port, host, () => {
    const addr = server.address();
    const actualPort = typeof addr === "object" && addr ? addr.port : port;
    const localUrl = `http://localhost:${actualPort}`;
    if (!args["no-tailscale"]) {
      tailscaleInfo = setupTailscaleServe(actualPort, args["tailscale-port"]);
    }
    const url = tailscaleInfo ? tailscaleInfo.url : localUrl;
    const info = {
      sessionId,
      url,
      localUrl,
      ...(tailscaleInfo
        ? { tailscaleUrl: tailscaleInfo.url, tailscale: tailscaleInfo }
        : {}),
      host,
      port: actualPort,
      pid: process.pid,
      title: state.title,
      stateFile,
      startedAt: new Date().toISOString(),
    };
    fs.mkdirSync(path.dirname(sessionPointer), { recursive: true });
    fs.writeFileSync(sessionPointer, JSON.stringify(info, null, 2));
    // Signal parent via stdout when spawned
    if (process.send) {
      process.send(info);
    } else {
      console.log(JSON.stringify(info));
    }
  });
}

// ---------------------------------------------------------------------------
// CLI subcommands
// ---------------------------------------------------------------------------

async function cmdStart(args) {
  const sessionPointer = getSessionPointerPath(args);

  // Stop any stale session at the same pointer
  if (fs.existsSync(sessionPointer)) {
    let prev = null;
    try {
      prev = JSON.parse(fs.readFileSync(sessionPointer, "utf8"));
      await httpRequest(`${getApiBaseUrl(prev)}/api/shutdown`, "POST", {}, 5000);
    } catch {
      // Previous server already gone — clean up any lingering Tailscale mapping
      if (prev && prev.tailscale) {
        teardownTailscaleServe(prev.tailscale);
      }
    }
  }

  const childArgs = [__filename, "_serve", "--session", sessionPointer];
  if (args.title) childArgs.push("--title", String(args.title));
  if (args.port !== undefined) childArgs.push("--port", String(args.port));
  if (args.host) childArgs.push("--host", String(args.host));
  if (args.state) childArgs.push("--state-file", String(args.state));
  if (args.resume) childArgs.push("--resume");
  if (args["no-tailscale"]) childArgs.push("--no-tailscale");
  if (args["tailscale-port"] !== undefined) {
    childArgs.push("--tailscale-port", String(args["tailscale-port"]));
  }

  const child = spawn(process.execPath, childArgs, {
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  const info = await new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      reject(new Error(`Server failed to start within 10s. stderr: ${stderr}`));
    }, 10000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
      const newlineIdx = stdout.indexOf("\n");
      if (newlineIdx >= 0) {
        clearTimeout(timer);
        try {
          resolve(JSON.parse(stdout.slice(0, newlineIdx)));
        } catch (err) {
          reject(err);
        }
      }
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}: ${stderr}`));
    });
  });

  // Detach stdio so parent exits cleanly
  child.stdout.destroy();
  child.stderr.destroy();
  child.unref();

  if (args.open) {
    openBrowser(info.url);
  }

  console.log(JSON.stringify(info, null, 2));
}

async function cmdAsk(args) {
  const info = readSessionInfo(args);
  const baseUrl = getApiBaseUrl(info);
  const input = await readJsonInput(args);
  const res = await httpRequest(`${baseUrl}/api/round`, "POST", input, 10000);

  if (args["no-wait"]) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const timeoutMs = args.timeout ? Number(args.timeout) * 1000 : 0;
  const answers = await httpRequest(
    `${baseUrl}/api/wait?type=round&round=${res.round}`,
    "GET",
    null,
    timeoutMs
  );
  console.log(JSON.stringify(answers, null, 2));
}

async function cmdWait(args) {
  const info = readSessionInfo(args);
  const baseUrl = getApiBaseUrl(info);
  const timeoutMs = args.timeout ? Number(args.timeout) * 1000 : 0;
  const type = args.type || "round";
  const roundQuery = args.round ? `&round=${encodeURIComponent(args.round)}` : "";
  const result = await httpRequest(
    `${baseUrl}/api/wait?type=${encodeURIComponent(type)}${roundQuery}`,
    "GET",
    null,
    timeoutMs
  );
  console.log(JSON.stringify(result, null, 2));
}

async function cmdStatus(args) {
  const info = readSessionInfo(args);
  const baseUrl = getApiBaseUrl(info);
  const message = args._.slice(1).join(" ") || args.message || "Working...";
  const res = await httpRequest(
    `${baseUrl}/api/status`,
    "POST",
    { message, title: args.title, phase: args.phase },
    5000
  );
  console.log(JSON.stringify(res, null, 2));
}

async function cmdSummary(args) {
  const info = readSessionInfo(args);
  const baseUrl = getApiBaseUrl(info);
  const input = await readJsonInput(args);
  const res = await httpRequest(`${baseUrl}/api/summary`, "POST", input, 10000);

  if (args["no-wait"]) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const timeoutMs = args.timeout ? Number(args.timeout) * 1000 : 0;
  const response = await httpRequest(
    `${baseUrl}/api/wait?type=summary`,
    "GET",
    null,
    timeoutMs
  );
  console.log(JSON.stringify(response, null, 2));
}

async function cmdState(args) {
  const info = readSessionInfo(args);
  const baseUrl = getApiBaseUrl(info);
  const state = await httpRequest(`${baseUrl}/api/state`, "GET", null, 5000);
  console.log(JSON.stringify(state, null, 2));
}

async function cmdStop(args) {
  const pointer = getSessionPointerPath(args);
  if (!fs.existsSync(pointer)) {
    console.log(JSON.stringify({ ok: true, message: "No active session." }));
    return;
  }
  const info = JSON.parse(fs.readFileSync(pointer, "utf8"));
  try {
    await httpRequest(`${getApiBaseUrl(info)}/api/shutdown`, "POST", {}, 6000);
  } catch {
    // Fallback: clean up Tailscale and pointer if process already exited
    if (info.tailscale) {
      teardownTailscaleServe(info.tailscale);
    }
    try {
      fs.unlinkSync(pointer);
    } catch {
      // ignore
    }
  }
  console.log(JSON.stringify({ ok: true, stopped: info.url }));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];

  switch (cmd) {
    case "_serve":
      runServer(args);
      break;
    case "start":
      await cmdStart(args);
      break;
    case "ask":
      await cmdAsk(args);
      break;
    case "wait":
      await cmdWait(args);
      break;
    case "status":
      await cmdStatus(args);
      break;
    case "summary":
      await cmdSummary(args);
      break;
    case "state":
      await cmdState(args);
      break;
    case "stop":
      await cmdStop(args);
      break;
    default:
      console.error(
        `Usage: grill.mjs <start|ask|wait|status|summary|state|stop> [options]`
      );
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
