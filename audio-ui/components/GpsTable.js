import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const GpsMap = dynamic(() => import("./GpsMap"), {
  ssr: false,
  loading: () => <div className="loading"><div className="spinner" /></div>,
});

const fmt = (v, d = 2) => (v === null || v === undefined ? "—" : Number(v).toFixed(d));

export default function GpsTable() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const [view, setView] = useState("split"); // map | table | split
  const [selected, setSelected] = useState(null);
  const [live, setLive] = useState(true);
  const [updated, setUpdated] = useState(null);

  // silent=true: background poll, no spinner, keeps old rows on a failed poll
  function load(silent = false) {
    if (!silent) { setLoading(true); setError(""); }
    fetch("/api/gps", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { if (!silent) setError(d.error); return; }
        setError("");
        setRows(d);
        setUpdated(new Date());
      })
      .catch(() => { if (!silent) setError("Failed to fetch GPS data."); })
      .finally(() => { if (!silent) setLoading(false); });
  }
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => load(true), 3000);
    return () => clearInterval(t);
  }, [live]);

  async function remove(id) {
    const all = id === "all";
    if (!confirm(all ? `Delete ALL ${rows.length} GPS rows?` : "Delete this row?")) return;
    setBusy(String(id));
    try {
      const r = await fetch(all ? "/api/gps" : `/api/gps?id=${id}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(d.error);
      setRows((p) => (all ? [] : p.filter((x) => x.id !== id)));
    } catch (e) {
      alert("Delete failed: " + e.message);
    } finally {
      setBusy("");
    }
  }

  const latest = rows[0];
  return (
    <>
      <style>{`
        .gps-wrap { max-width: 1100px; margin: 0 auto; }
        .gps-scroll { overflow-x: auto; }
        .gps-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .gps-table th { color: #475569; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; text-align: left; padding: 12px 16px; white-space: nowrap; border-bottom: 1px solid rgba(255,255,255,0.06); }
        .gps-table td { color: #e2e8f0; padding: 12px 16px; white-space: nowrap; border-bottom: 1px solid rgba(255,255,255,0.04); }
        .gps-table tr:hover td { background: rgba(255,255,255,0.025); }
        .gps-table a { color: #a5b4fc; text-decoration: none; }
        .gps-table a:hover { text-decoration: underline; }
        .gps-mono { font-variant-numeric: tabular-nums; }
        .live-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #475569; margin-right: 6px; }
        .live-on .live-dot { background: #10b981; animation: pulse 1.5s infinite; }
        .btn-live.live-on { border-color: rgba(16,185,129,0.4); color: #10b981; }
        .view-toggle { display: flex; gap: 8px; margin-bottom: 16px; }
        .gps-x { background: none; border: 1px solid rgba(239,68,68,0.3); color: #f87171; border-radius: 8px; cursor: pointer; padding: 4px 8px; }
        .gps-x:disabled { opacity: 0.4; cursor: not-allowed; }
      `}</style>
      <div className="header">
        <div className="badge">📍 ESP32 GPS</div>
        <h1 className="title">ESP32 GPS Data</h1>
        <p className="subtitle">Location readings sent by your IoT device</p>
      </div>
      <div className="gps-wrap">
        {!loading && !error && rows.length > 0 && (
          <div className="stats-row">
            <div className="stat"><div className="stat-label">Readings</div><div className="stat-value">{rows.length}</div></div>
            <div className="stat"><div className="stat-label">Last Position</div>
              <div className="stat-value" style={{ fontSize: 15, paddingTop: 3 }}>{fmt(latest.latitude, 5)}, {fmt(latest.longitude, 5)}</div></div>
            <div className="stat"><div className="stat-label">Last Update</div>
              <div className="stat-value" style={{ fontSize: 15, paddingTop: 3 }}>{new Date(latest.created_at).toLocaleString()}</div></div>
          </div>
        )}
        <div className="view-toggle">
          {[["split", "▤ Map + Grid"], ["map", "🗺 Map"], ["table", "▦ Grid"]].map(([k, l]) => (
            <button key={k} className={`side-tab${view === k ? " active" : ""}`} onClick={() => setView(k)}>{l}</button>
          ))}
        </div>
        {view !== "table" && !error && (
          <div className="card" style={{ padding: 12, marginBottom: 20 }}>
            <GpsMap rows={rows} selectedId={selected} onSelect={setSelected} height={view === "map" ? 620 : 420} />
            {!loading && rows.length === 0 && <div className="empty-sub" style={{ textAlign: "center", paddingTop: 10 }}>Waiting for GPS data…</div>}
          </div>
        )}
        {view !== "map" && <div className="card">
          <div className="card-header">
            <span className="card-title">🛰 Readings</span>
            <div className="header-actions">
              {updated && <span className="stat-label" style={{ alignSelf: "center", margin: 0 }}>Updated {updated.toLocaleTimeString()}</span>}
              <button className={`btn-sm btn-refresh btn-live${live ? " live-on" : ""}`} onClick={() => setLive((v) => !v)}>
                <span className="live-dot" />{live ? "Live" : "Paused"}
              </button>
              <button className="btn-sm btn-refresh" onClick={() => load()}>↻ Refresh</button>
              {rows.length > 0 && (
                <button className="btn-sm btn-delete-all" disabled={busy === "all"} onClick={() => remove("all")}>
                  {busy === "all" ? "Deleting..." : "🗑 Delete All"}
                </button>
              )}
            </div>
          </div>
          {loading && <div className="loading"><div className="spinner" /><div className="loading-text">Fetching GPS data...</div></div>}
          {!loading && error && <div className="err">⚠️ {error}</div>}
          {!loading && !error && rows.length === 0 && (
            <div className="empty">
              <div className="empty-icon">📍</div>
              <div className="empty-text">No GPS data yet</div>
              <div className="empty-sub">Rows appear here once the device POSTs to /gps</div>
            </div>
          )}
          {!loading && !error && rows.length > 0 && (
            <div className="gps-scroll">
              <table className="gps-table">
                <thead>
                  <tr><th>Received</th><th>Device</th><th>Latitude</th><th>Longitude</th><th>Alt (m)</th><th>Speed</th><th>Heading</th><th>Sats</th><th>HDOP</th><th>Map</th><th /></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} onClick={() => { setSelected(r.id); if (view === "table") setView("split"); }} style={{ cursor: "pointer", background: selected === r.id ? "rgba(99,102,241,0.12)" : undefined }}>
                      <td>{new Date(r.created_at).toLocaleString()}</td>
                      <td>{r.device_id}</td>
                      <td className="gps-mono">{fmt(r.latitude, 6)}</td>
                      <td className="gps-mono">{fmt(r.longitude, 6)}</td>
                      <td className="gps-mono">{fmt(r.altitude, 1)}</td>
                      <td className="gps-mono">{fmt(r.speed, 1)}</td>
                      <td className="gps-mono">{fmt(r.heading, 0)}</td>
                      <td>{r.satellites ?? "—"}</td>
                      <td className="gps-mono">{fmt(r.hdop, 1)}</td>
                      <td onClick={(e) => e.stopPropagation()}><a href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`} target="_blank" rel="noreferrer">Open ↗</a></td>
                      <td onClick={(e) => e.stopPropagation()}><button className="gps-x" disabled={busy === String(r.id)} onClick={() => remove(r.id)}>🗑</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>}
      </div>
    </>
  );
}
