from http.server import BaseHTTPRequestHandler, HTTPServer
import wave, datetime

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

print("Server running on port 8000...")
HTTPServer(('0.0.0.0', 8000), Handler).serve_forever()