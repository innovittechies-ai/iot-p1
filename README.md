# iot-p1

## Supabase Storage

Create a private Supabase Storage bucket named `audio`. In Render, add these environment variables:

- `SUPABASE_URL`: the Supabase project URL
- `SUPABASE_SECRET_KEY`: the project's secret API key; keep it only in Render's environment settings
- `SUPABASE_BUCKET`: `audio` (optional; this is the default)

Start the service with `python server.py`. Each POST request is wrapped as a mono, 16 kHz, 16-bit WAV file and uploaded to the bucket. Do not expose the secret key in client-side code.
