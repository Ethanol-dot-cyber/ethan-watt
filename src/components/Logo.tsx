import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-8 w-8", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M26 14h12v12h12v12H38v12H26V38H14V26h12z" className="fill-primary-foreground" />
      <circle cx="48" cy="48" r="7" className="fill-teal stroke-primary" strokeWidth="3" />
    </svg>
  );
}

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className={cn("text-lg font-bold tracking-tight", inverted ? "text-primary-foreground" : "text-foreground")}>
        Med<span className={inverted ? "text-teal" : "text-primary"}>Estimate</span>
      </span>
    </span>
  );
}
