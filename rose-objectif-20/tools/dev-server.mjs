// Serveur local pour tester le site sans Vercel : sert public/, exécute les fonctions de api/
// et simule Upstash Redis en mémoire. Usage : node tools/dev-server.mjs  (puis http://localhost:3000)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 3000);
const FAKE = PORT + 1;

// --- faux Upstash (RPUSH / LTRIM / LRANGE suffisent)
const lists = new Map();
http.createServer((req, res) => {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
    const [cmd, key, ...args] = JSON.parse(b || "[]");
    const l = lists.get(key) || [];
    let result = null;
    const idx = (i) => (i < 0 ? Math.max(0, l.length + i) : i);
    if (cmd === "RPUSH") { l.push(...args); lists.set(key, l); result = l.length; }
    else if (cmd === "LTRIM") { const s = idx(+args[0]), e = idx(+args[1]); lists.set(key, l.slice(s, e + 1)); result = "OK"; }
    else if (cmd === "LRANGE") { const s = idx(+args[0]), e = idx(+args[1]); result = l.slice(s, e + 1); }
    res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ result }));
  });
}).listen(FAKE);

process.env.KV_REST_API_URL ||= `http://localhost:${FAKE}`;
process.env.KV_REST_API_TOKEN ||= "dev";
process.env.PROF_CODE ||= "123456";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".json": "application/json" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    const name = url.pathname.slice(5).replace(/[^a-z]/g, "");
    const file = path.join(root, "api", name + ".js");
    if (!fs.existsSync(file)) { res.statusCode = 404; return res.end("not found"); }
    let body = ""; for await (const c of req) body += c;
    try { req.body = body ? JSON.parse(body) : undefined; } catch { req.body = body; }
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); return res; };
    const mod = await import(pathToFileURL(file).href);
    return mod.default(req, res);
  }
  let p = url.pathname === "/" ? "/index.html" : url.pathname;
  if (!path.extname(p)) p += ".html";
  const f = path.join(root, "public", p);
  if (!f.startsWith(path.join(root, "public")) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("not found"); }
  res.setHeader("Content-Type", TYPES[path.extname(f)] || "application/octet-stream");
  fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log(`http://localhost:${PORT}  (code prof : ${process.env.PROF_CODE})`));
