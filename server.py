"""
ESP32 devices -> Supabase
  POST /upload  raw audio (16 kHz, 16-bit, mono PCM) -> WAV in Storage bucket "audio"
  POST /image   one JPEG frame (ESP32-CAM, ~1 per 5 s)  -> JPEG in Storage bucket "images"
  POST /gps     JSON GPS reading (alias: /api/data)                     -> row in table "gps_data"
                (create the table with supabase_gps.sql)

Render environment variables:
  SUPABASE_URL         https://xxxx.supabase.co
  SUPABASE_SECRET_KEY  (SUPABASE_KEY also works)
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, urlparse
import datetime
import io
import json
import os
import re
import threading
import uuid
import wave

import requests

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
if SUPABASE_URL.endswith("/rest/v1"):
    SUPABASE_URL = SUPABASE_URL[: -len("/rest/v1")]
SUPABASE_KEY = (
    os.environ.get("SUPABASE_KEY")
    or os.environ.get("SUPABASE_SECRET_KEY")
    or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
)
BUCKET = os.environ.get("SUPABASE_BUCKET", "audio")
GPS_TABLE = "gps_data"
IMAGE_BUCKET = "images"
MAX_IMAGE_BYTES = 5 * 1024 * 1024   # reject anything bigger than 5 MB
RATE = 16000
GPS_FIELDS = ("device_id", "latitude", "longitude", "altitude", "speed",
              "heading", "satellites", "hdop", "fix", "recorded_at")


def headers():
    return {"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}"}


def ensure_bucket(bucket=None):
    bucket = bucket or BUCKET
    r = requests.get(f"{SUPABASE_URL}/storage/v1/bucket/{quote(bucket, safe='')}",
                     headers=headers(), timeout=15)
    if r.ok:
        print(f"Bucket '{bucket}' found", flush=True)
        return
    r = requests.post(f"{SUPABASE_URL}/storage/v1/bucket", headers=headers(),
                      json={"id": bucket, "name": bucket, "public": False}, timeout=15)
    print(f"Bucket '{bucket}' created" if r.ok
          else f"Could not create bucket '{bucket}': {r.status_code} {r.text[:200]}", flush=True)


def to_wav(pcm):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm)
    return buf.getvalue()


def upload(pcm, name):
    try:
        r = requests.post(
            f"{SUPABASE_URL}/storage/v1/object/{quote(BUCKET, safe='')}/{quote(name, safe='')}",
            headers={**headers(), "Content-Type": "audio/wav"},
            data=to_wav(pcm), timeout=30)
        print(f"Saved {name} ({len(pcm)} bytes)" if r.ok
              else f"Upload failed: {r.status_code} {r.text[:200]}", flush=True)
    except requests.RequestException as exc:
        print(f"Upload failed: {exc}", flush=True)


def save_image(jpeg, name):
    try:
        r = requests.post(
            f"{SUPABASE_URL}/storage/v1/object/{quote(IMAGE_BUCKET, safe='')}/{quote(name, safe='')}",
            headers={**headers(), "Content-Type": "image/jpeg"},
            data=jpeg, timeout=30)
        print(f"Saved image {name} ({len(jpeg)} bytes)" if r.ok
              else f"Image upload failed: {r.status_code} {r.text[:200]}", flush=True)
    except requests.RequestException as exc:
        print(f"Image upload failed: {exc}", flush=True)


def parse_gps(raw):
    """Validate a GPS JSON payload and return a row dict, or raise ValueError.
    Accepts lat/lon as aliases for latitude/longitude. Unknown keys go to "extra"."""
    try:
        d = json.loads(raw)
    except ValueError:
        raise ValueError("Body must be JSON")
    if not isinstance(d, dict):
        raise ValueError("Body must be a JSON object")
    d = dict(d)
    if "lat" in d:
        d.setdefault("latitude", d.pop("lat"))
    for alias in ("lon", "lng"):
        if alias in d:
            d.setdefault("longitude", d.pop(alias))
    try:
        lat, lon = float(d["latitude"]), float(d["longitude"])
    except (KeyError, TypeError, ValueError):
        raise ValueError("latitude and longitude are required numbers")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("latitude/longitude out of range")
    d["latitude"], d["longitude"] = lat, lon
    row = {k: d[k] for k in GPS_FIELDS if k in d and d[k] is not None}
    row["device_id"] = str(row.get("device_id", "esp32"))[:64]
    extra = {k: v for k, v in d.items() if k not in GPS_FIELDS}
    if extra:
        row["extra"] = extra
    return row


def save_gps(row):
    try:
        r = requests.post(
            f"{SUPABASE_URL}/rest/v1/{quote(GPS_TABLE, safe='')}",
            headers={**headers(), "Content-Type": "application/json", "Prefer": "return=minimal"},
            json=row, timeout=15)
        print(f"GPS saved {row['latitude']},{row['longitude']}" if r.ok
              else f"GPS insert failed: {r.status_code} {r.text[:200]}", flush=True)
    except requests.RequestException as exc:
        print(f"GPS insert failed: {exc}", flush=True)


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, text):
        body = text.encode()
        self.send_response(code)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.reply(200, "Audio server is running")

    def do_HEAD(self):
        self.send_response(200)
        self.end_headers()

    def do_POST(self):
        path = self.path.split("?")[0].rstrip("/")
        if path == "/api/data":      # path the GPS firmware already uses
            path = "/gps"
        if path not in ("/upload", "/gps", "/image"):
            print(f"Unknown route: POST {self.path}", flush=True)
            self.reply(404, "Use POST /upload (audio), /gps (GPS JSON) or /image (JPEG)")
            return
        try:
            length = int(self.headers["Content-Length"])
        except (KeyError, TypeError, ValueError):
            self.reply(400, "Missing Content-Length")
            return
        if path == "/image" and length > MAX_IMAGE_BYTES:
            self.reply(413, "Image too large")
            return
        body = self.rfile.read(length)
        if path == "/image":
            if len(body) < 4 or body[:2] != b"\xff\xd8":
                print(f"Image rejected: not a JPEG ({len(body)} bytes)", flush=True)
                self.reply(400, "Body must be a JPEG image")
                return
            # optional device name: X-Device-Id header or ?device= query, default "cam"
            qs = parse_qs(urlparse(self.path).query)
            dev = self.headers.get("X-Device-Id") or (qs.get("device") or ["cam"])[0]
            dev = re.sub(r"[^A-Za-z0-9_-]", "", dev)[:32] or "cam"
            ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
            name = f"frame_{dev}_{ts}_{uuid.uuid4().hex[:6]}.jpg"
            threading.Thread(target=save_image, args=(body, name), daemon=True).start()
            self.reply(200, "OK")
            return
        if path == "/gps":
            try:
                row = parse_gps(body)
            except ValueError as exc:
                print(f"GPS rejected ({exc}): {body[:300]!r}", flush=True)
                self.reply(400, str(exc))
                return
            threading.Thread(target=save_gps, args=(row,), daemon=True).start()
            self.reply(200, "OK")
            return
        pcm = body
        ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        name = f"clip_{ts}_{uuid.uuid4().hex[:8]}.wav"
        threading.Thread(target=upload, args=(pcm, name), daemon=True).start()
        self.reply(200, "OK")   # reply right away; upload runs in background


if __name__ == "__main__":
    missing = [n for n, v in (("SUPABASE_URL", SUPABASE_URL), ("SUPABASE_SECRET_KEY", SUPABASE_KEY)) if not v]
    if missing:
        raise RuntimeError(f"Missing environment variables: {', '.join(missing)}")
    for b in (BUCKET, IMAGE_BUCKET):
        try:
            ensure_bucket(b)
        except requests.RequestException as exc:
            print(f"Bucket check failed for '{b}': {exc}", flush=True)
    port = int(os.environ.get("PORT", "8000"))
    print(f"Device server (audio + GPS + camera) running on port {port}...", flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()