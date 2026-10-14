import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, BriefcaseBusiness, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getAppStats, getResumes, getJobs, createApplication, autoApplyJobs } from "../api";

function AnimatedCount({ value }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let animationFrame;
    const start = display;
    const diff = value - start;
    const duration = 600;
    const startTime = performance.now();

    const tick = (time) => {
      const progress = Math.min((time - startTime) / duration, 1);
      setDisplay(Math.round(start + diff * progress));
      if (progress < 1) {
        animationFrame = requestAnimationFrame(tick);
      }
    };

    animationFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrame);
  }, [value]);

  return <span>{display}</span>;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [topJobs, setTopJobs] = useState([]);
  const [jobStatuses, setJobStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [autoApplyState, setAutoApplyState] = useState({ running: false, message: "", progress: 0, total: 0 });

  const loadDashboardData = async () => {
    const [statsRes, resumesRes, jobsRes] = await Promise.all([
      getAppStats().catch(() => ({ data: { stats: {} } })),
      getResumes().catch(() => ({ data: { resumes: [] } })),
      getJobs({ limit: 5 }).catch(() => ({ data: { jobs: [] } })),
    ]);

    setStats(statsRes.data.stats || {});
    setResumes(resumesRes.data.resumes || []);
    setTopJobs(jobsRes.data.jobs || []);
    setLoading(false);
  };

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 18000);
    return () => clearInterval(interval);
  }, []);

  const activeResume = resumes[0];

  async function handleApply(job) {
    if (!activeResume?._id) {
      navigate("/upload");
      return;
    }

    setJobStatuses((prev) => ({ ...prev, [job._id]: "applying" }));

    try {
      await createApplication({ resumeId: activeResume._id, jobId: job._id });
      setJobStatuses((prev) => ({ ...prev, [job._id]: "applied" }));
      await loadDashboardData();
    } catch (err) {
      if (err.response?.status === 409) {
        setJobStatuses((prev) => ({ ...prev, [job._id]: "applied" }));
        await loadDashboardData();
        return;
      }

      setJobStatuses((prev) => ({ ...prev, [job._id]: "manual_action_required" }));
    }
  }

  async function handleAutoApply() {
    if (!activeResume?._id || !topJobs.length) return;

    const eligibleJobs = topJobs.filter((job) => !(jobStatuses[job._id] === "applied" || jobStatuses[job._id] === "manual_action_required"));
    if (!eligibleJobs.length) {
      setAutoApplyState({ running: false, message: "No eligible jobs to auto-apply to.", progress: 0, total: 0 });
      return;
    }

    setAutoApplyState({ running: true, message: "Starting auto apply…", progress: 0, total: eligibleJobs.length });

    try {
      const res = await autoApplyJobs({ resumeId: activeResume._id, jobIds: eligibleJobs.map((job) => job._id) });
      const results = Array.isArray(res.data?.results) ? res.data.results : [];
      const nextStatuses = { ...jobStatuses };

      for (const result of results) {
        nextStatuses[result.jobId] = result.status || "failed";
      }

      setJobStatuses(nextStatuses);
      setAutoApplyState({
        running: false,
        message: `Processed ${results.length} jobs.`,
        progress: results.length,
        total: eligibleJobs.length,
      });
      await loadDashboardData();
    } catch (err) {
      setAutoApplyState({
        running: false,
        message: err.response?.data?.message || "Auto apply could not run for the selected jobs.",
        progress: 0,
        total: eligibleJobs.length,
      });
    }
  }

  const STAT_ITEMS = [
    { label: "Pending", value: stats?.pending || 0, color: "#94a3b8" },
    { label: "Applied", value: stats?.applied || 0, color: "#60a5fa" },
    { label: "Interviewing", value: stats?.interviewing || 0, color: "#a78bfa" },
    { label: "Offers", value: stats?.offer || 0, color: "#4ade80" },
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Dashboard</div>
        <div className="page-sub">Your job search at a glance</div>
      </div>

      {!activeResume && !loading && (
        <div className="alert alert-info mb-16">
          <Sparkles size={16} style={{ marginRight: 8, display: "inline-block", verticalAlign: "middle" }} />
          Welcome! Upload a resume so the AI can match you with jobs.
          <button className="btn btn-primary btn-sm" style={{ marginLeft: 12 }} onClick={() => navigate("/upload")}>
            Upload Resume
          </button>
        </div>
      )}

      {activeResume && (
        <motion.div className="card glass-panel mb-16" style={{ display: "flex", alignItems: "center", gap: 16 }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="hero-avatar">👤</div>
          <div style={{ flex: 1 }}>
            <div className="font-600" style={{ fontSize: 16 }}>
              {activeResume.parsed?.name || activeResume.fileName}
            </div>
            <div className="text-muted text-sm">
              {activeResume.parsed?.seniorityLevel} · {activeResume.parsed?.totalYearsExperience} yrs exp · {(activeResume.parsed?.techStack || []).slice(0, 4).join(", ")}
            </div>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => navigate("/upload")}>
            Manage Resume
          </button>
        </motion.div>
      )}

      <div className="grid-4 mb-16">
        {STAT_ITEMS.map((s) => (
          <motion.div className="stat-card glass-panel" key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -4 }}>
            <div className="stat-number" style={{ color: s.color }}><AnimatedCount value={s.value} /></div>
            <div className="stat-label">{s.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid-2">
        <motion.div className="card glass-panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center justify-between mb-16">
            <div className="card-title" style={{ marginBottom: 0 }}>Top Matched Jobs</div>
            <button className="btn btn-outline btn-sm" onClick={() => navigate("/jobs")}>View All</button>
          </div>

          {loading && <div className="text-muted text-sm">Loading…</div>}

          {!loading && topJobs.length === 0 && (
            <div className="empty-state" style={{ padding: "20px 0" }}>
              <div>No jobs yet.</div>
              <button className="btn btn-primary btn-sm mt-12" onClick={() => navigate("/jobs")}>
                Search Jobs
              </button>
            </div>
          )}

          {autoApplyState.message && (
            <div className="text-sm text-muted mb-12">
              {autoApplyState.running ? "⏳ " : "✓ "}{autoApplyState.message}
            </div>
          )}

          {topJobs.map((job) => {
            const status = jobStatuses[job._id] || "new";
            const statusLabel = status === "manual_action_required" ? "Manual Action Required" : status === "applying" ? "Applying" : status === "applied" ? "Applied" : status === "failed" ? "Failed" : "New";

            return (
              <motion.div key={job._id} className="job-mini glass-panel" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex items-center gap-12">
                  <div className="mini-company-mark">🏢</div>
                  <div style={{ flex: 1 }}>
                    <div className="text-sm font-600">{job.title}</div>
                    <div className="text-xs text-muted">{job.company} · {job.location}</div>
                  </div>
                  {job.aiMatch?.score != null && (
                    <div className={`score-circle ${job.aiMatch.score >= 70 ? "score-high" : job.aiMatch.score >= 50 ? "score-mid" : "score-low"}`}>
                      {job.aiMatch.score}
                    </div>
                  )}
                </div>

                <div className="mt-12 flex items-center gap-8" style={{ flexWrap: "wrap" }}>
                  {job.applyUrl && (
                    <a href={job.applyUrl} target="_blank" rel="noreferrer" className="btn btn-success btn-sm">View Job</a>
                  )}
                  <button className="btn btn-primary btn-sm" onClick={() => handleApply(job)}>Apply</button>
                  <span className="badge badge-gray">{statusLabel}</span>
                </div>
              </motion.div>
            );
          })}

          {topJobs.length > 0 && (
            <button className="btn btn-primary btn-sm mt-12" onClick={handleAutoApply} disabled={autoApplyState.running}>
              {autoApplyState.running ? "Auto Applying…" : "Auto Apply"}
            </button>
          )}
        </motion.div>

        <motion.div className="card glass-panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card-title flex items-center justify-between" style={{ marginBottom: 12 }}>
            <span>Application Pipeline</span>
            <span className="mini-chip"><BriefcaseBusiness size={14} /> {stats?.total || 0}</span>
          </div>
          {[
            { label: "Pending", val: stats?.pending || 0, color: "#64748b" },
            { label: "Tailored", val: stats?.tailored || 0, color: "#60a5fa" },
            { label: "Applied", val: stats?.applied || 0, color: "#38bdf8" },
            { label: "Interviewing", val: stats?.interviewing || 0, color: "#a78bfa" },
            { label: "Offer", val: stats?.offer || 0, color: "#4ade80" },
            { label: "Rejected", val: stats?.rejected || 0, color: "#f87171" },
          ].map((s) => {
            const pct = stats?.total ? Math.round((s.val / stats.total) * 100) : 0;
            return (
              <div key={s.label} style={{ marginBottom: 12 }}>
                <div className="flex justify-between text-sm mb-8">
                  <span style={{ color: s.color }}>{s.label}</span>
                  <span className="text-muted"><AnimatedCount value={s.val} /></span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${pct}%`, background: s.color }} />
                </div>
              </div>
            );
          })}
          {!stats?.total && !loading && (
            <div className="text-muted text-sm">No applications tracked yet.</div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
