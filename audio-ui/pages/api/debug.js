export default async function handler(req, res) {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET = "audio" } = process.env;

  // Step 1: list files
  const listRes = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${SUPABASE_BUCKET}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prefix: "", limit: 5, offset: 0 }),
  });
  const listData = await listRes.json();
  const firstName = listData[0]?.name;

  if (!firstName) return res.json({ error: "No files found", listData });

  // Step 2: try signed URL
  const signRes = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/${SUPABASE_BUCKET}/${firstName}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ expiresIn: 300 }),
  });
  const signData = await signRes.json();

  // Step 3: try public URL
  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${firstName}`;

  res.json({
    filename: firstName,
    signStatus: signRes.status,
    signData,
    publicUrl,
    SUPABASE_URL,
    SUPABASE_BUCKET,
  });
}
