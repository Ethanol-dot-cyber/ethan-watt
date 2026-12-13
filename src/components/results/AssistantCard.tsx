import { useEffect, useRef, useState, type FormEvent } from "react";
import { Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/Logo";
import { cn } from "@/lib/utils";
import {
  getProcedure,
  getSettingLabel,
  type EstimateInputs,
  type ProviderEstimate,
} from "@/lib/estimate/data";
import type { CostBreakdown } from "@/lib/estimate/engine";

interface Message {
  role: "user" | "assistant";
  content: string;
}

type Status = "idle" | "submitted" | "streaming";

const SUGGESTIONS = ["Why am I paying this much?", "What does coinsurance mean?", "Which provider costs me the least?"];

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/estimate-assistant`;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const pick = (b: CostBreakdown) => ({
  allowed: b.allowed,
  deductiblePortion: b.deductiblePortion,
  copayPortion: b.copayPortion,
  coinsurancePortion: b.coinsurancePortion,
  patientPays: b.patientPays,
  insurancePays: b.insurancePays,
  oopCapApplied: b.oopCapApplied,
});

/** The assistant only ever sees the calculator's numbers. */
function buildContext(inputs: EstimateInputs, selected: ProviderEstimate, all: ProviderEstimate[]) {
  return {
    procedure: getProcedure(inputs.procedureId).label,
    setting: getSettingLabel(inputs.setting),
    careProvider: selected.provider.name,
    planType: inputs.planType,
    insurer: inputs.insurer,
    plan: {
      deductible: inputs.deductible,
      deductibleMet: inputs.deductibleMet,
      copay: inputs.copay,
      coinsurancePct: inputs.coinsurancePct,
      oopMax: inputs.oopMax,
      oopMet: inputs.oopMet,
    },
    low: pick(selected.low),
    high: pick(selected.high),
    otherProviders: all
      .filter((e) => e.provider.id !== selected.provider.id)
      .map((e) => ({ name: e.provider.name, patientPaysLow: e.low.patientPays, patientPaysHigh: e.high.patientPays })),
  };
}

export function AssistantCard({
  inputs,
  selected,
  all,
}: {
  inputs: EstimateInputs;
  selected: ProviderEstimate;
  all: ProviderEstimate[];
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, status]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const appendToAnswer = (delta: string) =>
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      return [...prev.slice(0, -1), { ...last, content: last.content + delta }];
    });

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || status !== "idle") return;
    const history = [...messages, { role: "user" as const, content: text.slice(0, 2000) }];
    setMessages(history);
    setDraft("");
    setError(null);
    setStatus("submitted");

    const controller = new AbortController();
    abortRef.current = controller;
    let started = false;

    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ estimate: buildContext(inputs, selected, all), messages: history.slice(-20) }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const body = await response.json().catch(() => null);
        throw new Error(typeof body?.error === "string" ? body.error : "The assistant couldn't answer. Please try again.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          let event: { type?: string; delta?: string };
          try {
            event = JSON.parse(line.slice(5));
          } catch {
            continue;
          }
          if (event.type === "response.output_text.delta" && event.delta) {
            if (!started) {
              started = true;
              setStatus("streaming");
              setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
            }
            appendToAnswer(event.delta);
          } else if (event.type === "error" || event.type === "response.failed") {
            throw new Error("The assistant stopped before finishing. Please try again.");
          }
        }
      }
      if (!started) throw new Error("The assistant didn't return an answer. Please try again.");
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(e instanceof Error ? e.message : "The assistant couldn't answer. Please try again.");
      }
    } finally {
      abortRef.current = null;
      setStatus("idle");
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(draft);
  };

  const busy = status !== "idle";

  return (
    <section aria-labelledby="assistant-title" className="flex flex-col rounded-2xl border border-border bg-card shadow-soft">
      <header className="flex items-center gap-3 border-b border-border px-6 py-4">
        <LogoMark className="h-9 w-9" />
        <div>
          <h2 id="assistant-title" className="text-lg font-bold leading-tight">
            AI Assistant
          </h2>
          <p className="text-sm text-muted-foreground">Ask about this estimate. It explains, it doesn't recalculate.</p>
        </div>
      </header>

      <div ref={scrollRef} className="max-h-96 min-h-56 flex-1 space-y-4 overflow-y-auto px-6 py-5" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="text-sm text-muted-foreground">Try a question:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => ask(s)}
                    disabled={busy}
                    className="rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-primary transition-colors duration-200 hover:border-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-primary-foreground">
              <span className="sr-only">You asked: </span>
              {m.content}
            </p>
          ) : (
            <div key={i} className="max-w-[95%] whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              <span className="sr-only">Assistant: </span>
              {m.content}
            </div>
          ),
        )}

        {status === "submitted" && <p className="animate-pulse text-sm text-muted-foreground">Thinking…</p>}
        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <form onSubmit={onSubmit} className="flex gap-2 border-t border-border p-4">
        <label htmlFor="assistant-question" className="sr-only">
          Your question
        </label>
        <Input
          id="assistant-question"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about your estimate…"
          maxLength={2000}
          autoComplete="off"
        />
        {busy ? (
          <Button type="button" variant="outline" size="icon" onClick={() => abortRef.current?.abort()} aria-label="Stop answer">
            <Square aria-hidden="true" />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!draft.trim()} aria-label="Send question" className={cn("shrink-0")}>
            <Send aria-hidden="true" />
          </Button>
        )}
      </form>
    </section>
  );
}
