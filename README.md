# iot-p1

## Supabase Storage

Create a private Supabase Storage bucket named `audio`. In Render, add these environment variables:

- `SUPABASE_URL`: the Supabase project URL
- `SUPABASE_SECRET_KEY`: the project's secret API key; keep it only in Render's environment settings
- `SUPABASE_BUCKET`: `audio` (optional; this is the default)

Start the service with `python server.py`. Each POST request is wrapped as a mono, 16 kHz, 16-bit WAV file and uploaded to the bucket. Do not expose the secret key in client-side code.

## GPS data

Run `supabase_gps.sql` once in the Supabase SQL editor to create the `gps_data` table (optional env `SUPABASE_GPS_TABLE` to rename it; set it in the UI deployment too).

`server.py` routes by path:

- `POST /upload` – raw PCM audio → WAV in the `audio` bucket
- `POST /gps` – JSON → row in `gps_data`, e.g.
  `{"device_id":"esp32-1","latitude":28.6139,"longitude":77.2090,"altitude":216,"speed":0.4,"satellites":8}`
  (`lat`/`lon` also accepted; unknown keys are stored in `extra`)

Test: `curl -X POST localhost:8000/gps -d '{"latitude":28.61,"longitude":77.20}'`

The web UI has a sidebar with **Recordings** and **GPS Data** tabs.
