from http.server import BaseHTTPRequestHandler, HTTPServer
import datetime
import io
import os
from urllib.parse import quote
import uuid
import wave

import requests

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_SECRET_KEY = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get(
    "SUPABASE_SERVICE_ROLE_KEY", ""
)
SUPABASE_BUCKET = os.environ.get("SUPABASE_BUCKET", "audio")


def upload_audio(audio_data):
    timestamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    object_name = f"clip_{timestamp}_{uuid.uuid4().hex}.wav"
    bucket = quote(SUPABASE_BUCKET, safe="")
    object_path = quote(object_name, safe="")
    response = requests.post(
        f"{SUPABASE_URL}/storage/v1/object/{bucket}/{object_path}",
        headers={
            "apikey": SUPABASE_SECRET_KEY,
            "Authorization": f"Bearer {SUPABASE_SECRET_KEY}",
            "Content-Type": "audio/wav",
        },
        data=audio_data,
        timeout=30,
    )
    if not response.ok:
        raise RuntimeError(f"Supabase upload failed with status {response.status_code}")
    return object_name


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            n = int(self.headers["Content-Length"])
            if n <= 0:
                raise ValueError("Content-Length must be positive")
            data = self.rfile.read(n)
            audio_buffer = io.BytesIO()
            with wave.open(audio_buffer, "wb") as w:
                w.setnchannels(1)
                w.setsampwidth(2)
                w.setframerate(16000)
                w.writeframes(data)
            name = upload_audio(audio_buffer.getvalue())
        except (KeyError, ValueError):
            self.send_error(400, "Invalid Content-Length")
            return
        except (requests.RequestException, RuntimeError) as exc:
            print(f"Audio upload failed: {exc}")
            self.send_error(502, "Audio storage upload failed")
            return
        print("Saved", name, n, "bytes to Supabase Storage")
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"OK")

if __name__ == "__main__":
    missing = [
        name
        for name, value in (
            ("SUPABASE_URL", SUPABASE_URL),
            ("SUPABASE_SECRET_KEY", SUPABASE_SECRET_KEY),
        )
        if not value
    ]
    if missing:
        raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")
    port = int(os.environ.get("PORT", "8000"))
    print(f"Server running on port {port}...")
    HTTPServer(("0.0.0.0", port), Handler).serve_forever()