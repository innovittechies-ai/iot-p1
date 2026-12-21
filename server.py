"""
Voice -> Text server
ESP32 POSTs raw audio (16 kHz, 16-bit, mono PCM) to /transcribe.
Supports both Content-Length and chunked uploads (any recording length).
Server converts it to WAV, sends it to Groq Whisper, and replies with plain text.
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import array
import io
import math
import os
import wave

import requests

GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions"
GROQ_MODEL = os.environ.get("GROQ_MODEL", "whisper-large-v3-turbo")
SAMPLE_RATE = 16000
SILENCE_LEVEL = int(os.environ.get("SILENCE_LEVEL", "300"))  # raise if noise is transcribed


def pcm_to_wav(pcm):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(pcm)
    return buf.getvalue()


def loudness(pcm):
    samples = array.array("h")
    samples.frombytes(pcm[: len(pcm) - (len(pcm) % 2)])
    if not samples:
        return 0
    return int(math.sqrt(sum(s * s for s in samples) / len(samples)))


def transcribe(wav_bytes):
    r = requests.post(
        GROQ_URL,
        headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
        files={"file": ("audio.wav", wav_bytes, "audio/wav")},
        data={"model": GROQ_MODEL, "response_format": "json"},
        timeout=30,
    )
    if not r.ok:
        raise RuntimeError(f"Groq error {r.status_code}: {r.text[:200]}")
    return r.json().get("text", "").strip()


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, text):
        body = text.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body(self):
        if "chunked" in self.headers.get("Transfer-Encoding", "").lower():
            data = bytearray()
            while True:
                size_line = self.rfile.readline().strip()
                size = int(size_line.split(b";")[0], 16)
                if size == 0:
                    self.rfile.readline()  # final CRLF
                    break
                data += self.rfile.read(size)
                self.rfile.readline()      # CRLF after each chunk
            return bytes(data)
        return self.rfile.read(int(self.headers["Content-Length"]))

    def do_GET(self):
        self.reply(200, "Voice-to-text server is running")

    def do_HEAD(self):
        self.send_response(200)
        self.end_headers()

    def do_POST(self):
        if self.path != "/transcribe":
            self.reply(404, "Use POST /transcribe")
            return
        try:
            pcm = self.read_body()
        except (KeyError, TypeError, ValueError):
            self.reply(400, "ERROR: bad upload")
            return
        n = len(pcm)
        if n < SAMPLE_RATE:  # less than 0.5 s
            self.reply(200, "(too short)")
            return

        level = loudness(pcm)
        print(f"Received {n} bytes, loudness {level}", flush=True)
        if level < SILENCE_LEVEL:
            self.reply(200, "(silence)")
            return

        try:
            text = transcribe(pcm_to_wav(pcm)) or "(no speech detected)"
        except Exception as exc:
            print(f"Transcription failed: {exc}", flush=True)
            self.reply(200, "ERROR: transcription failed")
            return

        print(f"Text: {text}", flush=True)
        self.reply(200, text)


if __name__ == "__main__":
    if not GROQ_API_KEY:
        raise RuntimeError("Missing environment variable: GROQ_API_KEY")
    port = int(os.environ.get("PORT", "8000"))
    print(f"Voice-to-text server running on port {port}...", flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()