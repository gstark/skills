#!/usr/bin/env node
// Usage: node check-claims.mjs <output-folder>
// Cross-checks claim markers in the explainer HTML and video compositions against claims.json.
// Exits 1 when a marker names an unknown or retired claim, or a claim lacks evidence or status.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2];
if (!out) { console.error("usage: check-claims.mjs <output-folder>"); process.exit(2); }

const { claims } = JSON.parse(readFileSync(join(out, "claims.json"), "utf8"));
const byId = new Map(claims.map((c) => [c.id, c]));
const STATUSES = new Set(["live", "flagged", "internal", "planned", "example"]);
const problems = [];

for (const c of claims) {
  if (!STATUSES.has(c.status)) problems.push(`${c.id}: bad status "${c.status}"`);
  if (!c.retired && !(c.evidence || []).length) problems.push(`${c.id}: no evidence`);
  if (c.status === "flagged" && !c.gate) problems.push(`${c.id}: flagged with no gate`);
}

const files = ["developer.html", "user.html", "product.html"].map((f) => join(out, f)).filter(existsSync);
for (const v of ["video-user", "video-product"]) {
  const dir = join(out, v, "compositions");
  if (existsSync(dir)) readdirSync(dir).filter((f) => f.endsWith(".html")).forEach((f) => files.push(join(dir, f)));
}

const used = new Set();
for (const f of files) {
  const html = readFileSync(f, "utf8");
  const ids = [
    ...[...html.matchAll(/data-claim="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)),
    ...[...html.matchAll(/<!--\s*claims:\s*([^-]+?)\s*-->/g)].flatMap((m) => m[1].split(/\s+/)),
  ];
  for (const id of ids) {
    used.add(id);
    const c = byId.get(id);
    if (!c) problems.push(`${f}: unknown claim ${id}`);
    else if (c.retired) problems.push(`${f}: retired claim ${id} still shown`);
  }
  if (!ids.length) problems.push(`${f}: no claim markers at all`);
}

const unused = claims.filter((c) => !c.retired && !used.has(c.id)).map((c) => c.id);
console.log(`files: ${files.length}  claims: ${claims.length}  markers used: ${used.size}  unused claims: ${unused.join(" ") || "none"}`);
problems.forEach((p) => console.log("PROBLEM " + p));
process.exit(problems.length ? 1 : 0);
