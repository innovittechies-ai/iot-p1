from http.server import BaseHTTPRequestHandler, HTTPServer
import datetime
import os
import wave

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        n = int(self.headers['Content-Length'])
        data = self.rfile.read(n)
        name = datetime.datetime.now().strftime("clip_%H%M%S.wav")
        with wave.open(name, 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(16000)
            w.writeframes(data)
        print("Saved", name, n, "bytes")
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"OK")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    print(f"Server running on port {port}...")
    HTTPServer(("0.0.0.0", port), Handler).serve_forever()