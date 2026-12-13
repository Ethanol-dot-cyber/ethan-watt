import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { to: "/#estimate", label: "Estimate my costs" },
      { to: "/#features", label: "Features" },
      { to: "/dashboard", label: "Dashboard" },
    ],
  },
  {
    title: "Company",
    links: [
      { to: "/#about", label: "About us" },
      { to: "/login", label: "Login" },
    ],
  },
  {
    title: "Resources",
    links: [
      { to: "/#how-it-works", label: "How it works" },
      { to: "/#terms", label: "Insurance terms explained" },
    ],
  },
];

const footerLink =
  "rounded-sm text-sm text-navy-muted transition-colors duration-200 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal";

export function SiteFooter() {
  return (
    <footer className="bg-navy text-primary-foreground">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Logo inverted />
          <p className="mt-4 text-sm text-navy-muted">
            Clear, personalized estimates of what you'll pay for medical care, so the bill is never the surprise.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-semibold">{col.title}</h2>
            <ul className="mt-4 space-y-3">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link to={l.to} className={footerLink}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-primary-foreground/10">
        <div className="container flex flex-col gap-3 py-6 text-sm text-navy-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} MedEstimate. Illustrative estimates only.</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>Privacy Policy</li>
            <li>Terms of Service</li>
            <li>Contact</li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
