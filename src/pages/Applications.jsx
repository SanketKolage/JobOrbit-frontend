import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getApplications, updateAppStatus, deleteApplication } from "../api";

const STATUS_COLORS = {
  pending: "badge-gray",
  tailored: "badge-blue",
  ready: "badge-blue",
  applied: "badge-blue",
  viewed: "badge-purple",
  interviewing: "badge-purple",
  offer: "badge-green",
  approved: "badge-green",
  rejected: "badge-red",
  withdrawn: "badge-gray",
};

const STATUS_LABELS = {
  pending: "Pending",
  tailored: "Tailored",
  ready: "Ready",
  applied: "Applied",
  viewed: "Viewed",
  interviewing: "Interviewing",
  offer: "Offer! 🎉",
  approved: "Approved",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export default function Applications() {
  const navigate = useNavigate();
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => { fetchApps(); }, []);

  async function fetchApps() {
    try {
      const res = await getApplications();
      setApps(res.data.applications || []);
    } finally { setLoading(false); }
  }

  async function handleStatus(id, status) {
    await updateAppStatus(id, { status });
    setApps((prev) => prev.map((a) => a._id === id ? { ...a, status } : a));
  }

  async function handleDelete(id) {
    if (!confirm("Delete this application?")) return;
    await deleteApplication(id);
    setApps((prev) => prev.filter((a) => a._id !== id));
  }

  const filters = ["all", "pending", "tailored", "ready", "applied", "interviewing", "offer", "approved", "rejected", "withdrawn"];
  const displayed = filter === "all" ? apps : apps.filter((a) => a.status === filter);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Applications</div>
        <div className="page-sub">Track every application — from draft to offer</div>
      </div>

      <div className="tabs">
        {filters.map((f) => (
          <div key={f} className={`tab ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f === "all" ? `All (${apps.length})` : `${STATUS_LABELS[f]} (${apps.filter((a) => a.status === f).length})`}
          </div>
        ))}
      </div>

      {loading && <div className="text-muted text-sm">Loading…</div>}

      {!loading && displayed.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <div className="empty-state-text">No applications {filter !== "all" ? `with status "${filter}"` : "yet"}</div>
          <div className="empty-state-sub">Find jobs and click "Track & Apply" to start tracking</div>
        </div>
      )}

      {displayed.map((app) => {
        const job = app.jobId;
        const resume = app.resumeId;
        const score = job?.aiMatch?.score;

        return (
          <div className="app-card" key={app._id}>
            <div className="app-card-header">
              <div className="flex items-center gap-12">
                <div style={{ fontSize: 28 }}>🏢</div>
                <div>
                  <div className="font-600" style={{ fontSize: 15 }}>
                    {job?.title || "Unknown Job"}
                  </div>
                  <div className="text-sm text-muted">
                    {job?.company} · {job?.location}
                    {job?.isRemote && " · Remote"}
                  </div>
                  <div className="text-xs text-muted mt-8">
                    Resume: {resume?.parsed?.name || resume?.fileName || "—"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-12">
                {score != null && (
                  <div className={`score-circle ${score >= 70 ? "score-high" : score >= 50 ? "score-mid" : "score-low"}`}>
                    {score}
                  </div>
                )}
                <span className={`badge ${STATUS_COLORS[app.status]}`}>{STATUS_LABELS[app.status]}</span>
              </div>
            </div>

            <hr className="divider" />

            <div className="flex items-center gap-8" style={{ flexWrap: "wrap" }}>
              <button className="btn btn-primary btn-sm" onClick={() => navigate(`/applications/${app._id}`)}>
                📝 Open
              </button>

              {job?.applyUrl && (
                <a href={job.applyUrl} target="_blank" rel="noreferrer" className="btn btn-success btn-sm">
                  🔗 Apply Online
                </a>
              )}

              <select
                className="form-select"
                style={{ width: "auto", padding: "5px 10px", fontSize: 12 }}
                value={app.status || "pending"}
                onChange={(e) => handleStatus(app._id, e.target.value)}
              >
                {Object.entries(STATUS_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>

              <button className="btn btn-danger btn-sm" onClick={() => handleDelete(app._id)}>Delete</button>

              <span className="text-xs text-muted" style={{ marginLeft: "auto" }}>
                Added {new Date(app.createdAt).toLocaleDateString()}
                {app.appliedAt && ` · Applied ${new Date(app.appliedAt).toLocaleDateString()}`}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
