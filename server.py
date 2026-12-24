from datetime import datetime, timedelta, timezone

from flask import Flask, request

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2048
IST = timezone(timedelta(hours=5, minutes=30))


@app.post("/api/data")
def receive():
    line = " ".join(request.get_data(as_text=True).split())  # keep it on one line
    print(datetime.now(IST).strftime("%H:%M:%S"), line, flush=True)  # shows in Render Logs
    return "ok"


@app.get("/")
def home():
    return "Server is running. Watch the Logs tab in Render."
