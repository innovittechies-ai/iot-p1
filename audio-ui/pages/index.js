import { useEffect, useRef, useState } from "react";
import GpsTable from "../components/GpsTable";
import CameraGallery from "../components/CameraGallery";

export default function Home() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");
  const [deleting, setDeleting] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);
  const [playing, setPlaying] = useState("");
  const [tab, setTab] = useState("audio");
  const audioRef = useRef(null);

  function loadFiles() {
    setLoading(true);
    setError("");
    fetch("/api/files")
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setFiles(data);
      })
      .catch(() => setError("Failed to fetch files. Check your env vars."))
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadFiles(); }, []);

  async function getSignedUrl(name) {
    // Pass filename as-is in the path — no encodeURIComponent to avoid double encoding
    const r = await fetch(`/api/download/${name}`);
    const data = await r.json();
    if (!r.ok || data.error) throw new Error(data.error || "Failed to get URL");
    return data.url;
  }

  async function handlePlay(name) {
    // Stop current
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (playing === name) { setPlaying(""); return; }

    setPlaying(name);
    try {
      const url = await getSignedUrl(name);
      const a = new Audio(url);
      audioRef.current = a;
      a.onended = () => { setPlaying(""); audioRef.current = null; };
      a.onerror = () => { setPlaying(""); audioRef.current = null; alert("Playback error. Try downloading instead."); };
      await a.play();
    } catch (e) {
      setPlaying("");
      alert("Play failed: " + e.message);
    }
  }

  async function handleDownload(name) {
    setDownloading(name);
    try {
      const url = await getSignedUrl(name);
      // Fetch the blob so browser triggers a real download with filename
      const res = await fetch(url);
      if (!res.ok) throw new Error("Fetch failed: " + res.status);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (e) {
      alert("Download failed: " + e.message);
    } finally {
      setDownloading("");
    }
  }

  async function handleDelete(name) {
    if (!confirm(`Delete "${name}"?`)) return;
    setDeleting(name);
    if (playing === name) { audioRef.current?.pause(); audioRef.current = null; setPlaying(""); }
    try {
      const r = await fetch(`/api/delete/${name}`, { method: "DELETE" });
      const data = await r.json();
      if (!r.ok || data.error) throw new Error(data.error);
      setFiles((prev) => prev.filter((f) => f.name !== name));
    } catch (e) {
      alert("Delete failed: " + e.message);
    } finally {
      setDeleting("");
    }
  }

  async function handleDeleteAll() {
    if (!confirm(`Delete ALL ${files.length} recordings? This cannot be undone.`)) return;
    setDeletingAll(true);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; setPlaying(""); }
    try {
      const r = await fetch("/api/deleteall", { method: "DELETE" });
      const data = await r.json();
      if (!r.ok || data.error) throw new Error(data.error);
      setFiles([]);
    } catch (e) {
      alert("Delete all failed: " + e.message);
    } finally {
      setDeletingAll(false);
    }
  }

  const totalSize = files.reduce((a, f) => a + (f.size || 0), 0);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #060818; font-family: 'Inter', sans-serif; }

        .page {
          min-height: 100vh;
          background: radial-gradient(ellipse at 20% 20%, #1a1040 0%, #060818 50%, #0a0f2e 100%);
          padding: 48px 16px 100px 236px;
        }
        .sidebar {
          position: fixed; top: 0; left: 0; bottom: 0; width: 220px; z-index: 10;
          background: rgba(6,8,24,0.8); border-right: 1px solid rgba(255,255,255,0.07);
          backdrop-filter: blur(12px); padding: 24px 12px; display: flex; flex-direction: column; gap: 6px;
        }
        .side-brand { color: #a5b4fc; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; padding: 0 12px 16px; }
        .side-tab {
          background: none; border: 1px solid transparent; border-radius: 10px; padding: 10px 12px;
          color: #64748b; font: 600 14px 'Inter', sans-serif; text-align: left; cursor: pointer; transition: all 0.2s;
        }
        .side-tab:hover { color: #e2e8f0; background: rgba(255,255,255,0.04); }
        .side-tab.active { color: #e0e7ff; background: rgba(99,102,241,0.15); border-color: rgba(99,102,241,0.3); }
        @media (max-width: 700px) {
          .page { padding: 72px 16px 100px; }
          .sidebar { bottom: auto; width: 100%; flex-direction: row; padding: 12px; border-right: none; border-bottom: 1px solid rgba(255,255,255,0.07); }
          .side-brand { display: none; }
        }
        .header { text-align: center; margin-bottom: 48px; }
        .badge {
          display: inline-flex; align-items: center; gap: 6px;
          background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3);
          color: #a5b4fc; font-size: 12px; font-weight: 600; letter-spacing: 0.08em;
          text-transform: uppercase; padding: 6px 14px; border-radius: 100px; margin-bottom: 20px;
        }
        .title {
          font-size: clamp(32px, 5vw, 52px); font-weight: 700;
          background: linear-gradient(135deg, #e0e7ff 0%, #a5b4fc 50%, #818cf8 100%);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent;
          background-clip: text; line-height: 1.15; margin-bottom: 12px;
        }
        .subtitle { color: #64748b; font-size: 16px; }
        .container { max-width: 900px; margin: 0 auto; }

        .stats-row { display: flex; gap: 16px; margin-bottom: 28px; flex-wrap: wrap; }
        .stat {
          background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07);
          border-radius: 12px; padding: 16px 24px; flex: 1; min-width: 130px;
        }
        .stat-label { color: #475569; font-size: 12px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
        .stat-value { color: #e2e8f0; font-size: 22px; font-weight: 700; }

        .card {
          background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07);
          border-radius: 20px; overflow: hidden; backdrop-filter: blur(12px);
        }
        .card-header {
          padding: 18px 24px; border-bottom: 1px solid rgba(255,255,255,0.06);
          display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
        }
        .card-title { color: #94a3b8; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; }
        .header-actions { display: flex; gap: 8px; }

        .btn-sm {
          border-radius: 8px; padding: 6px 14px; font-size: 12px; font-weight: 600;
          cursor: pointer; font-family: 'Inter', sans-serif; transition: all 0.2s; border: 1px solid;
        }
        .btn-refresh { background: none; border-color: rgba(255,255,255,0.1); color: #64748b; }
        .btn-refresh:hover { border-color: #6366f1; color: #a5b4fc; }
        .btn-delete-all { background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.3); color: #f87171; }
        .btn-delete-all:hover { background: rgba(239,68,68,0.2); border-color: #ef4444; }
        .btn-delete-all:disabled { opacity: 0.4; cursor: not-allowed; }

        .file-row {
          display: flex; align-items: center; padding: 16px 24px;
          border-bottom: 1px solid rgba(255,255,255,0.04); gap: 14px; transition: background 0.15s;
        }
        .file-row:last-child { border-bottom: none; }
        .file-row:hover { background: rgba(255,255,255,0.025); }

        .file-icon {
          width: 40px; height: 40px; border-radius: 12px; flex-shrink: 0;
          background: linear-gradient(135deg, #4f46e5, #7c3aed);
          display: flex; align-items: center; justify-content: center; font-size: 17px;
          box-shadow: 0 4px 12px rgba(99,102,241,0.3); transition: all 0.3s;
        }
        .file-icon.playing {
          background: linear-gradient(135deg, #059669, #10b981);
          box-shadow: 0 4px 16px rgba(16,185,129,0.5);
          animation: pulse 1.5s infinite;
        }
        @keyframes pulse {
          0%,100% { box-shadow: 0 4px 12px rgba(16,185,129,0.4); }
          50% { box-shadow: 0 4px 28px rgba(16,185,129,0.8); }
        }

        .file-info { flex: 1; min-width: 0; }
        .file-name {
          color: #e2e8f0; font-size: 14px; font-weight: 500;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 4px;
        }
        .file-meta { color: #475569; font-size: 12px; display: flex; gap: 12px; flex-wrap: wrap; }

        .actions { display: flex; gap: 8px; flex-shrink: 0; }

        .btn-icon {
          width: 36px; height: 36px; border-radius: 10px; border: 1px solid;
          font-size: 14px; cursor: pointer; display: flex; align-items: center;
          justify-content: center; transition: all 0.2s; background: none;
        }
        .btn-icon:disabled { opacity: 0.4; cursor: not-allowed; }

        .btn-play { border-color: rgba(16,185,129,0.3); color: #10b981; background: rgba(16,185,129,0.08); }
        .btn-play:hover:not(:disabled) { background: rgba(16,185,129,0.2); border-color: #10b981; }
        .btn-play.active { background: rgba(16,185,129,0.2); border-color: #10b981; }

        .btn-dl {
          height: 36px; padding: 0 14px; border-radius: 10px; border: 1px solid rgba(99,102,241,0.3);
          background: rgba(99,102,241,0.08); color: #a5b4fc; font-size: 13px; font-weight: 600;
          cursor: pointer; font-family: 'Inter', sans-serif; white-space: nowrap;
          display: flex; align-items: center; gap: 5px; transition: all 0.2s;
        }
        .btn-dl:hover:not(:disabled) { background: rgba(99,102,241,0.2); border-color: #6366f1; color: #e0e7ff; }
        .btn-dl:disabled { opacity: 0.4; cursor: not-allowed; }

        .btn-del { border-color: rgba(239,68,68,0.3); color: #f87171; background: rgba(239,68,68,0.08); }
        .btn-del:hover:not(:disabled) { background: rgba(239,68,68,0.2); border-color: #ef4444; }

        .empty { text-align: center; padding: 64px 24px; }
        .empty-icon { font-size: 48px; margin-bottom: 16px; }
        .empty-text { font-size: 16px; font-weight: 500; color: #475569; margin-bottom: 8px; }
        .empty-sub { font-size: 14px; color: #334155; }

        .err { text-align: center; padding: 48px 24px; color: #f87171; font-size: 14px; }

        .loading { text-align: center; padding: 64px 24px; }
        .spinner {
          width: 36px; height: 36px; border: 3px solid rgba(99,102,241,0.2);
          border-top-color: #6366f1; border-radius: 50%;
          animation: spin 0.8s linear infinite; margin: 0 auto 16px;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .loading-text { color: #475569; font-size: 14px; }

        .now-playing {
          position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
          background: rgba(6,8,24,0.85); border: 1px solid rgba(16,185,129,0.4);
          backdrop-filter: blur(20px); border-radius: 100px; padding: 10px 20px;
          display: flex; align-items: center; gap: 10px; color: #10b981;
          font-size: 13px; font-weight: 500; max-width: 90vw;
          box-shadow: 0 8px 32px rgba(0,0,0,0.5); animation: slideUp 0.3s ease;
          cursor: pointer;
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateX(-50%) translateY(16px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
        .now-playing-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 300px; }
        .eq { display: flex; gap: 3px; align-items: flex-end; height: 16px; flex-shrink: 0; }
        .eq span { width: 3px; background: #10b981; border-radius: 2px; animation: eq 0.6s ease-in-out infinite alternate; }
        .eq span:nth-child(1) { height: 6px;  animation-delay: 0s; }
        .eq span:nth-child(2) { height: 14px; animation-delay: 0.15s; }
        .eq span:nth-child(3) { height: 10px; animation-delay: 0.3s; }
        .eq span:nth-child(4) { height: 16px; animation-delay: 0.1s; }
        @keyframes eq { from { transform: scaleY(0.3); } to { transform: scaleY(1); } }
        .stop-hint { color: #475569; font-size: 11px; flex-shrink: 0; }
      `}</style>

      <nav className="sidebar">
        <div className="side-brand">IoT Dashboard</div>
        <button className={`side-tab${tab === "audio" ? " active" : ""}`} onClick={() => setTab("audio")}>🎙 Recordings</button>
        <button className={`side-tab${tab === "gps" ? " active" : ""}`} onClick={() => setTab("gps")}>📍 ESP32 GPS Data</button>
        <button className={`side-tab${tab === "cam" ? " active" : ""}`} onClick={() => setTab("cam")}>📷 ESP32 Camera</button>
      </nav>

      <div className="page">
        {tab === "gps" ? <GpsTable /> : tab === "cam" ? <CameraGallery /> : <>
        <div className="header">
          <div className="badge">🎙 ESP32 Recorder</div>
          <h1 className="title">Audio Recordings</h1>
          <p className="subtitle">All clips captured from your IoT device</p>
        </div>

        <div className="container">
          {!loading && !error && files.length > 0 && (
            <div className="stats-row">
              <div className="stat">
                <div className="stat-label">Total Files</div>
                <div className="stat-value">{files.length}</div>
              </div>
              <div className="stat">
                <div className="stat-label">Total Size</div>
                <div className="stat-value">
                  {totalSize === 0 ? "—" : totalSize < 1024 * 1024
                    ? (totalSize / 1024).toFixed(1) + " KB"
                    : (totalSize / (1024 * 1024)).toFixed(2) + " MB"}
                </div>
              </div>
              <div className="stat">
                <div className="stat-label">Latest</div>
                <div className="stat-value" style={{ fontSize: 15, paddingTop: 3 }}>
                  {files[0]?.created_at
                    ? new Date(files[0].created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                    : "—"}
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <span className="card-title">📁 Recordings</span>
              <div className="header-actions">
                <button className="btn-sm btn-refresh" onClick={loadFiles}>↻ Refresh</button>
                {files.length > 0 && (
                  <button className="btn-sm btn-delete-all" disabled={deletingAll} onClick={handleDeleteAll}>
                    {deletingAll ? "Deleting..." : "🗑 Delete All"}
                  </button>
                )}
              </div>
            </div>

            {loading && (
              <div className="loading">
                <div className="spinner" />
                <div className="loading-text">Fetching recordings...</div>
              </div>
            )}

            {!loading && error && <div className="err">⚠️ {error}</div>}

            {!loading && !error && files.length === 0 && (
              <div className="empty">
                <div className="empty-icon">🎙</div>
                <div className="empty-text">No recordings yet</div>
                <div className="empty-sub">Files will appear here once your ESP32 starts uploading</div>
              </div>
            )}

            {!loading && !error && files.map((f) => (
              <div className="file-row" key={f.name}>
                <div className={`file-icon${playing === f.name ? " playing" : ""}`}>
                  {playing === f.name ? "🔊" : "🎵"}
                </div>
                <div className="file-info">
                  <div className="file-name">{f.name}</div>
                  <div className="file-meta">
                    <span>
                      📅 {f.created_at
                        ? new Date(f.created_at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })
                        : "—"}
                    </span>
                    <span>💾 {f.size ? (f.size / 1024).toFixed(1) + " KB" : "—"}</span>
                  </div>
                </div>
                <div className="actions">
                  <button
                    className={`btn-icon btn-play${playing === f.name ? " active" : ""}`}
                    onClick={() => handlePlay(f.name)}
                    title={playing === f.name ? "Stop" : "Play"}
                    disabled={!!downloading || !!deleting}
                  >
                    {playing === f.name ? "⏹" : "▶"}
                  </button>
                  <button
                    className="btn-dl"
                    disabled={downloading === f.name}
                    onClick={() => handleDownload(f.name)}
                  >
                    {downloading === f.name ? "⏳" : "⬇"} {downloading === f.name ? "Saving..." : "Download"}
                  </button>
                  <button
                    className="btn-icon btn-del"
                    disabled={deleting === f.name || deletingAll}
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
        </>}
      </div>

      {tab === "audio" && playing && (
        <div className="now-playing" onClick={() => handlePlay(playing)} title="Click to stop">
          <div className="eq"><span /><span /><span /><span /></div>
          <span className="now-playing-name">{playing}</span>
          <span className="stop-hint">click to stop</span>
        </div>
      )}
    </>
  );
}
