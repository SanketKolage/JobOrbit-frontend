import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login as loginRequest, signup as signupRequest } from "../api";

export default function Login({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      const payload = mode === "login"
        ? await loginRequest({ email: form.email, password: form.password })
        : await signupRequest({ name: form.name, email: form.email, password: form.password });

      if (payload?.data?.token && onAuthSuccess) {
        onAuthSuccess(payload.data);
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b1020" }}>
      <div className="card" style={{ width: 420, maxWidth: "90vw" }}>
        <div className="sidebar-logo" style={{marginBottom:12}}>Job<span>Orbit</span></div>
        <p style={{marginBottom:20}}>Find openings, compare your résumé and track your applications.</p>
        <div className="page-title" style={{ marginBottom: 18 }}>{mode === "login" ? "Welcome back" : "Create your account"}</div>

        <div className="tabs" style={{ marginBottom: 20 }}>
          <div className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>Login</div>
          <div className={`tab ${mode === "signup" ? "active" : ""}`} onClick={() => setMode("signup")}>Sign up</div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div className="form-group">
              <label className="form-label">Name</label>
              <input
                className="form-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Jane Doe"
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password" required minLength={mode === "signup" ? 10 : 1}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={mode === "signup" ? "At least 10 characters" : "Password"}
            />
          </div>

          <button className="btn btn-primary w-full" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Login" : "Create account"}
          </button>
        </form>
        <p className="text-muted" style={{marginTop:18}}>Start free · Premium ₹149/month · Pro ₹249/month</p>
      </div>
    </div>
  );
}
