import { useState, useEffect, useRef } from "react";
import { uploadResume, getResumes, deleteResume } from "../api";

export default function Upload() {
  const [resumes, setResumes] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [selected, setSelected] = useState(null);
  const inputRef = useRef();

  useEffect(() => { fetchResumes(); }, []);

  async function fetchResumes() {
    try {
      const res = await getResumes();
      setResumes(res.data.resumes || []);
    } catch {}
  }

  async function handleFile(file) {
    if (!file) return;
    setError(""); setSuccess(""); setUploading(true); setProgress(0);

    const formData = new FormData();
    formData.append("resume", file);

    try {
      const result = await uploadResume(formData, (e) => {
        setProgress(Math.round((e.loaded / e.total) * 100));
      });
      setSuccess(result.data.message || "Resume uploaded.");
      fetchResumes();
    } catch (err) {
      setError(err.response?.data?.message || "Upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files[0]);
  }

  async function handleDelete(id) {
    if (!confirm("Delete this resume?")) return;
    await deleteResume(id);
    fetchResumes();
    if (selected?._id === id) setSelected(null);
  }

  const p = selected?.parsed;

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Resume Manager</div>
        <div className="page-sub">Your résumé text is processed by an external AI provider. Remove sensitive information before uploading.</div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Upload area */}
      <div
        className={`upload-area mb-16 ${dragOver ? "drag-over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current.click()}
      >
        <input ref={inputRef} type="file" accept=".pdf,.docx,.doc,.txt" hidden onChange={(e) => handleFile(e.target.files[0])} />
        {uploading ? (
          <>
            <div className="spinner" style={{ width: 36, height: 36, margin: "0 auto 12px" }} />
            <div className="upload-text">Uploading & parsing with AI…</div>
            <div className="progress-bar mt-12" style={{ maxWidth: 300, margin: "12px auto 0" }}>
              <div className="progress-fill" style={{ width: `${progress}%`, background: "#2563eb" }} />
            </div>
          </>
        ) : (
          <>
            <div className="upload-icon">📄</div>
            <div className="upload-text">Drop your resume here or click to browse</div>
            <div className="upload-sub">PDF, DOCX, DOC, TXT · Max 10MB</div>
          </>
        )}
      </div>

      {/* Saved resumes */}
      {resumes.length > 0 && (
        <div className="card mb-20">
          <div className="card-title">Saved Resumes</div>
          {resumes.map((r) => (
            <div key={r._id} className="flex items-center gap-12" style={{ padding: "10px 0", borderBottom: "1px solid #1e2535" }}>
              <div style={{ fontSize: 24 }}>📄</div>
              <div style={{ flex: 1 }}>
                <div className="font-600 text-sm">{r.parsed?.name || r.fileName}</div>
                <div className="text-xs text-muted">{r.fileName} · {new Date(r.createdAt).toLocaleDateString()}</div>
              </div>
              <span className={`badge ${r.status === "parsed" ? "badge-green" : r.status === "error" ? "badge-red" : "badge-yellow"}`}>
                {r.status}
              </span>
              <button className="btn btn-outline btn-sm" onClick={() => setSelected(r)}>View</button>
              <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r._id)}>Delete</button>
            </div>
          ))}
        </div>
      )}

      {/* Parsed profile view */}
      {selected && p && (
        <div className="card">
          <div className="flex items-center justify-between mb-16">
            <div className="card-title" style={{ marginBottom: 0 }}>Parsed Profile — {p.name}</div>
            <button className="btn btn-outline btn-sm" onClick={() => setSelected(null)}>Close</button>
          </div>

          <div className="grid-2" style={{ gap: 20 }}>
            <div>
              <div className="text-muted text-xs mb-8">CONTACT</div>
              <div className="text-sm">{p.email}</div>
              <div className="text-sm">{p.phone}</div>
              <div className="text-sm">{p.location}</div>
              {p.linkedIn && <div className="text-sm text-blue">{p.linkedIn}</div>}
              {p.github && <div className="text-sm text-blue">{p.github}</div>}

              <div className="text-muted text-xs mb-8 mt-16">SENIORITY</div>
              <span className="badge badge-purple">{p.seniorityLevel}</span>
              <span className="text-muted text-sm" style={{ marginLeft: 8 }}>{p.totalYearsExperience} yrs exp</span>

              <div className="text-muted text-xs mb-8 mt-16">SKILLS</div>
              <div>{(p.skills || []).map(s => <span key={s} className="tag">{s}</span>)}</div>

              <div className="text-muted text-xs mb-8 mt-12">TECH STACK</div>
              <div>{(p.techStack || []).map(s => <span key={s} className="tag" style={{ background: "#1e3a6e", color: "#60a5fa" }}>{s}</span>)}</div>
            </div>

            <div>
              <div className="text-muted text-xs mb-8">EXPERIENCE</div>
              {(p.experience || []).map((e, i) => (
                <div key={i} style={{ marginBottom: 12 }}>
                  <div className="font-600 text-sm">{e.title}</div>
                  <div className="text-xs text-muted">{e.company} · {e.startDate} – {e.endDate}</div>
                  {(e.highlights || []).slice(0, 2).map((h, j) => (
                    <div key={j} className="text-xs text-muted" style={{ marginTop: 3 }}>• {h}</div>
                  ))}
                </div>
              ))}

              <div className="text-muted text-xs mb-8 mt-12">EDUCATION</div>
              {(p.education || []).map((e, i) => (
                <div key={i} style={{ marginBottom: 8 }}>
                  <div className="font-600 text-sm">{e.degree} in {e.field}</div>
                  <div className="text-xs text-muted">{e.institution} · {e.graduationYear}</div>
                </div>
              ))}

              <div className="text-muted text-xs mb-8 mt-12">TARGET ROLES</div>
              <div>{(p.targetRoles || []).map(r => <span key={r} className="tag">{r}</span>)}</div>
            </div>
          </div>

          {p.summary && (
            <div style={{ marginTop: 16 }}>
              <div className="text-muted text-xs mb-8">AI SUMMARY</div>
              <div className="text-sm" style={{ color: "#94a3b8", lineHeight: 1.6 }}>{p.summary}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
