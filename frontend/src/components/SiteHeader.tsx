import { AnimatePresence, m } from "framer-motion";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Logo } from "./Logo";
import { useStudioProfile } from "./StudioProfileContext";

const links = [
  { label: "My projects", to: "/projects" },
  { label: "Services", to: "/services" },
  { label: "About me", to: "/about" },
];

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const location = useLocation();
  const { profile } = useStudioProfile();

  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <header className="studio-header">
      <div className="studio-header-inner page-container">
        <Link className="studio-brand flex items-center gap-3" to="/" aria-label={`${profile.brand_name} home`}>
          <Logo className="studio-brand-mark" />
          <span className="studio-brand-copy">
            <strong>{profile.brand_name}</strong>
            <small>{profile.owner_name}</small>
          </span>
        </Link>

        <nav className="studio-nav" aria-label="Main navigation">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => isActive ? "is-active" : undefined}
            >
              {link.label}
            </NavLink>
          ))}
          <NavLink
            to="/contact"
            className={({ isActive }) =>
              `studio-nav-cta${isActive ? " is-active" : ""}`
            }
          >
            Contact me <ArrowUpRight aria-hidden="true" size={15} />
          </NavLink>
        </nav>

        <button
          className="studio-theme-toggle"
          type="button"
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
        >
          {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        <button
          className="studio-menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-primary-nav"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <m.nav
            className="studio-mobile-nav"
            id="mobile-primary-nav"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            {links.map((link) => (
              <NavLink key={link.to} to={link.to}>
                {link.label}
                <ArrowUpRight aria-hidden="true" size={16} />
              </NavLink>
            ))}
            <NavLink to="/contact">
              Contact me
              <ArrowUpRight aria-hidden="true" size={16} />
            </NavLink>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
