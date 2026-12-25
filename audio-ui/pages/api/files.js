export default async function handler(req, res) {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET = "audio" } = process.env;

  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY)
    return res.status(500).json({ error: "Missing SUPABASE_URL or SUPABASE_SECRET_KEY env vars" });

  try {
    const r = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${SUPABASE_BUCKET}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefix: "", limit: 200, offset: 0, sortBy: { column: "created_at", order: "desc" } }),
    });

    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: JSON.stringify(data) });

    const files = data
      .filter((f) => f.name && !f.name.startsWith(".") && f.name.endsWith(".wav"))
      .map((f) => ({ name: f.name, size: f.metadata?.size ?? null, created_at: f.created_at ?? null }));

    res.json(files);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
