export default async function handler(req, res) {
  const { filename } = req.query;
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET = "audio" } = process.env;

  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY)
    return res.status(500).json({ error: "Missing env vars" });

  try {
    const r = await fetch(
      `${SUPABASE_URL}/storage/v1/object/sign/${SUPABASE_BUCKET}/${filename}`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 300 }),
      }
    );

    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: JSON.stringify(data) });

    // signedURL is a relative path like /object/sign/audio/filename?token=...
    // must prepend SUPABASE_URL + /storage/v1
    const signed = data.signedUrl || data.signedURL;
    if (!signed) return res.status(500).json({ error: "No signed URL", raw: data });

    const url = signed.startsWith("http")
      ? signed
      : `${SUPABASE_URL}/storage/v1${signed}`;

    res.json({ url });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
