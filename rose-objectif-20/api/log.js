// Reçoit les réponses et le journal d'erreurs envoyés par le site de Rose.
import { kv, KEY, MAX_EVENTS, hasStorage } from "./_kv.js";

const KINDS = new Set(["answer", "journal", "session"]);
const clip = (v, n) => (typeof v === "string" ? v.slice(0, n) : v);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST uniquement" });
  if (!hasStorage()) return res.status(503).json({ error: "Base non configurée" });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const events = Array.isArray(body?.events) ? body.events.slice(0, 100) : [];
  const device = clip(String(body?.device || ""), 40);
  const clean = events
    .filter((e) => e && KINDS.has(e.kind))
    .map((e) => {
      const o = {};
      for (const [k, v] of Object.entries(e)) {
        if (["string", "number", "boolean"].includes(typeof v) || v === null) o[k] = clip(v, 600);
      }
      o.device = device;
      o.t = Number(e.t) || Date.now();
      return JSON.stringify(o);
    });
  if (!clean.length) return res.status(200).json({ saved: 0 });
  try {
    await kv(["RPUSH", KEY, ...clean]);
    await kv(["LTRIM", KEY, -MAX_EVENTS, -1]);
    return res.status(200).json({ saved: clean.length });
  } catch (e) {
    return res.status(500).json({ error: "Écriture impossible" });
  }
}
