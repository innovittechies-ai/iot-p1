import { useEffect, useRef, useState } from "react";

const fmtSize = (b) => (b == null ? "—" : b < 1024 * 1024 ? (b / 1024).toFixed(0) + " KB" : (b / 1024 / 1024).toFixed(2) + " MB");
const fmtTime = (t) => (t ? new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—");
// frame_<device>_<time>_<id>.jpg -> <device>
const deviceOf = (n) => (n.match(/^frame_(.+?)_\d{8}T/) || [])[1] || "cam";

export default function CameraGallery() {
  const [imgs, setImgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [live, setLive] = useState(true);
  const [updated, setUpdated] = useState(null);
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState(-1); // lightbox index
  const urlCache = useRef({});          // keep the first signed URL per file so <img> doesn't reload on every poll

  function load(silent = false) {
    if (!silent) { setLoading(true); setError(""); }
    fetch("/api/images", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { if (!silent) setError(d.error); return; }
        setError("");
        setImgs(d.map((i) => {
          const c = urlCache.current[i.name] || (urlCache.current[i.name] = { url: i.url, downloadUrl: i.downloadUrl });
          return { ...i, ...c };
        }));
        setUpdated(new Date());
      })
      .catch(() => { if (!silent) setError("Failed to fetch images."); })
      .finally(() => { if (!silent) setLoading(false); });
  }
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => load(true), 5000);
    return () => clearInterval(t);
  }, [live]);

  useEffect(() => {
    if (open < 0) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(-1);
      if (e.key === "ArrowRight") setOpen((i) => Math.max(0, i - 1));              // newer
      if (e.key === "ArrowLeft") setOpen((i) => Math.min(imgs.length - 1, i + 1)); // older
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, imgs.length]);

  async function remove(name) {
    const all = name === "all";
    if (!confirm(all ? `Delete ALL ${imgs.length} images? This cannot be undone.` : `Delete "${name}"?`)) return;
    setBusy(name);
    try {
      const r = await fetch(all ? "/api/images" : `/api/images?name=${encodeURIComponent(name)}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(d.error);
      setOpen(-1);
      setImgs((p) => (all ? [] : p.filter((i) => i.name !== name)));
    } catch (e) {
      alert("Delete failed: " + e.message);
    } finally {
      setBusy("");
    }
  }

  const latest = imgs[0];
  const total = imgs.reduce((a, i) => a + (i.size || 0), 0);
  const cur = open >= 0 ? imgs[open] : null;

  return (
    <>
      <style>{`
        .live-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #475569; margin-right: 6px; }
        .live-on .live-dot { background: #10b981; animation: pulse 1.5s infinite; }
        .btn-live.live-on { border-color: rgba(16,185,129,0.4); color: #10b981; }
        .cam-wrap { max-width: 1100px; margin: 0 auto; }
        .cam-hero { position: relative; border-radius: 16px; overflow: hidden; background: #000; margin-bottom: 20px; border: 1px solid rgba(255,255,255,0.08); cursor: zoom-in; }
        .cam-hero img { display: block; width: 100%; max-height: 520px; object-fit: contain; background: #05060f; }
        .cam-badge { position: absolute; top: 12px; left: 12px; background: rgba(6,8,24,0.8); border: 1px solid rgba(255,255,255,0.12); color: #e2e8f0; font-size: 12px; font-weight: 600; padding: 5px 10px; border-radius: 100px; display: flex; align-items: center; gap: 6px; }
        .cam-badge .live-dot { margin: 0; }
        .cam-hero-meta { position: absolute; bottom: 0; left: 0; right: 0; padding: 28px 16px 12px; background: linear-gradient(transparent, rgba(0,0,0,0.75)); color: #cbd5e1; font-size: 12px; }
        .cam-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; padding: 18px; }
        .cam-card { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); border-radius: 14px; overflow: hidden; transition: all 0.2s; }
        .cam-card:hover { border-color: rgba(99,102,241,0.5); transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.4); }
        .cam-thumb { aspect-ratio: 4 / 3; background: #05060f; cursor: zoom-in; overflow: hidden; }
        .cam-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .cam-info { padding: 10px 12px 6px; }
        .cam-time { color: #e2e8f0; font-size: 13px; font-weight: 500; }
        .cam-sub { color: #475569; font-size: 11px; margin-top: 2px; }
        .cam-actions { display: flex; gap: 6px; padding: 6px 12px 12px; }
        .cam-btn { flex: 1; text-align: center; text-decoration: none; height: 32px; line-height: 30px; border-radius: 8px; border: 1px solid rgba(99,102,241,0.3); background: rgba(99,102,241,0.08); color: #a5b4fc; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; }
        .cam-btn:hover { background: rgba(99,102,241,0.2); color: #e0e7ff; }
        .cam-btn.del { flex: 0 0 36px; border-color: rgba(239,68,68,0.3); background: rgba(239,68,68,0.08); color: #f87171; }
        .cam-btn.del:hover { background: rgba(239,68,68,0.2); }
        .cam-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .lb { position: fixed; inset: 0; z-index: 2000; background: rgba(2,3,12,0.92); backdrop-filter: blur(6px); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; }
        .lb img { max-width: 100%; max-height: calc(100vh - 150px); border-radius: 10px; box-shadow: 0 12px 48px rgba(0,0,0,0.6); }
        .lb-bar { margin-top: 14px; display: flex; gap: 10px; align-items: center; color: #94a3b8; font-size: 13px; flex-wrap: wrap; justify-content: center; }
        .lb-nav { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); color: #e2e8f0; width: 44px; height: 44px; border-radius: 50%; font-size: 20px; cursor: pointer; }
        .lb-nav:hover { background: rgba(99,102,241,0.4); }
        .lb-nav:disabled { opacity: 0.2; cursor: default; }
        .lb-close { position: absolute; top: 18px; right: 22px; background: none; border: none; color: #e2e8f0; font-size: 28px; cursor: pointer; }
      `}</style>

      <div className="header">
        <div className="badge">📷 ESP32 Camera</div>
        <h1 className="title">Camera Frames</h1>
        <p className="subtitle">Snapshots captured by your ESP32-CAM</p>
      </div>

      <div className="cam-wrap">
        {!loading && !error && imgs.length > 0 && (
          <>
            <div className="stats-row">
              <div className="stat"><div className="stat-label">Frames</div><div className="stat-value">{imgs.length}</div></div>
              <div className="stat"><div className="stat-label">Total Size</div><div className="stat-value">{fmtSize(total)}</div></div>
              <div className="stat"><div className="stat-label">Last Frame</div><div className="stat-value" style={{ fontSize: 15, paddingTop: 3 }}>{fmtTime(latest.created_at)}</div></div>
            </div>
            <div className="cam-hero" onClick={() => setOpen(0)}>
              <img src={latest.url} alt="Latest frame" />
              <div className="cam-badge"><span className="live-dot" style={live ? { background: "#10b981" } : {}} />{live ? "LIVE · latest frame" : "Latest frame (paused)"}</div>
              <div className="cam-hero-meta">{deviceOf(latest.name)} · {fmtTime(latest.created_at)} · {fmtSize(latest.size)}</div>
            </div>
          </>
        )}

        <div className="card">
          <div className="card-header">
            <span className="card-title">🖼 All Frames</span>
            <div className="header-actions">
              {updated && <span className="stat-label" style={{ alignSelf: "center", margin: 0 }}>Updated {updated.toLocaleTimeString()}</span>}
              <button className={`btn-sm btn-refresh btn-live${live ? " live-on" : ""}`} onClick={() => setLive((v) => !v)}>
                <span className="live-dot" />{live ? "Live" : "Paused"}
              </button>
              <button className="btn-sm btn-refresh" onClick={() => load()}>↻ Refresh</button>
              {imgs.length > 0 && (
                <button className="btn-sm btn-delete-all" disabled={busy === "all"} onClick={() => remove("all")}>
                  {busy === "all" ? "Deleting..." : "🗑 Delete All"}
                </button>
              )}
            </div>
          </div>

          {loading && <div className="loading"><div className="spinner" /><div className="loading-text">Fetching images...</div></div>}
          {!loading && error && <div className="err">⚠️ {error}</div>}
          {!loading && !error && imgs.length === 0 && (
            <div className="empty">
              <div className="empty-icon">📷</div>
              <div className="empty-text">No images yet</div>
              <div className="empty-sub">Frames appear here once the ESP32-CAM posts to /image</div>
            </div>
          )}
          {!loading && !error && imgs.length > 0 && (
            <div className="cam-grid">
              {imgs.map((i, idx) => (
                <div className="cam-card" key={i.name}>
                  <div className="cam-thumb" onClick={() => setOpen(idx)}>
                    <img src={i.url} alt={i.name} loading="lazy" />
                  </div>
                  <div className="cam-info">
                    <div className="cam-time">{fmtTime(i.created_at)}</div>
                    <div className="cam-sub">{deviceOf(i.name)} · {fmtSize(i.size)}</div>
                  </div>
                  <div className="cam-actions">
                    <a className="cam-btn" href={i.downloadUrl}>⬇ Download</a>
                    <button className="cam-btn del" disabled={busy === i.name} onClick={() => remove(i.name)} title="Delete">{busy === i.name ? "⏳" : "🗑"}</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {cur && (
        <div className="lb" onClick={() => setOpen(-1)}>
          <button className="lb-close" onClick={() => setOpen(-1)}>✕</button>
          <button className="lb-nav" style={{ left: 20 }} disabled={open >= imgs.length - 1} onClick={(e) => { e.stopPropagation(); setOpen(open + 1); }}>‹</button>
          <button className="lb-nav" style={{ right: 20 }} disabled={open <= 0} onClick={(e) => { e.stopPropagation(); setOpen(open - 1); }}>›</button>
          <img src={cur.url} alt={cur.name} onClick={(e) => e.stopPropagation()} />
          <div className="lb-bar" onClick={(e) => e.stopPropagation()}>
            <span>{deviceOf(cur.name)} · {fmtTime(cur.created_at)} · {fmtSize(cur.size)}</span>
            <a className="cam-btn" style={{ padding: "0 14px", flex: "none" }} href={cur.downloadUrl}>⬇ Download</a>
            <span>{imgs.length - open} / {imgs.length}</span>
          </div>
        </div>
      )}
    </>
  );
}
