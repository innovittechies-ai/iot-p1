export default async function handler(req, res) {
  if (req.method !== "DELETE") return res.status(405).json({ error: "Method not allowed" });

  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET = "audio" } = process.env;

  // Support single file: /api/delete/filename  OR  bulk: body { files: [...] }
  let filenames = [];
  if (req.query.filename) {
    filenames = [req.query.filename];
  } else {
    try { filenames = JSON.parse(req.body).files; } catch { return res.status(400).json({ error: "Invalid body" }); }
  }

  if (!filenames.length) return res.status(400).json({ error: "No filenames provided" });

  try {
    const r = await fetch(`${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}`, {
      method: "DELETE",
      headers: {
        apikey: SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: filenames }),
    });

    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: JSON.stringify(data) });
    res.json({ success: true, deleted: filenames });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
