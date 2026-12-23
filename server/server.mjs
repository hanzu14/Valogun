// VALOGUN server — plain Node.js, zero dependencies.
// Serves the game at / and the game API at POST /actions {action, args}.
// Start: npm start   (PORT and DATA_DIR come from the environment)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Actions } from "./actions.mjs";
import { createDb } from "./db.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, "..", "public");
const PORT = Number(process.env.PORT || 3000);
const db = createDb();
const ctx = { db: () => db };

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8",
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(body);
}

// Simple per-IP rate limit for the API (game sync is chatty: generous cap).
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 1200; // 20 req/sec sustained per IP
}

async function handleAction(req, res) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "?";
  if (rateLimited(ip)) return sendJson(res, 429, { error: "Too many requests. Slow down." });
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 256_000) return sendJson(res, 413, { error: "Request too large." });
  }
  let body;
  try { body = JSON.parse(raw || "{}"); }
  catch { return sendJson(res, 400, { error: "Invalid JSON." }); }
  const def = Actions[body.action];
  if (!def || typeof def.handler !== "function")
    return sendJson(res, 404, { error: `Unknown action: ${String(body.action).slice(0, 40)}` });
  try {
    const args = def.request ? def.request.parse(body.args ?? {}) : (body.args ?? {});
    const data = await def.handler(ctx, args);
    return sendJson(res, 200, { data });
  } catch (e) {
    const msg = e && e.message ? String(e.message) : "Server error.";
    const isValidation = /required|too short|too long|invalid|must be|valid choice|too small|too large/.test(msg);
    if (!isValidation) console.error(`action ${body.action} failed:`, e);
    return sendJson(res, isValidation ? 400 : 500, { error: msg });
  }
}

function serveStatic(req, res, urlPath) {
  let rel;
  try {
    rel = decodeURIComponent(urlPath === "/" ? "/index.html" : urlPath);
  } catch {
    res.writeHead(400);
    return res.end("Invalid URL path");
  }
  const file = path.resolve(PUBLIC_DIR, "." + rel);
  if (file !== PUBLIC_DIR && !file.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      // SPA fallback: unknown paths load the game.
      return fs.readFile(path.join(PUBLIC_DIR, "index.html"), (e2, html) => {
        if (e2) { res.writeHead(404); return res.end("Not found"); }
        res.writeHead(200, { "content-type": MIME[".html"], "cache-control": "no-cache" });
        res.end(html);
      });
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      "content-type": MIME[ext] || "application/octet-stream",
      "cache-control": rel.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      "x-content-type-options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/health") return sendJson(res, 200, { ok: true, game: "VALOGUN" });
  if (url.pathname === "/actions" && req.method === "POST") return void handleAction(req, res);
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res, url.pathname);
  res.writeHead(405); res.end("Method not allowed");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`VALOGUN is live on http://localhost:${PORT}  (health: /health)`);
});
