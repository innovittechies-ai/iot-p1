import { useEffect, useState } from "react";

export default function Home() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");
  const [deleting, setDeleting] = useState("");
  const [playing, setPlaying] = useState(null);
  const [audio, setAudio] = useState(null);

  useEffect(() => {
    fetch("/api/files")
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setFiles(data);
      })
      .catch(() => setError("Failed to load files"))
      .finally(() => setLoading(false));
  }, []);

  async function getSignedUrl(name) {
    const r = await fetch(`/api/download/${encodeURIComponent(name)}`);
    const { url, error } = await r.json();
    if (error) throw new Error(error);
    return url;
  }

  async function handleDownload(name) {
    setDownloading(name);
    try {
      const url = await getSignedUrl(name);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
    } catch (e) {
      alert("Download failed: " + e.message);
    } finally {
      setDownloading("");
    }
  }

  async function handleDelete(name) {
    if (!confirm(`Delete ${name}?`)) return;
    setDeleting(name);
    try {
      const r = await fetch(`/api/delete/${encodeURIComponent(name)}`, { method: "DELETE" });
      const data = await r.json();
      if (data.error) return alert("Delete failed: " + data.error);
      setFiles((prev) => prev.filter((f) => f.name !== name));
    } catch (e) {
      alert("Delete failed: " + e.message);
    } finally {
      setDeleting("");
    }
  }

  async function handlePlay(name) {
    if (playing === name) {
      audio?.pause();
      setPlaying(null);
      setAudio(null);
      return;
    }
    if (audio) { audio.pause(); setAudio(null); }
    try {
      const url = await getSignedUrl(name);
      const a = new Audio(url);
      a.play();
      a.onended = () => { setPlaying(null); setAudio(null); };
      setAudio(a);
      setPlaying(name);
    } catch (e) {
      alert("Playback failed: " + e.message);
    }
  }

  function formatSize(bytes) {
    if (!bytes) return "—";
    return bytes < 1024 * 1024
      ? (bytes / 1024).toFixed(1) + " KB"
      : (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
      " · " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #060818; font-family: 'Inter', sans-serif; }

        .page {
          min-height: 100vh;
          background: radial-gradient(ellipse at 20% 20%, #1a1040 0%, #060818 50%, #0a0f2e 100%);
          padding: 48px 16px;
        }

        .header {
          text-align: center;
          margin-bottom: 48px;
        }

        .badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: rgba(99,102,241,0.15);
          border: 1px solid rgba(99,102,241,0.3);
          color: #a5b4fc;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          padding: 6px 14px;
          border-radius: 100px;
          margin-bottom: 20px;
        }

        .title {
          font-size: clamp(32px, 5vw, 52px);
          font-weight: 700;
          background: linear-gradient(135deg, #e0e7ff 0%, #a5b4fc 50%, #818cf8 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          line-height: 1.15;
          margin-bottom: 12px;
        }

        .subtitle {
          color: #64748b;
          font-size: 16px;
        }

        .container {
          max-width: 860px;
          margin: 0 auto;
        }

        .stats-row {
          display: flex;
          gap: 16px;
          margin-bottom: 28px;
          flex-wrap: wrap;
        }

        .stat {
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 12px;
          padding: 16px 24px;
          flex: 1;
          min-width: 140px;
        }

        .stat-label { color: #475569; font-size: 12px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
        .stat-value { color: #e2e8f0; font-size: 24px; font-weight: 700; }

        .card {
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 20px;
          overflow: hidden;
          backdrop-filter: blur(12px);
        }

        .card-header {
          padding: 20px 28px;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .card-title { color: #94a3b8; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; }

        .refresh-btn {
          background: none;
          border: 1px solid rgba(255,255,255,0.1);
          color: #64748b;
          border-radius: 8px;
          padding: 6px 14px;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s;
          font-family: 'Inter', sans-serif;
        }
        .refresh-btn:hover { border-color: #6366f1; color: #a5b4fc; }

        .file-row {
          display: flex;
          align-items: center;
          padding: 18px 28px;
          border-bottom: 1px solid rgba(255,255,255,0.04);
          gap: 16px;
          transition: background 0.15s;
        }
        .file-row:last-child { border-bottom: none; }
        .file-row:hover { background: rgba(255,255,255,0.03); }

        .file-icon {
          width: 42px;
          height: 42px;
          border-radius: 12px;
          background: linear-gradient(135deg, #4f46e5, #7c3aed);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          flex-shrink: 0;
          box-shadow: 0 4px 12px rgba(99,102,241,0.3);
        }

        .file-icon.playing {
          background: linear-gradient(135deg, #059669, #10b981);
          box-shadow: 0 4px 12px rgba(16,185,129,0.4);
          animation: pulse 1.5s infinite;
        }

        @keyframes pulse {
          0%, 100% { box-shadow: 0 4px 12px rgba(16,185,129,0.4); }
          50% { box-shadow: 0 4px 24px rgba(16,185,129,0.7); }
        }

        .file-info { flex: 1; min-width: 0; }
        .file-name {
          color: #e2e8f0;
          font-size: 14px;
          font-weight: 500;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-bottom: 4px;
        }
        .file-meta { color: #475569; font-size: 12px; display: flex; gap: 12px; flex-wrap: wrap; }
        .file-meta span { display: flex; align-items: center; gap: 4px; }

        .actions { display: flex; gap: 8px; flex-shrink: 0; }

        .btn-play {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid rgba(16,185,129,0.3);
          background: rgba(16,185,129,0.1);
          color: #10b981;
          font-size: 14px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .btn-play:hover { background: rgba(16,185,129,0.2); border-color: #10b981; }
        .btn-play.active { background: rgba(16,185,129,0.25); border-color: #10b981; }

        .btn-download {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 0 16px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid rgba(99,102,241,0.3);
          background: rgba(99,102,241,0.1);
          color: #a5b4fc;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          font-family: 'Inter', sans-serif;
          white-space: nowrap;
        }
        .btn-download:hover { background: rgba(99,102,241,0.2); border-color: #6366f1; color: #e0e7ff; }
        .btn-download:disabled { opacity: 0.5; cursor: not-allowed; }

        .btn-delete {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid rgba(239,68,68,0.3);
          background: rgba(239,68,68,0.1);
          color: #f87171;
          font-size: 15px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .btn-delete:hover { background: rgba(239,68,68,0.25); border-color: #ef4444; }
        .btn-delete:disabled { opacity: 0.4; cursor: not-allowed; }

        .empty {
          text-align: center;
          padding: 64px 24px;
          color: #334155;
        }
        .empty-icon { font-size: 48px; margin-bottom: 16px; }
        .empty-text { font-size: 16px; font-weight: 500; color: #475569; margin-bottom: 8px; }
        .empty-sub { font-size: 14px; color: #334155; }

        .error {
          text-align: center;
          padding: 48px 24px;
          color: #f87171;
        }

        .loading {
          text-align: center;
          padding: 64px 24px;
        }
        .spinner {
          width: 36px;
          height: 36px;
          border: 3px solid rgba(99,102,241,0.2);
          border-top-color: #6366f1;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
          margin: 0 auto 16px;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .loading-text { color: #475569; font-size: 14px; }

        .now-playing-bar {
          position: fixed;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(16,185,129,0.15);
          border: 1px solid rgba(16,185,129,0.4);
          backdrop-filter: blur(16px);
          border-radius: 100px;
          padding: 10px 20px;
          display: flex;
          align-items: center;
          gap: 10px;
          color: #10b981;
          font-size: 13px;
          font-weight: 500;
          white-space: nowrap;
          max-width: 90vw;
          overflow: hidden;
          text-overflow: ellipsis;
          box-shadow: 0 8px 32px rgba(0,0,0,0.4);
          animation: slideUp 0.3s ease;
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateX(-50%) translateY(16px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
        .eq { display: flex; gap: 3px; align-items: flex-end; height: 16px; }
        .eq span {
          width: 3px;
          background: #10b981;
          border-radius: 2px;
          animation: eq 0.6s ease-in-out infinite alternate;
        }
        .eq span:nth-child(1) { height: 6px; animation-delay: 0s; }
        .eq span:nth-child(2) { height: 14px; animation-delay: 0.15s; }
        .eq span:nth-child(3) { height: 10px; animation-delay: 0.3s; }
        .eq span:nth-child(4) { height: 16px; animation-delay: 0.1s; }
        @keyframes eq {
          from { transform: scaleY(0.4); }
          to { transform: scaleY(1); }
        }
      `}</style>

      <div className="page">
        <div className="header">
          <div className="badge">🎙 ESP32 Recorder</div>
          <h1 className="title">Audio Recordings</h1>
          <p className="subtitle">All clips captured from your IoT device</p>
        </div>

        <div className="container">
          {!loading && !error && (
            <div className="stats-row">
              <div className="stat">
                <div className="stat-label">Total Files</div>
                <div className="stat-value">{files.length}</div>
              </div>
              <div className="stat">
                <div className="stat-label">Total Size</div>
                <div className="stat-value">
                  {files.reduce((a, f) => a + (f.size || 0), 0) === 0
                    ? "—"
                    : (files.reduce((a, f) => a + (f.size || 0), 0) / (1024 * 1024)).toFixed(1) + " MB"}
                </div>
              </div>
              <div className="stat">
                <div className="stat-label">Latest</div>
                <div className="stat-value" style={{ fontSize: 14, paddingTop: 4 }}>
                  {files[0] ? new Date(files[0].created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"}
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <span className="card-title">📁 Files</span>
              <button className="refresh-btn" onClick={() => window.location.reload()}>↻ Refresh</button>
            </div>

            {loading && (
              <div className="loading">
                <div className="spinner" />
                <div className="loading-text">Fetching recordings...</div>
              </div>
            )}

            {error && <div className="error">⚠️ {error}</div>}

            {!loading && !error && files.length === 0 && (
              <div className="empty">
                <div className="empty-icon">🎙</div>
                <div className="empty-text">No recordings yet</div>
                <div className="empty-sub">Files will appear here once your ESP32 starts uploading</div>
              </div>
            )}

            {files.map((f) => (
              <div className="file-row" key={f.name}>
                <div className={`file-icon ${playing === f.name ? "playing" : ""}`}>
                  {playing === f.name ? "🔊" : "🎵"}
                </div>
                <div className="file-info">
                  <div className="file-name">{f.name}</div>
                  <div className="file-meta">
                    <span>📅 {f.created_at ? new Date(f.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}</span>
                    <span>💾 {f.size ? (f.size / 1024).toFixed(1) + " KB" : "—"}</span>
                  </div>
                </div>
                <div className="actions">
                  <button
                    className={`btn-play ${playing === f.name ? "active" : ""}`}
                    onClick={() => handlePlay(f.name)}
                    title={playing === f.name ? "Stop" : "Play"}
                  >
                    {playing === f.name ? "⏹" : "▶"}
                  </button>
                  <button
                    className="btn-download"
                    disabled={downloading === f.name}
                    onClick={() => handleDownload(f.name)}
                  >
                    {downloading === f.name ? "⏳..." : "⬇ Download"}
                  </button>
                  <button
                    className="btn-delete"
                    disabled={deleting === f.name}
                    onClick={() => handleDelete(f.name)}
                    title="Delete"
                  >
                    {deleting === f.name ? "⏳" : "🗑"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {playing && (
        <div className="now-playing-bar">
          <div className="eq">
            <span /><span /><span /><span />
          </div>
          Now Playing: {playing}
        </div>
      )}
    </>
  );
}
