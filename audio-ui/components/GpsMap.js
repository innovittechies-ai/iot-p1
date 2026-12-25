import { useEffect, useRef, useState } from "react";
import L from "leaflet";

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#06b6d4", "#a855f7"];
const valid = (r) => Number.isFinite(+r.latitude) && Number.isFinite(+r.longitude) && !(+r.latitude === 0 && +r.longitude === 0);

// rows: newest first (as returned by /api/gps). selectedId: row to highlight.
export default function GpsMap({ rows, selectedId, onSelect, height = 460 }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const fitted = useRef(false);
  const [follow, setFollow] = useState(true);
  const followRef = useRef(true);
  followRef.current = follow;

  useEffect(() => {
    map.current = L.map(el.current, { zoomControl: true }).setView([20, 78], 4);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("dragstart", () => setFollow(false));
    return () => { map.current.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (!map.current) return;
    layer.current.clearLayers();
    const pts = rows.filter(valid);
    if (!pts.length) return;

    const devices = [...new Set(pts.map((r) => r.device_id))];
    const color = (d) => COLORS[devices.indexOf(d) % COLORS.length];
    const latest = {};
    pts.forEach((r) => { if (!latest[r.device_id]) latest[r.device_id] = r; }); // rows are newest-first

    devices.forEach((d) => {
      const mine = pts.filter((r) => r.device_id === d).slice().reverse(); // oldest -> newest
      L.polyline(mine.map((r) => [r.latitude, r.longitude]), { color: color(d), weight: 3, opacity: 0.6 }).addTo(layer.current);
    });

    pts.forEach((r) => {
      const isLatest = latest[r.device_id] === r;
      const sel = r.id === selectedId;
      const m = L.circleMarker([r.latitude, r.longitude], {
        radius: isLatest ? 10 : sel ? 8 : 4,
        color: sel ? "#fff" : color(r.device_id),
        fillColor: color(r.device_id),
        fillOpacity: isLatest ? 1 : 0.7,
        weight: isLatest || sel ? 3 : 1,
      }).addTo(layer.current);
      m.bindPopup(
        `<b>${r.device_id}</b>${isLatest ? " (latest)" : ""}<br>` +
        `${(+r.latitude).toFixed(6)}, ${(+r.longitude).toFixed(6)}<br>` +
        `Alt ${r.altitude ?? "—"} m · Speed ${r.speed ?? "—"} · Sats ${r.satellites ?? "—"}<br>` +
        `<small>${new Date(r.created_at).toLocaleString()}</small>`
      );
      m.on("click", () => onSelect && onSelect(r.id));
      if (sel) m.openPopup();
    });

    const newest = pts[0];
    if (!fitted.current) {
      fitted.current = true;
      const b = L.latLngBounds(pts.map((r) => [r.latitude, r.longitude]));
      map.current.fitBounds(b.pad(0.2), { maxZoom: 17 });
    } else if (followRef.current) {
      map.current.panTo([newest.latitude, newest.longitude]);
    }
  }, [rows, selectedId]);

  // focus map on a row picked from the table
  useEffect(() => {
    const r = rows.find((x) => x.id === selectedId);
    if (r && valid(r) && map.current) map.current.setView([r.latitude, r.longitude], Math.max(map.current.getZoom(), 16));
  }, [selectedId]);

  return (
    <div style={{ position: "relative" }}>
      <div ref={el} style={{ height, width: "100%", borderRadius: 12, overflow: "hidden", background: "#0b1020" }} />
      <label style={{ position: "absolute", top: 10, right: 10, zIndex: 1000, background: "rgba(6,8,24,0.85)", color: "#e2e8f0", fontSize: 12, padding: "6px 10px", borderRadius: 8, cursor: "pointer", display: "flex", gap: 6, alignItems: "center" }}>
        <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Follow latest
      </label>
    </div>
  );
}
