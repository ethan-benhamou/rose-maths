// Renvoie tout l'historique de Rose, uniquement avec le code prof.
import { timingSafeEqual } from "node:crypto";
import { kv, KEY, MAX_EVENTS, hasStorage } from "./_kv.js";

function sameCode(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const expected = process.env.PROF_CODE;
  if (!expected) return res.status(503).json({ error: "PROF_CODE manquant" });
  if (!sameCode(req.headers["x-prof-code"], expected)) return res.status(401).json({ error: "Code incorrect" });
  if (!hasStorage()) return res.status(503).json({ error: "Base non configurée" });
  try {
    const raw = await kv(["LRANGE", KEY, -MAX_EVENTS, -1]);
    const events = (raw || []).map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
    return res.status(200).json({ events });
  } catch (e) {
    return res.status(500).json({ error: "Lecture impossible" });
  }
}
