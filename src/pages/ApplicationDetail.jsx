import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  getApplication,
  getPlans,
  generateCoverLetter,
  updateCoverLetter,
  generateTailoring,
  sendApplicationEmail,
  addFollowUp,
  addInterview,
  updateAppStatus,
} from "../api";

export default function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Email send modal
  const [emailModal, setEmailModal] = useState(false);
  const [canSend, setCanSend] = useState(false);
  useEffect(()=>{
    if (emailModal) getPlans().then(({data}) => setCanSend(data.mode==="live")).catch(()=>setCanSend(false));
  },[emailModal]);
  const [emailTo, setEmailTo] = useState("");

  // Interview modal
  const [interviewModal, setInterviewModal] = useState(false);
  const [interview, setInterview] = useState({ scheduledAt: "", type: "video", interviewers: "", notes: "" });

  // Cover letter edit
  const [editingCL, setEditingCL] = useState(false);
  const [clContent, setClContent] = useState("");

  useEffect(() => { fetchApp(); }, [id]);

  async function fetchApp() {
    try {
      const res = await getApplication(id);
      setApp(res.data.application);
      setClContent(res.data.application?.coverLetter?.content || "");
    } finally { setLoading(false); }
  }

  async function run(action, fn) {
    setError(""); setSuccess(""); setBusy(action);
    try {
      await fn();
      await fetchApp();
      setSuccess(`${action} completed successfully!`);
    } catch (err) {
      setError(err.response?.data?.message || `${action} failed.`);
    } finally { setBusy(""); }
  }

  async function handleGenCL() {
    run("Generating cover letter", async () => {
      await generateCoverLetter(id);
    });
  }

  async function handleSaveCL() {
    run("Saving cover letter", async () => {
      await updateCoverLetter(id, clContent);
      setEditingCL(false);
    });
  }

  async function handleGenTailoring() {
    run("Analyzing resume", async () => {
      await generateTailoring(id);
    });
  }

  async function downloadDraft() {
    if (!emailTo) { setError("Enter recipient email."); return; }
    run("Draft download",async()=>{
      const {data}=await sendApplicationEmail(id,emailTo,true);
      const bytes=Uint8Array.from(atob(data.draft), c=>c.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:"message/rfc822"}));
      const link=document.createElement("a");
      link.href=url;link.download="JobOrbit-Application.eml";link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      setEmailModal(false);
    });
  }

  async function handleSendEmail() {
    if (!emailTo) { setError("Enter recipient email."); return; }
    run("Sending email", async () => {
      await sendApplicationEmail(id, emailTo);
      setEmailModal(false);
      setEmailTo("");
    });
  }

  async function handleAddInterview() {
    run("Saving interview", async () => {
      await addInterview(id, {
        ...interview,
        interviewers: interview.interviewers.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setInterviewModal(false);
      setInterview({ scheduledAt: "", type: "video", interviewers: "", notes: "" });
    });
  }

  async function handleStatusChange(status) {
    run("Updating status", async () => {
      await updateAppStatus(id, { status });
    });
  }

  if (loading) return <div className="text-muted" style={{ padding: 40 }}>Loading…</div>;
  if (!app) return <div style={{ padding: 40 }}>Application not found. <button className="btn btn-outline btn-sm" onClick={() => navigate("/applications")}>Back</button></div>;

  const job = app.jobId;
  const resume = app.resumeId;
  const p = resume?.parsed;
  const score = job?.aiMatch?.score;
  const statusOptions = [
    { value: "pending", label: "Pending" },
    { value: "tailored", label: "Tailored" },
    { value: "ready", label: "Ready" },
    { value: "applied", label: "Applied" },
    { value: "viewed", label: "Viewed" },
    { value: "interviewing", label: "Interviewing" },
    { value: "offer", label: "Offer" },
    { value: "approved", label: "Approved" },
    { value: "rejected", label: "Rejected" },
    { value: "withdrawn", label: "Withdrawn" },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-12 mb-16">
        <button className="btn btn-outline btn-sm" onClick={() => navigate("/applications")}>← Back</button>
        <div style={{ flex: 1 }}>
          <div className="page-title">{job?.title} @ {job?.company}</div>
          <div className="text-muted text-sm">{job?.location}{job?.isRemote ? " · Remote" : ""} · {job?.jobType}</div>
        </div>
        {score != null && (
          <div className={`score-circle ${score >= 70 ? "score-high" : score >= 50 ? "score-mid" : "score-low"}`} style={{ width: 56, height: 56, fontSize: 17 }}>
            {score}
          </div>
        )}
        <select className="form-select" style={{ width: "auto" }} value={app.status || "pending"} onChange={(e) => handleStatusChange(e.target.value)}>
          {statusOptions.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="tabs">
        {[
          { key: "overview", label: "Overview" },
          { key: "cover-letter", label: "Cover Letter" },
          { key: "tailoring", label: "Resume Tips" },
          { key: "timeline", label: "Timeline" },
        ].map((t) => (
          <div key={t.key} className={`tab ${tab === t.key ? "active" : ""}`} onClick={() => setTab(t.key)}>
            {t.label}
          </div>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="grid-2" style={{ gap: 20 }}>
          <div>
            <div className="card mb-16">
              <div className="card-title">Job Details</div>
              <div className="text-sm" style={{ lineHeight: 1.6, color: "#94a3b8", maxHeight: 300, overflowY: "auto" }}>
                {job?.description?.substring(0, 800) || "No description available."}
              </div>
              {job?.applyUrl && (
                <a href={job.applyUrl} target="_blank" rel="noreferrer" className="btn btn-success btn-sm mt-12">
                  🔗 Apply on Company Site
                </a>
              )}
            </div>

            {score != null && (
              <div className="card">
                <div className="card-title">AI Match Analysis</div>
                {(job.aiMatch?.strengths || []).map((s, i) => (
                  <div key={i} className="text-sm text-green" style={{ marginBottom: 4 }}>✓ {s}</div>
                ))}
                {(job.aiMatch?.gaps || []).map((g, i) => (
                  <div key={i} className="text-sm text-red" style={{ marginBottom: 4 }}>✗ {g}</div>
                ))}
                {job.aiMatch?.recommendation && (
                  <div className="text-sm text-muted mt-12" style={{ fontStyle: "italic" }}>{job.aiMatch.recommendation}</div>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="card mb-16">
              <div className="card-title">Candidate</div>
              <div className="font-600">{p?.name}</div>
              <div className="text-sm text-muted">{p?.email} · {p?.phone}</div>
              <div className="text-sm text-muted mt-8">{p?.seniorityLevel} · {p?.totalYearsExperience} yrs exp</div>
              <div className="mt-8">{(p?.techStack || []).slice(0, 6).map((s) => <span key={s} className="tag">{s}</span>)}</div>
            </div>

            <div className="card">
              <div className="card-title">Quick Actions</div>
              <div className="flex flex-col gap-8">
                <button className="btn btn-primary w-full" onClick={handleGenCL} disabled={!!busy}>
                  {busy === "Generating cover letter" ? <><span className="spinner" /> Generating…</> : "✨ Generate Cover Letter"}
                </button>
                <button className="btn btn-outline w-full" onClick={handleGenTailoring} disabled={!!busy}>
                  {busy === "Analyzing resume" ? <><span className="spinner" /> Analyzing…</> : "🎯 Get Resume Tips"}
                </button>
                <button className="btn btn-success w-full" onClick={() => {setError("");setEmailModal(true);}} disabled={!app.coverLetter?.content}>
                  Prepare email
                </button>
                <button className="btn btn-outline w-full" onClick={() => setInterviewModal(true)}>
                  📅 Add Interview
                </button>
                <button className="btn btn-success w-full" onClick={() => handleStatusChange("approved")} disabled={busy !== ""}>
                  ✅ Mark Approved
                </button>
                <button className="btn btn-danger w-full" onClick={() => handleStatusChange("rejected")} disabled={busy !== ""}>
                  ❌ Mark Rejected
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COVER LETTER */}
      {tab === "cover-letter" && (
        <div>
          <div className="flex items-center gap-12 mb-16">
            <button className="btn btn-primary" onClick={handleGenCL} disabled={!!busy}>
              {busy === "Generating cover letter" ? <><span className="spinner" /> Generating…</> : "✨ (Re)Generate with AI"}
            </button>
            {app.coverLetter?.content && !editingCL && (
              <button className="btn btn-outline" onClick={() => { setEditingCL(true); setClContent(app.coverLetter.content); }}>
                ✏️ Edit
              </button>
            )}
            {editingCL && (
              <>
                <button className="btn btn-success" onClick={handleSaveCL} disabled={!!busy}>Save</button>
                <button className="btn btn-outline" onClick={() => setEditingCL(false)}>Cancel</button>
              </>
            )}
            {app.coverLetter?.content && (
              <button className="btn btn-outline" onClick={() => { navigator.clipboard.writeText(app.coverLetter.content); setSuccess("Copied to clipboard!"); }}>
                📋 Copy
              </button>
            )}
          </div>

          {!app.coverLetter?.content && !busy && (
            <div className="empty-state">
              <div className="empty-state-icon">✉️</div>
              <div className="empty-state-text">No cover letter yet</div>
              <div className="empty-state-sub">Click "Generate with AI" to create a tailored cover letter</div>
            </div>
          )}

          {app.coverLetter?.content && !editingCL && (
            <div className="cover-letter-box">{app.coverLetter.content}</div>
          )}

          {editingCL && (
            <textarea
              className="form-textarea"
              style={{ minHeight: 500, fontFamily: "inherit", lineHeight: 1.7 }}
              value={clContent}
              onChange={(e) => setClContent(e.target.value)}
            />
          )}

          {app.coverLetter?.generatedAt && (
            <div className="text-xs text-muted mt-12">
              Generated {new Date(app.coverLetter.generatedAt).toLocaleString()}
              {app.coverLetter.customized && " · Manually edited"}
            </div>
          )}
        </div>
      )}

      {/* RESUME TAILORING */}
      {tab === "tailoring" && (
        <div>
          <div className="flex gap-12 mb-16">
            <button className="btn btn-primary" onClick={handleGenTailoring} disabled={!!busy}>
              {busy === "Analyzing resume" ? <><span className="spinner" /> Analyzing…</> : "🎯 Analyze & Get Tips"}
            </button>
          </div>

          {!app.resumeTailoring?.generatedAt && !busy && (
            <div className="empty-state">
              <div className="empty-state-icon">🎯</div>
              <div className="empty-state-text">No tips yet</div>
              <div className="empty-state-sub">AI will analyze the job and suggest resume improvements</div>
            </div>
          )}

          {app.resumeTailoring?.generatedAt && (
            <div className="grid-2" style={{ gap: 16 }}>
              <div className="card">
                <div className="card-title">Priority Actions</div>
                {(app.resumeTailoring.priorityActions || []).map((a, i) => (
                  <div key={i} className="text-sm" style={{ marginBottom: 8, color: "#fbbf24" }}>⚡ {a}</div>
                ))}
                <div className="mt-12">
                  <div className="text-muted text-xs mb-8">ESTIMATED MATCH</div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${app.resumeTailoring.atsScore || 0}%`, background: "#2563eb" }} />
                  </div>
                  <div className="text-sm mt-8">{Number.isFinite(app.resumeTailoring.atsScore) ? app.resumeTailoring.atsScore + "% estimated fit" : "Run the analysis for an updated estimate."}</div>
                </div>
              </div>

              <div className="card">
                <div className="card-title">Keywords to review</div>
                {(app.resumeTailoring.keywordsToAdd || []).map((k) => (
                  <span key={k} className="tag" style={{ background: "#1e3a6e", color: "#60a5fa" }}>{k}</span>
                ))}
                <div className="card-title mt-16">Already Present</div>
                {(app.resumeTailoring.keywordsPresent || []).map((k) => (
                  <span key={k} className="tag" style={{ background: "#14532d", color: "#4ade80" }}>{k}</span>
                ))}
              </div>

              <div className="card" style={{ gridColumn: "1/-1" }}>
                <div className="card-title">Detailed Suggestions</div>
                {(app.resumeTailoring.suggestions || []).map((s, i) => (
                  <div key={i} className="text-sm" style={{ marginBottom: 8, padding: "8px 12px", background: "#0f1117", borderRadius: 6, borderLeft: "3px solid #2563eb" }}>
                    {s}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TIMELINE */}
      {tab === "timeline" && (
        <div>
          <div className="card mb-16">
            <div className="card-title">Application Timeline</div>
            <div className="flex items-center gap-12" style={{ padding: "8px 0", borderBottom: "1px solid #1e2535" }}>
              <div style={{ fontSize: 20 }}>📝</div>
              <div>
                <div className="text-sm font-600">Application Created</div>
                <div className="text-xs text-muted">{new Date(app.createdAt).toLocaleString()}</div>
              </div>
            </div>
            {app.appliedAt && (
              <div className="flex items-center gap-12" style={{ padding: "8px 0", borderBottom: "1px solid #1e2535" }}>
                <div style={{ fontSize: 20 }}>📤</div>
                <div>
                  <div className="text-sm font-600">Applied</div>
                  <div className="text-xs text-muted">{new Date(app.appliedAt).toLocaleString()} via {app.appliedVia}</div>
                </div>
              </div>
            )}
            {(app.followUps || []).map((f, i) => (
              <div key={i} className="flex items-center gap-12" style={{ padding: "8px 0", borderBottom: "1px solid #1e2535" }}>
                <div style={{ fontSize: 20 }}>📞</div>
                <div>
                  <div className="text-sm font-600">Follow-up ({f.type})</div>
                  <div className="text-xs text-muted">{new Date(f.date).toLocaleString()}</div>
                  {f.notes && <div className="text-xs text-muted">{f.notes}</div>}
                </div>
              </div>
            ))}
            {(app.interviews || []).map((iv, i) => (
              <div key={i} className="flex items-center gap-12" style={{ padding: "8px 0", borderBottom: "1px solid #1e2535" }}>
                <div style={{ fontSize: 20 }}>🎤</div>
                <div>
                  <div className="text-sm font-600">Interview ({iv.type})</div>
                  <div className="text-xs text-muted">{new Date(iv.scheduledAt).toLocaleString()}</div>
                  {iv.interviewers?.length > 0 && <div className="text-xs text-muted">With: {iv.interviewers.join(", ")}</div>}
                  {iv.notes && <div className="text-xs text-muted">{iv.notes}</div>}
                </div>
              </div>
            ))}
          </div>

          <button className="btn btn-outline btn-sm" onClick={() => setInterviewModal(true)}>+ Add Interview</button>
        </div>
      )}

      {/* Send Email Modal */}
      {emailModal && (
        <div className="modal-overlay" onClick={() => setEmailModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Application email</div>{error && <p role="alert">{error}</p>}
              <button className="modal-close" onClick={() => setEmailModal(false)}>✕</button>
            </div>
            <div className="alert alert-info">
              {canSend ? "Review your cover letter, résumé and recipient before sending." : "Direct sending is unavailable. Download a draft with your résumé attached to review in your email app."}
            </div>
            <div className="form-group">
              <label className="form-label">Recipient Email (HR / recruiter)</label>
              <input className="form-input" type="email" placeholder="hr@company.com" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} />
            </div>
            <div className="flex gap-8">
              {canSend && <button className="btn btn-primary" onClick={handleSendEmail} disabled={!!busy}>
                {busy === "Sending email" ? <><span className="spinner" /> Sending…</> : "📧 Send Email"}
              </button>}
              <button className="btn btn-outline" disabled={!!busy} onClick={downloadDraft}>Download draft</button>
              <button className="btn btn-outline" onClick={() => setEmailModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Interview Modal */}
      {interviewModal && (
        <div className="modal-overlay" onClick={() => setInterviewModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Add Interview</div>
              <button className="modal-close" onClick={() => setInterviewModal(false)}>✕</button>
            </div>
            <div className="form-group">
              <label className="form-label">Date & Time</label>
              <input className="form-input" type="datetime-local" value={interview.scheduledAt} onChange={(e) => setInterview({ ...interview, scheduledAt: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Type</label>
              <select className="form-select" value={interview.type} onChange={(e) => setInterview({ ...interview, type: e.target.value })}>
                <option value="phone">Phone Screen</option>
                <option value="video">Video Call</option>
                <option value="technical">Technical</option>
                <option value="onsite">Onsite</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Interviewers (comma-separated)</label>
              <input className="form-input" placeholder="John Smith, Jane Doe" value={interview.interviewers} onChange={(e) => setInterview({ ...interview, interviewers: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea className="form-textarea" style={{ minHeight: 80 }} value={interview.notes} onChange={(e) => setInterview({ ...interview, notes: e.target.value })} />
            </div>
            <div className="flex gap-8">
              <button className="btn btn-primary" onClick={handleAddInterview} disabled={!!busy}>
                {busy === "Saving interview" ? <><span className="spinner" /> Saving…</> : "Save Interview"}
              </button>
              <button className="btn btn-outline" onClick={() => setInterviewModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
