import { Routes, Route, NavLink, Navigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { BriefcaseBusiness, LayoutDashboard, LogOut, Search, Sparkles, UploadCloud, UserCircle2, CreditCard } from "lucide-react";
import Dashboard from "./pages/Dashboard";
import Upload from "./pages/Upload";
import Jobs from "./pages/Jobs";
import Applications from "./pages/Applications";
import ApplicationDetail from "./pages/ApplicationDetail";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import LaunchInfo from "./pages/LaunchInfo";
import Billing from "./pages/Billing";
import api, { getCurrentUser } from "./api";

const NAV = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/upload", icon: UploadCloud, label: "Resume" },
  { to: "/profile", icon: UserCircle2, label: "Profile" },
  { to: "/jobs", icon: Search, label: "Find Jobs" },
  { to: "/applications", icon: BriefcaseBusiness, label: "Applications" },
  { to: "/billing", icon: CreditCard, label: "Plan & billing" },
];

function Sidebar({ user, onLogout }) {
  return (
    <nav className="sidebar">
      <div className="sidebar-header">
        <div className="brand-mark"><Sparkles size={18} /></div>
        <div>
          <div className="sidebar-logo">Job<span>Orbit</span></div>
          <div className="brand-subtitle">AI Job OS</div>
        </div>
      </div>

      {NAV.map((n) => {
        const Icon = n.icon;
        return (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === "/"}
            className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
          >
            <span className="nav-icon"><Icon size={18} /></span>
            {n.label}
          </NavLink>
        );
      })}

      <div className="sidebar-footer">
        <div className="user-pill">{user?.name || "User"}</div>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>
          <LogOut size={14} /> Logout
        </button>
      </div>
    </nav>
  );
}

function AppShell({ user, onLogout }) {
  return (
    <div className="app-layout">
      <Sidebar user={user} onLogout={onLogout} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/applications/:id" element={<ApplicationDetail />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const location = useLocation();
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

  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener("orbit-expired", expire);
    return () => window.removeEventListener("orbit-expired", expire);
  }, []);

  function handleAuthSuccess(payload) {
    sessionStorage.setItem("orbit_refresh", payload.refreshToken);
    localStorage.setItem("job_applier_token", payload.token);
    setUser(payload.user);
  }

  function handleLogout() {
    const token = localStorage.getItem("job_applier_token");
    api.post("/auth/logout", {}, {headers:{Authorization: "Bearer " + token}}).catch(() => {});
    sessionStorage.removeItem("orbit_refresh");
    localStorage.removeItem("job_applier_token");
    setUser(null);
  }

  if (location.pathname === "/help") return <main className="orbit-help">
    <a href={user?"#/billing":"#/"} className="btn btn-outline">{user?"Back to billing":"Back to sign in"}</a>
    <LaunchInfo expanded />
  </main>;

  if (loading) {
    return <div className="loading-scene">Loading…</div>;
  }

  if (!user) {
    return <Login onAuthSuccess={handleAuthSuccess} />;
  }

  return <AppShell user={user} onLogout={handleLogout} />;
}
