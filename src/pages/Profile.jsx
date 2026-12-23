import { useEffect, useState } from "react";
import { getProfile, updateProfile, syncProfileFromResume } from "../api";

const emptyProfile = {
  name: "",
  email: "",
  phone: "",
  location: "",
  preferredLocations: "",
  currentRole: "",
  yearsOfExperience: 0,
  education: "",
  skills: "",
  technicalSkills: "",
  softSkills: "",
  projects: "",
  certifications: "",
  workExperience: "",
  preferredJobTitles: "",
  preferredTechnologies: "",
  preferredSalaryRange: { min: 0, max: 0, currency: "USD" },
  noticePeriod: "",
  remotePreference: "any",
  employmentType: "Any",
  portfolioUrl: "",
  githubUrl: "",
  linkedInUrl: "",
  jobAlertsEnabled: false,
};

function makeProfileView(profile) {
  return {
    ...emptyProfile,
    ...profile,
    preferredLocations: Array.isArray(profile?.preferredLocations) ? profile.preferredLocations.join(", ") : "",
    education: Array.isArray(profile?.education) ? profile.education.map((edu) => `${edu.degree || ""} ${edu.field || ""} @ ${edu.institution || ""}`.trim()).join("\n") : "",
    skills: Array.isArray(profile?.skills) ? profile.skills.join(", ") : "",
    technicalSkills: Array.isArray(profile?.technicalSkills) ? profile.technicalSkills.join(", ") : "",
    softSkills: Array.isArray(profile?.softSkills) ? profile.softSkills.join(", ") : "",
    projects: Array.isArray(profile?.projects) ? profile.projects.map((p) => `${p.name || "Project"}: ${p.description || ""}`).join("\n") : "",
    certifications: Array.isArray(profile?.certifications) ? profile.certifications.map((c) => `${c.name || ""} (${c.issuer || ""})`).join("\n") : "",
    workExperience: Array.isArray(profile?.workExperience) ? profile.workExperience.map((w) => `${w.title || ""} @ ${w.company || ""}`).join("\n") : "",
    preferredJobTitles: Array.isArray(profile?.preferredJobTitles) ? profile.preferredJobTitles.join(", ") : "",
    preferredTechnologies: Array.isArray(profile?.preferredTechnologies) ? profile.preferredTechnologies.join(", ") : "",
    preferredSalaryRange: profile?.preferredSalaryRange || { min: 0, max: 0, currency: "USD" },
  };
}

export default function Profile() {
  const [original, setOriginal] = useState({});
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    try {
      const res = await getProfile();
      setOriginal(res.data.profile || {});
      setProfile(makeProfileView(res.data.profile || {}));
    } catch (err) {
      setError(err.response?.data?.message || "Could not load profile");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const payload = {
        ...profile,
        preferredLocations: profile.preferredLocations
          ? profile.preferredLocations.split(",").map((v) => v.trim()).filter(Boolean)
          : [],
        skills: profile.skills ? profile.skills.split(",").map((v) => v.trim()).filter(Boolean) : [],
        technicalSkills: profile.technicalSkills ? profile.technicalSkills.split(",").map((v) => v.trim()).filter(Boolean) : [],
        softSkills: profile.softSkills ? profile.softSkills.split(",").map((v) => v.trim()).filter(Boolean) : [],
        preferredJobTitles: profile.preferredJobTitles ? profile.preferredJobTitles.split(",").map((v) => v.trim()).filter(Boolean) : [],
        preferredTechnologies: profile.preferredTechnologies ? profile.preferredTechnologies.split(",").map((v) => v.trim()).filter(Boolean) : [],
        yearsOfExperience: Number(profile.yearsOfExperience || 0),
        preferredSalaryRange: {
          min: Number(profile.preferredSalaryRange?.min || 0),
          max: Number(profile.preferredSalaryRange?.max || 0),
          currency: profile.preferredSalaryRange?.currency || "USD",
        },
      };

      const previous = makeProfileView(original);
      const parsers = {
        education: line => { const [degree, institution] = line.split(" @ "); return { degree, institution }; },
        workExperience: line => { const [title, company] = line.split(" @ "); return { title, company }; },
        projects: line => { const [name, ...rest] = line.split(": "); return { name, description: rest.join(": ") }; },
        certifications: line => { const [name, issuer] = line.replace(/\)$/, "").split(" ("); return { name, issuer }; },
      };
      for (const [key, parse] of Object.entries(parsers)) {
        if (profile[key] === previous[key]) delete payload[key];
        else payload[key] = profile[key].split("\n").map(v => v.trim()).filter(Boolean).map(parse);
      }
      const res = await updateProfile(payload);
      setOriginal(res.data.profile || {});
      setProfile(makeProfileView(res.data.profile || payload));
      setMessage("Profile saved successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Profile update failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncFromResume() {
    setMessage("");
    setError("");
    try {
      const res = await syncProfileFromResume();
      setOriginal(res.data.profile || {});
      setProfile(makeProfileView(res.data.profile || {}));
      setMessage("Profile synced from the latest parsed resume.");
    } catch (err) {
      setError(err.response?.data?.message || "Sync failed");
    }
  }

  if (loading) return <div className="text-muted" style={{ padding: 40 }}>Loading profile…</div>;

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Profile</div>
        <div className="page-sub">Manage your master profile and job preferences</div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card mb-20">
        <div className="flex items-center justify-between mb-16">
          <div className="card-title" style={{ marginBottom: 0 }}>Candidate Profile</div>
          <button className="btn btn-outline btn-sm" onClick={handleSyncFromResume}>Sync from resume</button>
        </div>

        <form onSubmit={handleSave}>
          <div className="grid-2" style={{ gap: 16 }}>
            <div>
              <div className="form-group">
                <label className="form-label">Full name</label>
                <input className="form-input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Location</label>
                <input className="form-input" value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Preferred locations</label>
                <input className="form-input" value={profile.preferredLocations} onChange={(e) => setProfile({ ...profile, preferredLocations: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Current role</label>
                <input className="form-input" value={profile.currentRole} onChange={(e) => setProfile({ ...profile, currentRole: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Years of experience</label>
                <input className="form-input" type="number" min="0" value={profile.yearsOfExperience} onChange={(e) => setProfile({ ...profile, yearsOfExperience: Number(e.target.value) })} />
              </div>

              <div className="form-group">
                <label className="form-label">Notice period</label>
                <input className="form-input" value={profile.noticePeriod} onChange={(e) => setProfile({ ...profile, noticePeriod: e.target.value })} />
              </div>
            </div>

            <div>
              <div className="form-group">
                <label className="form-label">Preferred job titles</label>
                <input className="form-input" value={profile.preferredJobTitles} onChange={(e) => setProfile({ ...profile, preferredJobTitles: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Preferred technologies</label>
                <input className="form-input" value={profile.preferredTechnologies} onChange={(e) => setProfile({ ...profile, preferredTechnologies: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Skills</label>
                <input className="form-input" value={profile.skills} onChange={(e) => setProfile({ ...profile, skills: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Technical skills</label>
                <input className="form-input" value={profile.technicalSkills} onChange={(e) => setProfile({ ...profile, technicalSkills: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Soft skills</label>
                <input className="form-input" value={profile.softSkills} onChange={(e) => setProfile({ ...profile, softSkills: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Education</label>
                <textarea className="form-textarea" value={profile.education} onChange={(e) => setProfile({ ...profile, education: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="grid-2 mt-16" style={{ gap: 16 }}>
            <div>
              <div className="form-group">
                <label className="form-label">Work experience</label>
                <textarea className="form-textarea" value={profile.workExperience} onChange={(e) => setProfile({ ...profile, workExperience: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Projects</label>
                <textarea className="form-textarea" value={profile.projects} onChange={(e) => setProfile({ ...profile, projects: e.target.value })} />
              </div>
            </div>

            <div>
              <div className="form-group">
                <label className="form-label">Certifications</label>
                <textarea className="form-textarea" value={profile.certifications} onChange={(e) => setProfile({ ...profile, certifications: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label">Preferred salary range</label>
                <div className="form-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <input className="form-input" type="number" value={profile.preferredSalaryRange.min} onChange={(e) => setProfile({ ...profile, preferredSalaryRange: { ...profile.preferredSalaryRange, min: Number(e.target.value) } })} placeholder="Min" />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <input className="form-input" type="number" value={profile.preferredSalaryRange.max} onChange={(e) => setProfile({ ...profile, preferredSalaryRange: { ...profile.preferredSalaryRange, max: Number(e.target.value) } })} placeholder="Max" />
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Remote preference</label>
                <select className="form-select" value={profile.remotePreference} onChange={(e) => setProfile({ ...profile, remotePreference: e.target.value })}>
                  <option value="any">Any</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">Onsite</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Employment type</label>
                <select className="form-select" value={profile.employmentType} onChange={(e) => setProfile({ ...profile, employmentType: e.target.value })}>
                  <option value="Any">Any</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                  <option value="Freelance">Freelance</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid-2 mt-16" style={{ gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Portfolio URL</label>
              <input className="form-input" value={profile.portfolioUrl} onChange={(e) => setProfile({ ...profile, portfolioUrl: e.target.value })} />
            </div>

            <div className="form-group">
              <label className="form-label">GitHub URL</label>
              <input className="form-input" value={profile.githubUrl} onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })} />
            </div>

            <div className="form-group">
              <label className="form-label">LinkedIn URL</label>
              <input className="form-input" value={profile.linkedInUrl} onChange={(e) => setProfile({ ...profile, linkedInUrl: e.target.value })} />
            </div>
          </div>

          <div className="form-group mt-16">
            <label className="flex items-center" style={{ gap: 10 }}>
              <input type="checkbox" checked={Boolean(profile.jobAlertsEnabled)} onChange={(e) => setProfile({ ...profile, jobAlertsEnabled: e.target.checked })} />
              <span className="form-label" style={{ margin: 0 }}>Enable scheduled job alerts (Premium or Pro)</span></label>
            <label style={{display:"flex", gap:8, marginTop:16}}>
              <input type="checkbox" disabled={!profile.jobAlertsEnabled} checked={Boolean(profile.prepareMatches && profile.jobAlertsEnabled)} onChange={e => setProfile({...profile, prepareMatches:e.target.checked})} />
              <span>Pro · Prepare up to five new matches per run with my latest parsed résumé. I’ll review and submit each application.</span>
            </label>
            <div className="text-xs text-muted" style={{ marginTop: 6 }}>Job Orbit checks for matching listings when the service is awake and six hours have passed since the last check and adds new matches to Find Jobs. Complete each application on the employer’s website.</div>
          </div>

          <div className="mt-16">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
