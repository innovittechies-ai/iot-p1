from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import datetime
import threading
import io
import os
from urllib.parse import quote
import uuid
import wave

import requests

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
# Accepts whichever name you used in Render
SUPABASE_SECRET_KEY = (
    os.environ.get("SUPABASE_KEY")
    or os.environ.get("SUPABASE_SECRET_KEY")
    or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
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
        raise RuntimeError(
            f"Supabase upload failed with status {response.status_code}: {response.text[:200]}"
        )
    return object_name


def ensure_bucket():
    """Create the private bucket if it doesn't exist yet."""
    headers = {
        "apikey": SUPABASE_SECRET_KEY,
        "Authorization": f"Bearer {SUPABASE_SECRET_KEY}",
    }
    r = requests.get(
        f"{SUPABASE_URL}/storage/v1/bucket/{quote(SUPABASE_BUCKET, safe='')}",
        headers=headers,
        timeout=15,
    )
    if r.ok:
        print(f"Bucket '{SUPABASE_BUCKET}' found", flush=True)
        return
    r = requests.post(
        f"{SUPABASE_URL}/storage/v1/bucket",
        headers=headers,
        json={"id": SUPABASE_BUCKET, "name": SUPABASE_BUCKET, "public": False},
        timeout=15,
    )
    if r.ok:
        print(f"Bucket '{SUPABASE_BUCKET}' created", flush=True)
    else:
        print(f"Could not create bucket: {r.status_code} {r.text[:200]}", flush=True)


def background_upload(wav_bytes, n):
    try:
        name = upload_audio(wav_bytes)
        print("Saved", name, n, "bytes to Supabase Storage", flush=True)
    except (requests.RequestException, RuntimeError) as exc:
        print(f"Audio upload failed: {exc}", flush=True)


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        # Health check: open the URL in a browser to see this
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.end_headers()
        self.wfile.write(b"Server is running")

    def do_HEAD(self):
        self.send_response(200)
        self.end_headers()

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
        except (KeyError, TypeError, ValueError):
            self.send_error(400, "Invalid Content-Length")
            return
        # Reply to the ESP32 right away; upload to Supabase in the background
        threading.Thread(
            target=background_upload, args=(audio_buffer.getvalue(), n), daemon=True
        ).start()
        self.send_response(200)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"OK")


if __name__ == "__main__":
    missing = [
        name
        for name, value in (
            ("SUPABASE_URL", SUPABASE_URL),
            ("SUPABASE_KEY", SUPABASE_SECRET_KEY),
        )
        if not value
    ]
    if missing:
        raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")
    try:
        ensure_bucket()
    except requests.RequestException as exc:
        print(f"Bucket check failed: {exc}", flush=True)
    port = int(os.environ.get("PORT", "8000"))
    print(f"Server running on port {port}...", flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()