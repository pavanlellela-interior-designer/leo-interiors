import { AnimatePresence, m } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { StudioProfileProvider, useStudioProfile } from "./StudioProfileContext";

function ProfileStatus() {
  const { error } = useStudioProfile();
  return error ? (
    <p className="public-data-warning" role="status">
      Live profile content could not be loaded: {error}
    </p>
  ) : null;
}

function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 560);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;

  return (
    <button
      className="back-to-top"
      type="button"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <ArrowUp size={18} aria-hidden="true" />
    </button>
  );
}

export function PublicLayout() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    let hashScroll: number | undefined;
    if (hash) {
      hashScroll = window.setTimeout(() => {
        document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
      }, 260);
    } else if (window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
    return () => {
      if (hashScroll !== undefined) window.clearTimeout(hashScroll);
    };
  }, [pathname, hash]);

  return (
    <StudioProfileProvider>
      <div className="public-site">
        <a className="skip-link" href="#page-content">Skip to content</a>
        <SiteHeader />
        <ProfileStatus />
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={pathname}
            id="page-content"
            tabIndex={-1}
            className="route-transition"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: "easeOut" }}
          >
            <Suspense fallback={<div className="route-loading" role="status">Loading page…</div>}>
              <Outlet />
            </Suspense>
          </m.div>
        </AnimatePresence>
        <SiteFooter />
        <BackToTop />
      </div>
    </StudioProfileProvider>
  );
}
