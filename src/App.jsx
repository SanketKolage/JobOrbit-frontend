import { Routes, Route, NavLink, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import Dashboard from "./pages/Dashboard";
import Upload from "./pages/Upload";
import Jobs from "./pages/Jobs";
import Applications from "./pages/Applications";
import ApplicationDetail from "./pages/ApplicationDetail";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import { getCurrentUser } from "./api";

const NAV = [
  { to: "/", icon: "📊", label: "Dashboard" },
  { to: "/upload", icon: "📄", label: "Resume" },
  { to: "/profile", icon: "👤", label: "Profile" },
  { to: "/jobs", icon: "🔍", label: "Find Jobs" },
  { to: "/applications", icon: "📋", label: "Applications" },
];

function Sidebar({ onLogout }) {
  return (
    <nav className="sidebar">
      <div className="sidebar-logo">Auto<span>Apply</span> 🚀</div>
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === "/"}
          className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
        >
          <span className="nav-icon">{n.icon}</span>
          {n.label}
        </NavLink>
      ))}
      <button className="btn btn-outline btn-sm" style={{ marginTop: 20 }} onClick={onLogout}>Logout</button>
    </nav>
  );
}

function AppShell({ user, onLogout }) {
  return (
    <div className="app-layout">
      <Sidebar onLogout={onLogout} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/applications/:id" element={<ApplicationDetail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("job_applier_token");
    if (!token) {
      setLoading(false);
      return;
    }

    getCurrentUser()
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem("job_applier_token");
      })
      .finally(() => setLoading(false));
  }, []);

  function handleAuthSuccess(payload) {
    localStorage.setItem("job_applier_token", payload.token);
    setUser(payload.user);
  }

  function handleLogout() {
    localStorage.removeItem("job_applier_token");
    setUser(null);
  }

  if (loading) {
    return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", color: "#cbd5e1" }}>Loading…</div>;
  }

  if (!user) {
    return <Login onAuthSuccess={handleAuthSuccess} />;
  }

  return <AppShell user={user} onLogout={handleLogout} />;
}
