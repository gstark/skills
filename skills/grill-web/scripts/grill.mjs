#!/usr/bin/env node
/**
 * grill.mjs — Local web server & CLI driver for the grill-web skill.
 * Zero external dependencies (Node 18+ built-ins only).
 *
 * Subcommands:
 *   start          [--title "..."] [--port 4321] [--session <dir>] [--state <file>] [--resume] [--open] [--no-tailscale] [--tailscale-port <n>]
 *   ask            [--file <json>] [--session <dir>] [--timeout 0] [--no-wait]
 *   wait           [--type <round|summary|output>] [--round <n>] [--session <dir>] [--timeout 0]
 *   status         <message> [--session <dir>]
 *   summary        [--file <json>] [--session <dir>] [--timeout 0] [--no-wait]
 *   output-options [--file <json>] [--session <dir>] [--timeout 0] [--no-wait]
 *   deliver        [--file <json>] [--human <md>] [--agent <md>] [--title "..."] [--summary "..."] [--slug "..."] [--session <dir>]
 *   state          [--session <dir>]
 *   stop           [--session <dir>]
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
// Zero-dependency ZIP archive & HTML report helpers
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(now.getFullYear(), 1980) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const dataBuf = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(String(entry.content ?? ""), "utf8");
    const checksum = crc32(dataBuf);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // compression method: STORE
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, dataBuf);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    centralHeader.writeUInt16LE(0, 10); // compression method: STORE
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk number
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // start disk
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function slugify(text) {
  return (
    String(text || "grill-report")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "grill-report"
  );
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function markdownToSimpleHtml(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inCode = false;
  let codeLines = [];
  let inList = false;

  const inline = (s) =>
    escapeHtml(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");

  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    if (/^---+$/.test(trimmed)) {
      closeList();
      out.push("<hr />");
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      closeList();
      const level = hMatch[1].length;
      out.push(`<h${level}>${inline(hMatch[2])}</h${level}>`);
      continue;
    }
    const liMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (liMatch) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${inline(liMatch[1])}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${inline(trimmed)}</p>`);
  }
  closeList();
  if (inCode) {
    out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  }
  return out.join("\n");
}

function renderStandaloneHtmlReport(title, markdown) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 40px 24px; line-height: 1.65; }
  main { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 48px 52px; box-shadow: 0 8px 28px rgba(15,23,42,.06); }
  h1 { font-size: 32px; line-height: 1.2; margin: 0 0 18px; letter-spacing: -0.02em; }
  h2 { font-size: 22px; margin: 32px 0 12px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
  h3 { font-size: 18px; margin: 22px 0 8px; }
  p { margin: 0 0 14px; color: #334155; }
  ul { margin: 0 0 16px 22px; color: #334155; }
  li { margin: 6px 0; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; background: #f1f5f9; padding: 2px 6px; border-radius: 5px; color: #0f172a; }
  pre { background: #0f172a; color: #f8fafc; padding: 16px 20px; border-radius: 10px; overflow-x: auto; margin: 16px 0; }
  pre code { background: transparent; color: inherit; padding: 0; }
  hr { border: 0; border-top: 1px solid #e2e8f0; margin: 28px 0; }
  @media print { body { background: #fff; padding: 0; } main { border: 0; box-shadow: none; padding: 0; } }
</style>
</head>
<body>
<main>
${markdownToSimpleHtml(markdown)}
</main>
</body>
</html>`;
}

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
    phase: "waiting", // waiting | round | thinking | summary | output_select | deliverable | complete
    statusMessage: "Waiting for the first round of questions...",
    currentRound: null,
    summary: null,
    outputOptions: null,
    outputChoice: null,
    outputDraft: { selected: [], prompt: "" },
    deliverable: null,
    history: [], // completed rounds: { action, round, questions, answers, submittedAt }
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
        } else if (body.phase === "output_select" && state.phase === "output_select") {
          if (incomingTs >= (state.draftUpdatedAt || 0)) {
            state.outputDraft = {
              selected: Array.isArray(body.selected) ? body.selected : state.outputDraft?.selected || [],
              prompt: typeof body.prompt === "string" ? body.prompt : state.outputDraft?.prompt || "",
            };
            state.draftUpdatedAt = incomingTs;
            persistState();
          }
        }
        sendJson(res, 200, { ok: true });
        return;
      }

      // User signals they've answered enough questions and want to move to the final output step
      if (req.method === "POST" && pathname === "/api/wrap-up") {
        const body = await readBody(req);
        if (body.round !== undefined) {
          const already = state.history.find((h) => h.round === Number(body.round));
          if (already) {
            sendJson(res, 200, { ok: true, action: "wrap_up", round: already.round, duplicate: true });
            return;
          }
        }
        if (state.phase !== "round" || !state.currentRound) {
          sendJson(res, 409, { error: "No active round to wrap up." });
          return;
        }

        const submittedAnswers = body.answers || {};
        const roundObj = state.currentRound;
        const submittedAt = new Date().toISOString();

        // Keep any partial answers the user already filled out on the current round
        const formattedAnswers = roundObj.questions
          .map((q) => {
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
          })
          .filter((a) => a.selectedIds.length > 0 || a.text.length > 0);

        const record = {
          action: "wrap_up",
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
        state.statusMessage = "Wrapping up — preparing tailored output options...";
        broadcastState();

        resolveWaiters(`round:${record.round}`, record);
        resolveWaiters("round:latest", record);

        sendJson(res, 200, { ok: true, action: "wrap_up", round: record.round });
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
          action: "answers",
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

      // Agent pushes tailored output suggestions and waits for user's selection/prompt
      if (req.method === "POST" && pathname === "/api/output-options") {
        const body = await readBody(req);
        if (body.title) state.title = body.title;
        const rawSuggestions = Array.isArray(body.suggestions)
          ? body.suggestions
          : Array.isArray(body.options)
            ? body.options
            : [];
        const suggestions = rawSuggestions.map((opt, idx) => {
          if (typeof opt === "string") {
            return {
              id: `out_${idx + 1}`,
              label: opt,
              description: "",
              recommended: false,
            };
          }
          return {
            id: opt.id || `out_${idx + 1}`,
            label: opt.label || `Option ${idx + 1}`,
            description: opt.description || "",
            recommended: Boolean(opt.recommended),
          };
        });

        state.outputOptions = {
          heading: body.heading || "What output would you like to generate?",
          body:
            body.body ||
            "Based on our discussion, choose one or more outputs below or write a custom prompt. You'll get a downloadable package containing both a human-readable report and an agent-ready handoff.",
          multi: body.multi !== false,
          suggestions,
          placeholder:
            body.placeholder ||
            "Or write a custom prompt for the agent (audience, format, constraints, specific sections)...",
          createdAt: new Date().toISOString(),
        };
        state.outputChoice = null;
        state.outputDraft = { selected: [], prompt: "" };
        state.draftUpdatedAt = 0;
        state.phase = "output_select";
        state.statusMessage = "";
        broadcastState();
        sendJson(res, 200, { ok: true, suggestionCount: suggestions.length });
        return;
      }

      // User picks output option(s) and/or types a custom prompt (idempotent)
      if (req.method === "POST" && pathname === "/api/output-choice") {
        if (state.outputChoice && state.phase !== "output_select") {
          sendJson(res, 200, { ok: true, ...state.outputChoice, duplicate: true });
          return;
        }
        if (state.phase !== "output_select" || !state.outputOptions) {
          sendJson(res, 409, { error: "Not waiting for an output selection." });
          return;
        }
        const body = await readBody(req);
        const action = body.action === "resume_grilling" ? "resume_grilling" : "generate";
        const selectedIds = Array.isArray(body.selected)
          ? body.selected
          : body.selected
            ? [body.selected]
            : [];
        const selectedLabels = selectedIds
          .map((id) => state.outputOptions.suggestions.find((s) => s.id === id)?.label || id)
          .filter(Boolean);
        const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";

        const choice = {
          action,
          selectedIds,
          selectedLabels,
          prompt,
          submittedAt: new Date().toISOString(),
        };

        state.outputChoice = choice;
        state.outputDraft = { selected: [], prompt: "" };
        state.phase = "thinking";
        state.statusMessage =
          action === "resume_grilling"
            ? "Returning to grilling — preparing the next round..."
            : "Generating your human-readable and agent-ready reports...";
        broadcastState();
        resolveWaiters("output", choice);
        sendJson(res, 200, { ok: true, action });
        return;
      }

      // Agent publishes downloadable human-readable + agent-readable deliverable
      if (req.method === "POST" && pathname === "/api/deliver") {
        const body = await readBody(req);
        if (body.title) state.title = body.title;
        const humanReport = String(body.humanReport || body.human || "").trim();
        const agentReport = String(body.agentReport || body.agent || "").trim();
        if (!humanReport && !agentReport) {
          sendJson(res, 400, {
            error: "At least one of humanReport or agentReport is required.",
          });
          return;
        }

        const reportTitle = body.heading || body.title || state.title || "Grill Report";
        const filenameSlug = slugify(body.filenameSlug || body.slug || reportTitle);

        state.deliverable = {
          title: reportTitle,
          summary: body.summary || "",
          filenameSlug,
          humanReport: humanReport || agentReport,
          agentReport: agentReport || humanReport,
          createdAt: new Date().toISOString(),
        };
        state.phase = "deliverable";
        state.statusMessage = "Your reports are ready to download.";
        broadcastState();
        sendJson(res, 200, {
          ok: true,
          filenameSlug,
          downloads: {
            bundle: "/api/download/bundle",
            human: "/api/download/human",
            agent: "/api/download/agent",
            decisions: "/api/download/decisions",
          },
        });
        return;
      }

      // Download full ZIP package (human-report.md, human-report.html, agent-handoff.md, session-decisions.json)
      if (req.method === "GET" && pathname === "/api/download/bundle") {
        if (!state.deliverable) {
          sendJson(res, 404, { error: "No deliverable available yet." });
          return;
        }
        const d = state.deliverable;
        const slug = d.filenameSlug || "grill-report";
        const decisionsJson = JSON.stringify(
          {
            title: d.title,
            generatedAt: d.createdAt,
            decisions: state.decisions,
            history: state.history,
          },
          null,
          2
        );
        const zipBuf = buildZipBuffer([
          { name: `${slug}/human-report.md`, content: d.humanReport + "\n" },
          {
            name: `${slug}/human-report.html`,
            content: renderStandaloneHtmlReport(d.title, d.humanReport),
          },
          { name: `${slug}/agent-handoff.md`, content: d.agentReport + "\n" },
          { name: `${slug}/session-decisions.json`, content: decisionsJson + "\n" },
        ]);
        res.writeHead(200, {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${slug}-grill-output.zip"`,
          "Content-Length": zipBuf.length,
          "Cache-Control": "no-store",
        });
        res.end(zipBuf);
        return;
      }

      // Download individual files
      if (req.method === "GET" && pathname === "/api/download/human") {
        if (!state.deliverable) {
          sendJson(res, 404, { error: "No deliverable available yet." });
          return;
        }
        const d = state.deliverable;
        const buf = Buffer.from(d.humanReport + "\n", "utf8");
        res.writeHead(200, {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${d.filenameSlug}-human-report.md"`,
          "Content-Length": buf.length,
          "Cache-Control": "no-store",
        });
        res.end(buf);
        return;
      }

      if (req.method === "GET" && pathname === "/api/download/agent") {
        if (!state.deliverable) {
          sendJson(res, 404, { error: "No deliverable available yet." });
          return;
        }
        const d = state.deliverable;
        const buf = Buffer.from(d.agentReport + "\n", "utf8");
        res.writeHead(200, {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${d.filenameSlug}-agent-handoff.md"`,
          "Content-Length": buf.length,
          "Cache-Control": "no-store",
        });
        res.end(buf);
        return;
      }

      if (req.method === "GET" && pathname === "/api/download/decisions") {
        const slug = state.deliverable?.filenameSlug || slugify(state.title);
        const buf = Buffer.from(
          JSON.stringify(
            {
              title: state.title,
              decisions: state.decisions,
              history: state.history,
            },
            null,
            2
          ) + "\n",
          "utf8"
        );
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${slug}-decisions.json"`,
          "Content-Length": buf.length,
          "Cache-Control": "no-store",
        });
        res.end(buf);
        return;
      }

      // Agent long-polls for answers to a round, summary confirmation, or output choice
      if (req.method === "GET" && pathname === "/api/wait") {
        const type = url.searchParams.get("type") || "round";
        if (type === "output") {
          if (state.outputChoice) {
            sendJson(res, 200, state.outputChoice);
            return;
          }
          const key = "output";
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

async function cmdOutputOptions(args) {
  const info = readSessionInfo(args);
  const baseUrl = getApiBaseUrl(info);
  const input = await readJsonInput(args);
  const res = await httpRequest(`${baseUrl}/api/output-options`, "POST", input, 10000);

  if (args["no-wait"]) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const timeoutMs = args.timeout ? Number(args.timeout) * 1000 : 0;
  const choice = await httpRequest(
    `${baseUrl}/api/wait?type=output`,
    "GET",
    null,
    timeoutMs
  );
  console.log(JSON.stringify(choice, null, 2));
}

async function cmdDeliver(args) {
  const info = readSessionInfo(args);
  const baseUrl = getApiBaseUrl(info);
  let input = {};
  if (args.human || args.agent) {
    input = {
      title: args.title,
      summary: args.summary,
      filenameSlug: args.slug,
      humanReport: args.human ? fs.readFileSync(path.resolve(args.human), "utf8") : "",
      agentReport: args.agent ? fs.readFileSync(path.resolve(args.agent), "utf8") : "",
    };
  } else {
    input = await readJsonInput(args);
  }
  const res = await httpRequest(`${baseUrl}/api/deliver`, "POST", input, 10000);
  const publicBase = info.url.replace(/\/$/, "");
  console.log(
    JSON.stringify(
      {
        ...res,
        downloadUrls: {
          bundle: `${publicBase}${res.downloads.bundle}`,
          human: `${publicBase}${res.downloads.human}`,
          agent: `${publicBase}${res.downloads.agent}`,
          decisions: `${publicBase}${res.downloads.decisions}`,
        },
      },
      null,
      2
    )
  );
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
    case "output-options":
      await cmdOutputOptions(args);
      break;
    case "deliver":
      await cmdDeliver(args);
      break;
    case "state":
      await cmdState(args);
      break;
    case "stop":
      await cmdStop(args);
      break;
    default:
      console.error(
        `Usage: grill.mjs <start|ask|wait|status|summary|output-options|deliver|state|stop> [options]`
      );
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
