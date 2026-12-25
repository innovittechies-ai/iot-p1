import { useEffect, useState } from "react";

export default function Home() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");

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

  async function handleDownload(name) {
    setDownloading(name);
    try {
      const r = await fetch(`/api/download/${encodeURIComponent(name)}`);
      const { url, error } = await r.json();
      if (error) return alert("Download failed: " + error);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
    } finally {
      setDownloading("");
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
    return new Date(iso).toLocaleString();
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>🎙 Audio Files</h1>
        <p style={styles.sub}>Recordings from ESP32 device</p>

        {loading && <p style={styles.info}>Loading...</p>}
        {error && <p style={styles.err}>{error}</p>}

        {!loading && !error && files.length === 0 && (
          <p style={styles.info}>No audio files found.</p>
        )}

        {files.length > 0 && (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>File Name</th>
                <th style={styles.th}>Size</th>
                <th style={styles.th}>Recorded At</th>
                <th style={styles.th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.name} style={styles.tr}>
                  <td style={styles.td}>{f.name}</td>
                  <td style={styles.td}>{formatSize(f.size)}</td>
                  <td style={styles.td}>{formatDate(f.created_at)}</td>
                  <td style={styles.td}>
                    <button
                      style={styles.btn}
                      disabled={downloading === f.name}
                      onClick={() => handleDownload(f.name)}
                    >
                      {downloading === f.name ? "..." : "⬇ Download"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0f172a",
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "center",
    padding: "48px 16px",
    fontFamily: "'Segoe UI', sans-serif",
  },
  card: {
    background: "#1e293b",
    borderRadius: 16,
    padding: "32px 40px",
    width: "100%",
    maxWidth: 800,
    boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
  },
  title: { color: "#f1f5f9", margin: 0, fontSize: 28 },
  sub: { color: "#94a3b8", marginTop: 6, marginBottom: 28 },
  info: { color: "#94a3b8", textAlign: "center", padding: "24px 0" },
  err: { color: "#f87171", textAlign: "center", padding: "24px 0" },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    color: "#64748b",
    textAlign: "left",
    padding: "8px 12px",
    borderBottom: "1px solid #334155",
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  tr: { borderBottom: "1px solid #1e293b" },
  td: { color: "#cbd5e1", padding: "12px 12px", fontSize: 14 },
  btn: {
    background: "#3b82f6",
    color: "#fff",
    border: "none",
    borderRadius: 8,
    padding: "6px 16px",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 600,
  },
};
