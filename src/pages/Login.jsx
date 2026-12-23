import LaunchInfo from "./LaunchInfo";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { login as loginRequest, signup as signupRequest } from "../api";

export default function Login({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [code,setCode] = useState("");
  const [notice,setNotice] = useState("");
  const recovering = mode === "request" || mode === "reset";
  function changeMode(next) {
    setError(""); setNotice(""); setCode("");
    setForm(current=>({...current,password:""}));
    setMode(next);
  }
  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      if (mode === "request") {
        const {data}=await api.post("/auth/forgot-password",{email:form.email});
        changeMode("reset");
        setNotice(data.message);
        return;
      }
      if (mode === "reset") {
        const {data}=await api.post("/auth/reset-password",{email:form.email,code:code.trim(),password:form.password});
        changeMode("login");
        setNotice(data.message);
        return;
      }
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
    <div className="orbit-entry">
      <LaunchInfo />
      <div className="card orbit-login">
        <div className="sidebar-logo" style={{marginBottom:12}}>Job<span>Orbit</span></div>
        <p style={{marginBottom:20}}>Find openings, compare your résumé and track your applications.</p>
        <div className="page-title" style={{ marginBottom: 18 }}>{recovering ? "Reset your password" : mode === "login" ? "Welcome back" : "Create your account"}</div>

        {!recovering && <div className="tabs" style={{ marginBottom: 20 }}>
          {["login","signup"].map(item=><button key={item} type="button" disabled={busy} className={`tab ${mode === item ? "active" : ""}`} onClick={() => changeMode(item)}>{item==="login"?"Login":"Sign up"}</button>)}
        </div>}
        {notice && <p role="status" className="alert alert-success">{notice}</p>}
        {mode==="request" && <p style={{marginBottom:16}}>Enter your account email to receive a code valid for 15 minutes.</p>}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div className="form-group">
              <label className="form-label">Name</label>
              <input
                className="form-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                aria-label="Name" required placeholder="Jane Doe"
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              aria-label="Email" type="email" required autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
          </div>

          {mode==="reset" && <label className="form-group" style={{display:"block"}}>
            <span className="form-label">Email code</span>
            <input className="form-input" required autoComplete="one-time-code" placeholder="Paste the code from your email" value={code} onChange={e=>setCode(e.target.value)} />
          </label>}
          {mode!=="request" && <div className="form-group">
            <label className="form-label">{mode==="reset"?"New password":"Password"}</label>
            <input
              className="form-input"
              aria-label={mode==="reset"?"New password":"Password"} type="password" required autoComplete={mode==="login"?"current-password":"new-password"} minLength={mode !== "login" ? 10 : 1}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={mode !== "login" ? "At least 10 characters" : "Password"}
            />
          </div>}

          <button className="btn btn-primary w-full" type="submit" disabled={busy}>
            {busy ? "Please wait…" : ({login:"Login",signup:"Create account",request:"Email my code",reset:"Update password"})[mode]}
          </button>
        </form>
        {mode !== "signup" && <button type="button" disabled={busy} style={{marginTop:12}} className="btn btn-outline w-full" onClick={()=>changeMode(recovering?"login":"request")}>{recovering?"Back to login":"Forgot password?"}</button>}
        {mode === "reset" && <button type="button" disabled={busy} className="btn btn-outline w-full" onClick={()=>changeMode("request")}>Request another code</button>}
        <p className="text-muted" style={{marginTop:18}}>Start free · Premium ₹149/month · Pro ₹249/month</p>
        <a href="#/help" style={{display:"inline-block",marginTop:12,color:"#93c5fd",textDecoration:"underline"}}>Plans, refunds, privacy and support</a>
      </div>
    </div>
  );
}
