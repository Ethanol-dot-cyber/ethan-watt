import type { ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookmarkCheck, BookmarkPlus, Download, Info, Loader2, Pencil, RotateCcw, Star, StarHalf } from "lucide-react";
import { toast } from "sonner";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AssistantCard } from "@/components/results/AssistantCard";
import { TermHelp } from "@/components/estimate/TermHelp";
import type { Term } from "@/lib/estimate/glossary";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useEstimate } from "@/hooks/useEstimate";
import { cn } from "@/lib/utils";
import {
  PROVIDERS,
  estimateAllProviders,
  getProcedure,
  getSettingLabel,
  parseInputs,
  type EstimateInputs,
  type ProviderEstimate,
} from "@/lib/estimate/data";
import { money, moneyRange } from "@/lib/estimate/format";
import { DISCLAIMER, buildEstimatePdf, downloadBlob } from "@/lib/estimate/pdf";

const card = "rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-7";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) =>
        rating >= i ? (
          <Star key={i} className="h-4 w-4 fill-teal text-teal" aria-hidden="true" />
        ) : rating >= i - 0.5 ? (
          <span key={i} className="relative inline-flex h-4 w-4" aria-hidden="true">
            <Star className="absolute h-4 w-4 text-border" />
            <StarHalf className="absolute h-4 w-4 fill-teal text-teal" />
          </span>
        ) : (
          <Star key={i} className="h-4 w-4 text-border" aria-hidden="true" />
        ),
      )}
    </span>
  );
}

function EmptyState({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="container flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 max-w-md text-muted-foreground">{text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

const Results = () => {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const { inputs: current, setInputs } = useEstimate();
  const savedId = params.get("id");

  const saved = useQuery({
    queryKey: ["saved-estimate", savedId, user?.id],
    enabled: !!savedId && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_estimates")
        .select("id, inputs, is_demo, created_at")
        .eq("id", savedId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async ({ inputs, estimate }: { inputs: EstimateInputs; estimate: ProviderEstimate }) => {
      const { data, error } = await supabase
        .from("saved_estimates")
        .insert({
          user_id: user!.id,
          procedure_label: getProcedure(inputs.procedureId).label,
          provider_name: estimate.provider.name,
          cost_low: estimate.low.patientPays,
          cost_high: estimate.high.patientPays,
          inputs: { ...inputs, providerId: estimate.provider.id },
        })
        .select("id")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["saved-estimates"] });
      toast.success("Estimate saved to your dashboard.");
      navigate(`/results?id=${data.id}`, { replace: true });
    },
    onError: () => toast.error("We couldn't save this estimate. Please try again."),
  });

  if (savedId && (authLoading || (user && saved.isLoading))) {
    return (
      <div className="container space-y-6 py-12" aria-busy="true" aria-label="Loading estimate">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (savedId && !user) {
    return (
      <EmptyState title="Sign in to open this estimate" text="Saved estimates are private to your account.">
        <Button asChild>
          <Link to={`/login?next=${encodeURIComponent(`/results?id=${savedId}`)}`}>Login</Link>
        </Button>
      </EmptyState>
    );
  }

  if (savedId && saved.isError) {
    return (
      <EmptyState title="We couldn't load this estimate" text="Please check your connection and try again.">
        <Button onClick={() => saved.refetch()}>Try again</Button>
      </EmptyState>
    );
  }

  const inputs = savedId ? parseInputs(saved.data?.inputs) : current;

  if (!inputs) {
    return (
      <EmptyState
        title={savedId ? "Estimate not found" : "No estimate yet"}
        text={savedId ? "This saved estimate no longer exists." : "Answer four short steps and your estimate will appear here."}
      >
        <Button asChild>
          <Link to="/#estimate">Start an estimate</Link>
        </Button>
        {user && (
          <Button asChild variant="outline">
            <Link to="/dashboard">Go to dashboard</Link>
          </Button>
        )}
      </EmptyState>
    );
  }

  const all = estimateAllProviders(inputs);
  const requested = params.get("provider") ?? inputs.providerId;
  const selected = all.find((e) => e.provider.id === requested) ?? all[0];
  const { low, high } = selected;
  const lowest = all.reduce((a, b) => (b.high.patientPays + b.low.patientPays < a.high.patientPays + a.low.patientPays ? b : a));
  const procedure = getProcedure(inputs.procedureId);
  const capApplied = low.oopCapApplied || high.oopCapApplied;
  const deductibleRemaining = Math.max(inputs.deductible - inputs.deductibleMet, 0);

  const midAllowed = (low.allowed + high.allowed) / 2;
  const youPct = midAllowed > 0 ? Math.round(((low.patientPays + high.patientPays) / 2 / midAllowed) * 100) : 0;
  const insurancePct = 100 - youPct;

  const selectProvider = (id: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("provider", id);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  // Illustrative split of the visit into two billed lines; whole dollars, and the lines always add up to the totals.
  const split = (n: number) => {
    const first = Math.round(n * 0.85);
    return [first, Math.round((n - first) * 100) / 100];
  };
  const lines = ["facility fee", "professional fee"].map((name, i) => ({
    service: `${procedure.label}, ${name}`,
    billed: moneyRange(split(low.allowed)[i], split(high.allowed)[i]),
    insurance: moneyRange(split(low.allowed)[i] - split(low.patientPays)[i], split(high.allowed)[i] - split(high.patientPays)[i]),
    you: moneyRange(split(low.patientPays)[i], split(high.patientPays)[i]),
  }));

  const range = moneyRange(low.patientPays, high.patientPays);
  const assumesNothingPaid = inputs.deductibleMet === 0 && inputs.oopMet === 0;

  const breakdown: [string, string, Term][] = [
    ["Deductible", moneyRange(low.deductiblePortion, high.deductiblePortion), "deductible"],
    ["Copay", moneyRange(low.copayPortion, high.copayPortion), "copay"],
    ["Coinsurance", moneyRange(low.coinsurancePortion, high.coinsurancePortion), "coinsurance"],
  ];
  if (capApplied) {
    breakdown.push([
      "Out-of-pocket max adjustment",
      moneyRange(low.patientPays - low.beforeCap, high.patientPays - high.beforeCap),
      "oopMax",
    ]);
  }

  const tiles: [string, string, Term][] = [
    ["Estimated Copayment", moneyRange(low.copayPortion, high.copayPortion), "copay"],
    ["Deductible Remaining", money(deductibleRemaining), "deductible"],
    ["Estimated Insurance Coverage", moneyRange(low.insurancePays, high.insurancePays), "insuranceCoverage"],
  ];

  const steps: { title: string; term?: Term; text: string }[] = [
    {
      title: "Expected price",
      text: `${selected.provider.name} is expected to charge your plan ${moneyRange(low.allowed, high.allowed)} for this ${procedure.label.toLowerCase()}.`,
    },
    {
      title: "Deductible",
      term: "deductible",
      text:
        deductibleRemaining > 0
          ? `You have ${money(deductibleRemaining)} of your ${money(inputs.deductible)} deductible left, so ${moneyRange(low.deductiblePortion, high.deductiblePortion)} of the price goes to that first.`
          : `You've already met your ${money(inputs.deductible)} deductible, so nothing goes to it.`,
    },
    {
      title: "Copay",
      term: "copay",
      text: `Then you pay your flat copay: ${moneyRange(low.copayPortion, high.copayPortion)}.`,
    },
    {
      title: "Coinsurance",
      term: "coinsurance",
      text: `You pay ${inputs.coinsurancePct}% of what's left, which is ${moneyRange(low.coinsurancePortion, high.coinsurancePortion)}.`,
    },
    {
      title: "Out-of-pocket maximum",
      term: "oopMax",
      text: capApplied
        ? `You only have ${money(low.oopRemaining)} left before your out-of-pocket maximum, so your total is capped at ${range}.`
        : `Your total of ${range} is below the ${money(low.oopRemaining)} left before your out-of-pocket maximum, so no cap applies.`,
    },
    {
      title: "Insurance",
      term: "insuranceCoverage",
      text: `Your plan pays the rest: ${moneyRange(low.insurancePays, high.insurancePays)}.`,
    },
  ];

  // Returns to the wizard's insurance step with every current answer kept (a saved estimate is loaded first).
  const edit = () => {
    setInputs({ ...inputs, providerId: selected.provider.id });
    navigate("/?step=insurance#estimate");
  };

  const download = () => {
    const blob = buildEstimatePdf(inputs, selected);
    downloadBlob(blob, `medestimate-${procedure.id}-${selected.provider.id}.pdf`);
  };

  const startNew = () => {
    setInputs(null);
    navigate("/#estimate");
  };

  const isSavedView = !!savedId;
  const savedProviderShown = isSavedView && selected.provider.id === inputs.providerId;

  return (
    <div className="bg-muted/40">
      <div className="container py-10 md:py-14">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-teal-strong">
              {isSavedView ? "Saved estimate" : `Estimate for ${inputs.firstName}`}
              {saved.data?.is_demo && " · Sample"}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{procedure.label}</h1>
            <p className="mt-2 text-muted-foreground">
              {getSettingLabel(inputs.setting)} · ZIP {inputs.zip} · {inputs.insurer} {inputs.planType}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={edit}>
              <Pencil aria-hidden="true" />
              Edit my information
            </Button>
            {!user ? (
              <Button asChild variant="outline">
                <Link to="/login?next=%2Fresults">
                  <BookmarkPlus aria-hidden="true" />
                  Sign in to save
                </Link>
              </Button>
            ) : savedProviderShown ? (
              <Button variant="outline" disabled>
                <BookmarkCheck aria-hidden="true" />
                Saved
              </Button>
            ) : (
              <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate({ inputs, estimate: selected })}>
                {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
                Save Estimate
              </Button>
            )}
            <Button variant="outline" onClick={download}>
              <Download aria-hidden="true" />
              Download Estimate
            </Button>
            <Button onClick={startNew}>
              <RotateCcw aria-hidden="true" />
              Start New Estimate
            </Button>
          </div>
        </header>

        <section aria-labelledby="cost-title" className={cn(card, "mt-8 border-primary/30 shadow-lift")}>
          <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
            <div>
              <h2 id="cost-title" className="text-lg font-bold">
                Your estimated out-of-pocket cost
              </h2>
              <p className="mt-3 text-5xl font-extrabold tracking-tight text-primary sm:text-7xl">{range}</p>
              <p className="mt-2 text-sm text-muted-foreground">at {selected.provider.name}</p>
              <p className="mt-5 text-lg font-medium">
                You'd likely pay {range}. Your insurance covers about {insurancePct}%.
              </p>
              {assumesNothingPaid && (
                <p className="mt-2 text-sm text-muted-foreground">
                  This assumes you haven't paid anything toward your deductible or out-of-pocket max yet this year.
                </p>
              )}

              <div className="mt-6">
                <div
                  className="flex h-4 overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label={`Insurance pays about ${insurancePct}% and you pay about ${youPct}% of the expected price`}
                >
                  <div className="bg-teal transition-all duration-300" style={{ width: `${insurancePct}%` }} />
                  <div className="bg-primary transition-all duration-300" style={{ width: `${youPct}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-teal" aria-hidden="true" />
                    Insurance {insurancePct}%
                  </span>
                  <span className="flex items-center gap-2">
                    You {youPct}%
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Breakdown</h3>
              <dl className="mt-3 divide-y divide-border">
                {breakdown.map(([k, v, term]) => (
                  <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="flex items-center gap-1 text-muted-foreground">
                      {k}
                      <TermHelp term={term} />
                    </dt>
                    <dd className="font-medium tabular-nums">{v}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4 py-3 text-lg font-bold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{range}</dd>
                </div>
              </dl>
            </div>
          </div>

          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {tiles.map(([label, value, term]) => (
              <li key={label} className="rounded-xl bg-secondary p-4">
                <p className="flex items-center gap-1 text-xs font-medium text-secondary-foreground">
                  {label}
                  <TermHelp term={term} />
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
              </li>
            ))}
          </ul>
        </section>

        <p role="note" className="mt-3 flex items-start gap-2 px-1 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {DISCLAIMER} Prices and provider ratings shown here are sample data. Based on the plan details you entered.
            If your coverage or amounts paid so far change, update your information to get a new estimate.
          </span>
        </p>

        <section aria-labelledby="how-title" className={cn(card, "mt-6 !py-2")}>
          <Accordion type="single" collapsible defaultValue="how">
            <AccordionItem value="how" className="border-b-0">
              <AccordionTrigger className="text-left hover:no-underline">
                <span id="how-title" className="text-lg font-bold">
                  How we calculated this
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-5">
                <p className="rounded-xl bg-secondary px-4 py-3 font-medium text-secondary-foreground">
                  Your cost = deductible + copay + coinsurance, capped at your out-of-pocket maximum.
                </p>
                <ol className="mt-5 grid gap-x-10 gap-y-4 leading-relaxed md:grid-cols-2">
                  {steps.map(({ title, term, text }, i) => (
                    <li key={title} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      <div>
                        <p className="flex items-center gap-1 font-semibold">
                          {title}
                          {term && <TermHelp term={term} />}
                        </p>
                        <p className="text-muted-foreground">{text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="compare-title" className={card}>
            <div className="flex items-center justify-between gap-3">
              <h2 id="compare-title" className="text-lg font-bold">
                Compare providers
              </h2>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">Sample data</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Choose a provider to see its breakdown.</p>
            <ul className="mt-5 space-y-3">
              {all.map((e) => {
                const active = e.provider.id === selected.provider.id;
                return (
                  <li key={e.provider.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectProvider(e.provider.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all duration-200",
                        "hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                        active ? "border-primary bg-secondary shadow-soft" : "border-border bg-background",
                      )}
                    >
                      <span>
                        <span className="flex flex-wrap items-center gap-2 font-semibold">
                          {e.provider.name}
                          {e.provider.id === lowest.provider.id && (
                            <span className="rounded-full bg-teal-soft px-2 py-0.5 text-xs font-semibold text-teal-strong">
                              Lowest estimate
                            </span>
                          )}
                        </span>
                        <span className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
                          <Stars rating={e.provider.rating} />
                          {e.provider.rating.toFixed(1)}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block text-lg font-bold tabular-nums">
                          {moneyRange(e.low.patientPays, e.high.patientPays)}
                        </span>
                        <span className="block text-xs text-muted-foreground">you pay</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">
              Expected prices: {all.map((e) => `${e.provider.name} ${moneyRange(e.allowedLow, e.allowedHigh)}`).join(" · ")}
            </p>
          </section>

          <AssistantCard key={selected.provider.id} inputs={inputs} selected={selected} all={all} />
        </div>

        <section aria-labelledby="detail-title" className={cn(card, "mt-6")}>
          <h2 id="detail-title" className="text-lg font-bold">
            Detailed breakdown
          </h2>
          <div className="mt-4 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead className="text-right">Billed amount</TableHead>
                  <TableHead className="text-right">Insurance pays</TableHead>
                  <TableHead className="text-right">You pay</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((l) => (
                  <TableRow key={l.service}>
                    <TableCell className="font-medium">{l.service}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.billed}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.insurance}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.you}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="font-bold">
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right tabular-nums">{moneyRange(low.allowed, high.allowed)}</TableCell>
                  <TableCell className="text-right tabular-nums">{moneyRange(low.insurancePays, high.insurancePays)}</TableCell>
                  <TableCell className="text-right tabular-nums">{range}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            The split between facility and professional fees is illustrative. {PROVIDERS.length} sample providers are compared.
          </p>
        </section>
      </div>
    </div>
  );
};

export default Results;
