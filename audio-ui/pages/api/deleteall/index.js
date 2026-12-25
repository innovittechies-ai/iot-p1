export default async function handler(req, res) {
  if (req.method !== "DELETE") return res.status(405).json({ error: "Method not allowed" });

  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET = "audio" } = process.env;

  try {
    // First list all files
    const listRes = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${SUPABASE_BUCKET}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefix: "", limit: 1000, offset: 0 }),
    });

    const files = await listRes.json();
    if (!listRes.ok) return res.status(listRes.status).json({ error: JSON.stringify(files) });

    const names = files
      .filter((f) => f.name && f.name !== ".emptyFolderPlaceholder")
      .map((f) => f.name);

    if (!names.length) return res.json({ success: true, deleted: 0 });

    const delRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}`, {
      method: "DELETE",
      headers: {
        apikey: SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: names }),
    });

    const delData = await delRes.json();
    if (!delRes.ok) return res.status(delRes.status).json({ error: JSON.stringify(delData) });

    res.json({ success: true, deleted: names.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
