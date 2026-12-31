import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  GalleryVerticalEnd,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { getNotifications } from "./api";
import { useAdminAuth } from "./Auth";
import { Logo } from "../components/Logo";

const navigation = [
  { label: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard, permission: "enquiries.read" },
  { label: "Clients", path: "/admin/clients", icon: Users, permission: "clients.read" },
  { label: "Enquiries", path: "/admin/enquiries", icon: ClipboardList, permission: "enquiries.read" },
  { label: "Client projects", path: "/admin/projects", icon: BriefcaseBusiness, permission: "projects.read" },
  { label: "My portfolio", path: "/admin/portfolio", icon: GalleryVerticalEnd, permission: "portfolio.read" },
  { label: "My services", path: "/admin/services", icon: BriefcaseBusiness, permission: "services.read" },
  { label: "My profile", path: "/admin/profile", icon: UserRound, permission: "profile.read" },
  { label: "Follow-ups", path: "/admin/follow-ups", icon: CalendarClock, permission: "followups.read" },
  { label: "Reports", path: "/admin/reports", icon: BarChart3, permission: "reports.read" },
  { label: "Settings", path: "/admin/settings", icon: Settings, permission: "enquiries.read" },
];

export function AdminLayout() {
  const { user, signOut } = useAdminAuth();
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const refresh = () => {
      getNotifications()
        .then((result) => {
          if (active) setNotifications(result.unread_count);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : "Could not load notifications.");
        });
    };
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const logout = async () => {
    setSigningOut(true);
    setError("");
    try {
      await signOut();
      navigate("/admin", { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign out.");
    } finally {
      setSigningOut(false);
    }
  };

  const visibleNavigation = navigation.filter((item) =>
    user?.permissions.includes("*") || user?.permissions.includes(item.permission),
  );

  return (
    <div className="admin-app-shell">
      <aside className={`admin-sidebar${menuOpen ? " is-open" : ""}`}>
        <div className="admin-sidebar-brand">
          <a className="brand" href="/">
            <Logo className="brand-mark" />
            <span>LEO Interior Designer<small>PAVAN LELLELA · ADMIN</small></span>
          </a>
          <button className="admin-mobile-close" type="button" aria-label="Close admin menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
        </div>
        <p className="admin-nav-label">PERSONAL WORKSPACE</p>
        <nav className="admin-sidebar-nav" aria-label="Admin navigation">
          {visibleNavigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `admin-sidebar-link${isActive ? " active" : ""}`}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
              {label === "Enquiries" && notifications > 0 && <span className="admin-notification-count">{notifications}</span>}
              <ChevronRight className="admin-nav-arrow" size={14} aria-hidden="true" />
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-user">
            <span className="admin-user-avatar">{user?.email.slice(0, 1).toUpperCase()}</span>
            <span><strong>{user?.email}</strong><small>{user?.role === "admin" ? "Portfolio owner" : "Staff account"}</small></span>
          </div>
          <button className="admin-sidebar-logout" type="button" onClick={logout} disabled={signingOut}>
            <LogOut size={17} aria-hidden="true" /> {signingOut ? "Signing out…" : "Log out"}
          </button>
        </div>
      </aside>
      {menuOpen && <button className="admin-sidebar-scrim" type="button" aria-label="Close admin menu" onClick={() => setMenuOpen(false)} />}
      <div className="admin-workspace">
        <header className="admin-topbar">
          <button className="admin-mobile-menu" type="button" aria-label="Open admin menu" onClick={() => setMenuOpen(true)}><Menu size={21} /></button>
          <div className="admin-breadcrumb"><span>LEO portfolio</span><ChevronRight size={14} /><strong>Management</strong></div>
          <div className="admin-topbar-actions">
            <NavLink to="/admin/enquiries" className="admin-bell" aria-label={`${notifications} new enquiries`}>
              <Bell size={18} aria-hidden="true" />
              {notifications > 0 && <span>{notifications}</span>}
            </NavLink>
            <span className="admin-topbar-role">{user?.role === "admin" ? "ADMIN" : "STAFF"}</span>
          </div>
        </header>
        {error && <p className="admin-banner error-banner" role="alert">{error}</p>}
        <main className="admin-main"><Outlet /></main>
      </div>
    </div>
  );
}
