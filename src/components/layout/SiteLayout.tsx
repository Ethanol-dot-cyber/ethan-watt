import { useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { SiteNav } from "./SiteNav";
import { SiteFooter } from "./SiteFooter";
import { useAuth } from "@/hooks/useAuth";
import { takeNextPath } from "@/lib/next-path";

export function SiteLayout() {
  const { pathname, hash } = useLocation();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Section links such as /#estimate scroll to their section; other page changes start at the top.
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  // After signing in, continue to the page the visitor was heading to.
  useEffect(() => {
    if (!user) return;
    const next = takeNextPath();
    if (next) navigate(next, { replace: true });
  }, [user, navigate]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <SiteNav />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
