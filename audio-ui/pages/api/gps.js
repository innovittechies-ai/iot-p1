// GET    /api/gps?limit=200  -> latest GPS rows
// DELETE /api/gps            -> delete all rows
// DELETE /api/gps?id=123     -> delete one row
export default async function handler(req, res) {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_GPS_TABLE = "gps_data" } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY)
    return res.status(500).json({ error: "Missing SUPABASE_URL or SUPABASE_SECRET_KEY env vars" });

  const base = `${SUPABASE_URL.replace(/\/rest\/v1\/?$/, "")}/rest/v1/${SUPABASE_GPS_TABLE}`;
  const headers = { apikey: SUPABASE_SECRET_KEY, Authorization: `Bearer ${SUPABASE_SECRET_KEY}` };

  try {
    if (req.method === "GET") {
      const limit = Math.min(parseInt(req.query.limit) || 200, 1000);
      const r = await fetch(`${base}?select=*&order=created_at.desc&limit=${limit}`, { headers });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.message || JSON.stringify(data) });
      return res.json(data);
    }
    if (req.method === "DELETE") {
      const id = req.query.id;
      const filter = id ? `id=eq.${encodeURIComponent(id)}` : "id=gte.0";
      const r = await fetch(`${base}?${filter}`, { method: "DELETE", headers });
      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        return res.status(r.status).json({ error: data.message || "Delete failed" });
      }
      return res.json({ success: true });
    }
    res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
