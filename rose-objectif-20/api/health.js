import { hasStorage } from "./_kv.js";
export default function handler(req, res) {
  res.status(200).json({ storage: hasStorage(), profCode: Boolean(process.env.PROF_CODE) });
}
