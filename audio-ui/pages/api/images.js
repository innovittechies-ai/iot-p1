// GET    /api/images?limit=60  -> newest camera frames with signed view/download URLs
// DELETE /api/images?name=x.jpg -> delete one frame;  DELETE /api/images -> delete all frames
const BUCKET = "images";

export default async function handler(req, res) {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY)
    return res.status(500).json({ error: "Missing SUPABASE_URL or SUPABASE_SECRET_KEY env vars" });

  const base = `${SUPABASE_URL.replace(/\/rest\/v1\/?$/, "")}/storage/v1`;
  const headers = {
    apikey: SUPABASE_SECRET_KEY,
    Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
    "Content-Type": "application/json",
  };

  async function list(limit) {
    const r = await fetch(`${base}/object/list/${BUCKET}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ prefix: "", limit, offset: 0, sortBy: { column: "created_at", order: "desc" } }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || data.error || JSON.stringify(data));
    return data.filter((f) => f.name && /\.(jpe?g)$/i.test(f.name));
  }

  try {
    if (req.method === "GET") {
      const limit = Math.min(parseInt(req.query.limit) || 60, 200);
      const files = await list(limit);
      let signed = [];
      if (files.length) {
        const r = await fetch(`${base}/object/sign/${BUCKET}`, {
          method: "POST",
          headers,
          body: JSON.stringify({ expiresIn: 3600, paths: files.map((f) => f.name) }),
        });
        signed = await r.json();
        if (!r.ok) throw new Error(signed.message || JSON.stringify(signed));
      }
      const urlFor = {};
      signed.forEach((s) => {
        const u = s.signedURL || s.signedUrl;
        if (u) urlFor[s.path] = u.startsWith("http") ? u : `${base}${u}`;
      });
      const out = files
        .filter((f) => urlFor[f.name])
        .map((f) => ({
          name: f.name,
          size: f.metadata?.size ?? null,
          created_at: f.created_at ?? null,
          url: urlFor[f.name],
          downloadUrl: `${urlFor[f.name]}&download=${encodeURIComponent(f.name)}`,
        }));
      return res.json(out);
    }

    if (req.method === "DELETE") {
      const names = req.query.name ? [req.query.name] : (await list(1000)).map((f) => f.name);
      if (!names.length) return res.json({ success: true, deleted: 0 });
      const r = await fetch(`${base}/object/${BUCKET}`, {
        method: "DELETE",
        headers,
        body: JSON.stringify({ prefixes: names }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status).json({ error: data.message || "Delete failed" });
      return res.json({ success: true, deleted: names.length });
    }

    res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
