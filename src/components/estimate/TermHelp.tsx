import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GLOSSARY, type GlossaryEntry, type Term } from "@/lib/estimate/glossary";
import { cn } from "@/lib/utils";

/** Info button that opens a plain-English definition on tap or click. */
export function TermHelp({ term, className }: { term: Term; className?: string }) {
  const entry: GlossaryEntry = GLOSSARY[term];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={entry.question}
          className={cn(
            "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full align-middle text-primary transition-colors duration-200",
            "hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <Info className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} className="w-72 text-left text-sm font-normal normal-case tracking-normal">
        <p className="font-semibold text-foreground">{entry.title}</p>
        <p className="mt-1 text-muted-foreground">{entry.definition}</p>
        {entry.example && (
          <p className="mt-3 rounded-lg bg-secondary px-3 py-2 text-secondary-foreground">{entry.example}</p>
        )}
        {entry.items && (
          <dl className="mt-3 space-y-2">
            {entry.items.map((item) => (
              <div key={item.name}>
                <dt className="inline font-semibold text-foreground">{item.name}: </dt>
                <dd className="inline text-muted-foreground">{item.text}</dd>
              </div>
            ))}
          </dl>
        )}
      </PopoverContent>
    </Popover>
  );
}
