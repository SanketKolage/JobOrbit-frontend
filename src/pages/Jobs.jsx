import { useState, useEffect, useRef, useMemo } from "react";
import { motion } from "framer-motion";
import { searchJobs, getJobs, getResumes, toggleSaveJob, hideJob, createApplication } from "../api";

function scoreClass(s) {
  if (s >= 70) return "score-high";
  if (s >= 50) return "score-mid";
  return "score-low";
}

function JobCard({ job, onSave, onHide, onApply, resumeId }) {
  const [applying, setApplying] = useState(false);
  const score = job.aiMatch?.score;
  const isTracked = Boolean(job.isTracked || job.applicationStatus === "tracked");

  async function apply() {
    if (!resumeId || isTracked) return;

    setApplying(true);
    try {
      await createApplication({ resumeId, jobId: job._id });
      onApply(job._id);
    } catch (err) {
      if (err.response?.status === 409) onApply(job._id);
      else throw err;
    } finally { setApplying(false); }
  }

  return (
    <motion.div className="job-card glass-panel" layout whileHover={{ y: -4, scale: 1.01 }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="job-card-header">
        <div className="company-logo">
          {job.companyLogo ? <img src={job.companyLogo} alt="" /> : "🏢"}
        </div>
        <div style={{ flex: 1 }}>
          <div className="job-title">{job.title}</div>
          <div className="job-company">{job.company}</div>
        </div>
        {score != null && (
          <div className={`score-circle ${scoreClass(score)}`}>{score}</div>
        )}
      </div>

      <div className="job-meta">
        <span className="badge badge-gray">📍 {job.location}</span>
        {job.isRemote && <span className="badge badge-blue">Remote</span>}
        {job.jobType && <span className="badge badge-gray">{job.jobType}</span>}
        {job.salaryMin && (
          <span className="badge badge-green">
            ${(job.salaryMin / 1000).toFixed(0)}k – ${(job.salaryMax / 1000).toFixed(0)}k
          </span>
        )}
        {job.postedAt && (
          <span className="text-xs text-muted">
            {Math.floor((Date.now() - new Date(job.postedAt)) / 86400000)}d ago
          </span>
        )}
      </div>

      {job.aiMatch?.strengths?.length > 0 && (
        <div className="mt-8">
          <div className="text-xs text-muted mb-8">AI MATCH INSIGHTS</div>
          <div className="text-xs text-green">✓ {job.aiMatch.strengths[0]}</div>
          {job.aiMatch.gaps?.[0] && (
            <div className="text-xs text-red" style={{ marginTop: 3 }}>✗ {job.aiMatch.gaps[0]}</div>
          )}
        </div>
      )}

      <div className="job-actions">
        {resumeId && (
          <button className="btn btn-primary btn-sm" onClick={apply} disabled={applying || isTracked}>
            {applying ? <span className="spinner" /> : isTracked ? "✓ Tracked" : "➕ Track & Apply"}
          </button>
        )}
        {job.applyUrl && (
          <a href={job.applyUrl} target="_blank" rel="noreferrer" className="btn btn-success btn-sm">
            🔗 Apply Now
          </a>
        )}
        <button className="btn btn-outline btn-sm" onClick={() => onSave(job._id)}>
          {job.isSaved ? "★ Saved" : "☆ Save"}
        </button>
        <button className="btn btn-outline btn-sm" onClick={() => onHide(job._id)}>✕ Hide</button>
      </div>
    </motion.div>
  );
}

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [resumeId, setResumeId] = useState("");
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [jobType, setJobType] = useState("");
  const [isRemote, setIsRemote] = useState(false);
  const [minScore, setMinScore] = useState("0");
  const [tab, setTab] = useState("all");
  const [titleFilter, setTitleFilter] = useState("");
  const [remoteFilter, setRemoteFilter] = useState("all");
  const [techFilter, setTechFilter] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [applied, setApplied] = useState(new Set());
  const searchLockRef = useRef(false);

  useEffect(() => {
    getResumes()
      .then((r) => {
        setResumes(r.data.resumes || []);
        if (r.data.resumes?.length) setResumeId(r.data.resumes[0]._id);
      })
      .catch(() => {});

    fetchJobs();
    const interval = setInterval(() => {
      if (!searching) fetchJobs();
    }, 20000);
    return () => clearInterval(interval);
  }, [searching]);

  async function fetchJobs(params = {}) {
    try {
      const res = await getJobs({ limit: 30, ...params });
      setJobs(res.data.jobs || []);
    } catch {}
  }

  async function handleSearch(e) {
    e.preventDefault();
    if (searchLockRef.current || searching) return;
    if (!query && !resumeId) {
      setError("Enter a search query or select a resume for AI-powered search.");
      return;
    }

    searchLockRef.current = true;
    setError("");
    setSearching(true);

    try {
      const res = await searchJobs({ query, location, jobType, isRemote, resumeId: resumeId || undefined });
      const nextJobs = Array.isArray(res?.data?.jobs) ? res.data.jobs : [];
      setJobs(nextJobs);
      if (!nextJobs.length) {
        setError("No jobs matched your filters. Try another query or location.");
      }
    } catch (err) {
      setJobs([]);
      setError(err.response?.data?.message || err.message || "Search failed. Check your RAPIDAPI_KEY in .env");
    } finally {
      setSearching(false);
      searchLockRef.current = false;
    }
  }

  async function handleSave(id) {
    try {
      await toggleSaveJob(id);
      setJobs((prev) => prev.map((job) => job._id === id ? { ...job, isSaved: !job.isSaved } : job));
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save job right now.");
    }
  }

  async function handleHide(id) {
    try {
      await hideJob(id);
      setJobs((prev) => prev.filter((job) => job._id !== id));
      setApplied((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to hide job right now.");
    }
  }

  function handleApplied(id) {
    setApplied((prev) => new Set([...prev, id]));
    setJobs((prev) => prev.map((job) => job._id === id ? { ...job, isTracked: true, applicationStatus: "tracked" } : job));
  }

  const counts = useMemo(() => {
    const allCount = jobs.length;
    const savedCount = jobs.filter((job) => job.isSaved).length;
    const topCount = jobs.filter((job) => (job.aiMatch?.score ?? 0) >= 70).length;
    const trackedCount = jobs.filter((job) => job.isTracked || job.applicationStatus === "tracked").length + Array.from(applied).filter((id) => !jobs.some((job) => job._id === id)).length;

    return { allCount, savedCount, topCount, trackedCount };
  }, [jobs, applied]);

  const displayed = jobs.filter((j) => {
    if (tab === "saved") return j.isSaved;
    if (tab === "top") return (j.aiMatch?.score ?? 0) >= 70;
    return true;
  }).filter((job) => {
    const score = job.aiMatch?.score;
    if (minScore && minScore !== "0" && score != null && score < Number(minScore)) return false;
    if (titleFilter && !job.title?.toLowerCase().includes(titleFilter.toLowerCase())) return false;
    if (remoteFilter !== "all") {
      if (remoteFilter === "remote" && !job.isRemote) return false;
      if (remoteFilter === "onsite" && job.isRemote) return false;
    }
    if (techFilter && !(job.skills || []).some((s) => String(s).toLowerCase().includes(techFilter.toLowerCase()))) return false;
    return true;
  });

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Find Jobs</div>
        <div className="page-sub">AI-powered job matching — we score every listing against your resume</div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {searching && (
        <div className="card mb-20 glass-panel" style={{ padding: "14px 16px", color: "#cbd5e1" }}>
          <span className="spinner" style={{ marginRight: 10 }} /> Searching for jobs and scoring matches…
        </div>
      )}

      <div className="card mb-20 glass-panel">
        <div className="card-title">Search Jobs</div>
        <form onSubmit={handleSearch}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Resume (for AI matching)</label>
              <select className="form-select" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
                <option value="">No resume</option>
                {resumes.map((r) => (
                  <option key={r._id} value={r._id}>{r.parsed?.name || r.fileName}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Job Title / Keywords</label>
              <input className="form-input" placeholder="e.g. React Developer, Data Engineer…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Location</label>
              <input className="form-input" placeholder="e.g. New York, London, Remote" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Job Type</label>
              <select className="form-select" value={jobType} onChange={(e) => setJobType(e.target.value)}>
                <option value="">Any</option>
                <option value="FULLTIME">Full-time</option>
                <option value="PARTTIME">Part-time</option>
                <option value="CONTRACTOR">Contract</option>
                <option value="INTERN">Internship</option>
              </select>
            </div>
            <div className="form-group" style={{ display: "flex", alignItems: "flex-end" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", paddingBottom: 9 }}>
                <input type="checkbox" checked={isRemote} onChange={(e) => setIsRemote(e.target.checked)} />
                <span className="form-label" style={{ marginBottom: 0 }}>Remote Only</span>
              </label>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Title filter</label>
              <input className="form-input" placeholder="MERN, GenAI, Frontend..." value={titleFilter} onChange={(e) => setTitleFilter(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Remote type</label>
              <select className="form-select" value={remoteFilter} onChange={(e) => setRemoteFilter(e.target.value)}>
                <option value="all">All</option>
                <option value="remote">Remote</option>
                <option value="onsite">Onsite</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Technology</label>
              <input className="form-input" placeholder="React, Node, AWS" value={techFilter} onChange={(e) => setTechFilter(e.target.value)} />
            </div>
          </div>
          <button className="btn btn-primary" type="submit" disabled={searching}>
            {searching ? <><span className="spinner" /> Searching & Scoring with AI…</> : "🔍 Search Jobs"}
          </button>
          {searching && resumeId && (
            <span className="text-muted text-sm" style={{ marginLeft: 12 }}>
              Fetching jobs and running AI match scoring — this takes ~30 seconds…
            </span>
          )}
        </form>
      </div>

      {jobs.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-16">
            <div className="tabs" style={{ marginBottom: 0 }}>
              {[
                { key: "all", label: `All (${counts.allCount})` },
                { key: "top", label: `Top Matches (${counts.topCount})` },
                { key: "saved", label: `Saved (${counts.savedCount})` },
              ].map((t) => (
                <div key={t.key} className={`tab ${tab === t.key ? "active" : ""}`} onClick={() => setTab(t.key)}>
                  {t.label}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-8">
              <label className="form-label" style={{ marginBottom: 0, fontSize: 12 }}>Min Score:</label>
              <input
                className="form-input"
                type="number"
                min="0" max="100"
                placeholder="0"
                value={minScore}
                onChange={(e) => setMinScore(e.target.value)}
                style={{ width: 70 }}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: 16 }}>
            {displayed
              .filter((j) => {
                const score = j.aiMatch?.score;
                if (!minScore || minScore === "0") return true;
                return score == null || score >= parseInt(minScore);
              })
              .map((job) => (
                <div key={job._id} style={{ position: "relative" }}>
                  {applied.has(job._id) && (
                    <div className="badge badge-green" style={{ position: "absolute", top: 12, right: 12, zIndex: 1 }}>
                      ✓ Tracked
                    </div>
                  )}
                  <JobCard
                    job={job}
                    resumeId={resumeId}
                    onSave={handleSave}
                    onHide={handleHide}
                    onApply={handleApplied}
                  />
                </div>
              ))}
          </div>
        </>
      )}

      {!searching && !error && jobs.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">🔍</div>
          <div className="empty-state-text">No jobs yet</div>
          <div className="empty-state-sub">Search above to find and AI-score job listings</div>
        </div>
      )}
    </div>
  );
}
