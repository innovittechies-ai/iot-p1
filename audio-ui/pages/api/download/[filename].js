export default async function handler(req, res) {
  const { filename } = req.query;
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET = "audio" } = process.env;

  const r = await fetch(
    `${SUPABASE_URL}/storage/v1/object/sign/${SUPABASE_BUCKET}/${encodeURIComponent(filename)}`,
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

  const signed = data.signedUrl || data.signedURL;
  if (!signed) return res.status(500).json({ error: "No signed URL in response", data });

  // Supabase returns a relative path like /storage/v1/object/sign/...
  const url = signed.startsWith("http") ? signed : `${SUPABASE_URL}${signed}`;
  res.json({ url });
}
