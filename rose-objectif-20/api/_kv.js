// Petit client pour l'API REST d'Upstash Redis (variables ajoutées par Vercel quand on branche la base).
const URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const KEY = process.env.STUDENT_KEY || "rose:events";
export const MAX_EVENTS = 20000;
export const hasStorage = () => Boolean(URL && TOKEN);

export async function kv(command) {
  const r = await fetch(URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || `Upstash ${r.status}`);
  return j.result;
}
