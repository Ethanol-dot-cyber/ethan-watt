import { useId, useRef, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Calculator, Check, ChevronsUpDown, Pencil } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useEstimate } from "@/hooks/useEstimate";
import {
  PLAN_TYPES,
  PROCEDURES,
  SAMPLE_INPUTS,
  SETTINGS,
  US_STATES,
  getProcedure,
  getSettingLabel,
  matchProcedure,
} from "@/lib/estimate/data";
import {
  EMPTY_FORM,
  STEP_FIELDS,
  formToInputs,
  isBlank,
  toForm,
  toNumber,
  validate,
  type Errors,
  type FieldKey,
  type FormState,
} from "@/lib/estimate/form";
import { money } from "@/lib/estimate/format";
import type { Term } from "@/lib/estimate/glossary";
import { DocumentUpload, type ExtractedFields } from "./DocumentUpload";
import { TermHelp } from "./TermHelp";

const STEPS = ["Patient Info", "Procedure", "Insurance", "Review"] as const;

type DocStatus = "found" | "confirm" | "missing";

interface AmountField {
  key: FieldKey;
  label: string;
  placeholder: string;
  hint: string;
  term: Term;
  required: boolean;
  suffix?: "%";
}

const PLAN_COST_FIELDS: AmountField[] = [
  {
    key: "deductible",
    label: "Annual deductible",
    placeholder: "1,500",
    hint: 'On your insurance card or Summary of Benefits, listed as "Deductible".',
    term: "deductible",
    required: true,
  },
  {
    key: "copay",
    label: "Copayment",
    placeholder: "25",
    hint: "On your insurance card, listed by visit type. Enter 0 if you have none.",
    term: "copay",
    required: true,
  },
  {
    key: "coinsurancePct",
    label: "Coinsurance",
    placeholder: "20",
    hint: 'In your Summary of Benefits, such as "You pay 20%". Enter 0 if you have none.',
    term: "coinsurance",
    required: true,
    suffix: "%",
  },
  {
    key: "oopMax",
    label: "Out-of-pocket maximum",
    placeholder: "4,000",
    hint: 'In your Summary of Benefits, listed as "Out-of-pocket limit".',
    term: "oopMax",
    required: true,
  },
];

const PAID_FIELDS: AmountField[] = [
  {
    key: "deductibleMet",
    label: "Already paid toward deductible",
    placeholder: "0",
    hint: "In your member portal or latest Explanation of Benefits. Leave blank for $0.",
    term: "paidSoFar",
    required: false,
  },
  {
    key: "oopMet",
    label: "Already paid toward out-of-pocket max",
    placeholder: "0",
    hint: "In your member portal or latest Explanation of Benefits. Leave blank for $0.",
    term: "paidSoFar",
    required: false,
  },
];

const WHERE_TO_FIND = [
  ["Insurance card", "Your insurance provider, plan type and often your copay amounts."],
  ["Summary of Benefits and Coverage", "Your deductible, coinsurance and out-of-pocket maximum. Your insurer or employer can send it."],
  ["Member portal or Explanation of Benefits", "How much you've already paid toward your deductible and out-of-pocket maximum this year."],
];

/** Selected option is highlighted in blue. */
const itemClass =
  "data-[state=checked]:bg-secondary data-[state=checked]:font-semibold data-[state=checked]:text-primary";

function DocBadge({ status }: { status?: DocStatus }) {
  if (!status) return null;
  const styles = {
    found: "bg-teal-soft text-teal-strong",
    confirm: "bg-warning-soft text-warning-strong",
    missing: "bg-muted text-muted-foreground",
  }[status];
  const text = { found: "Found in your document", confirm: "Please confirm", missing: "Not in your document" }[status];
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", styles)}>{text}</span>;
}

function Field({
  id,
  label,
  required = true,
  term,
  error,
  hint,
  status,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  term?: Term;
  error?: string;
  hint: string;
  status?: DocStatus;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-1">
        <Label htmlFor={id} className="font-medium leading-6">
          {label}{" "}
          <span className="ml-1 whitespace-nowrap text-xs font-normal text-muted-foreground">
            {required ? "Required" : "Optional"}
          </span>
        </Label>
        {term && <TermHelp term={term} />}
      </div>
      {children}
      {status && (
        <p>
          <DocBadge status={status} />
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}

export function EstimateWizard() {
  const uid = useId();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { inputs: current, setInputs } = useEstimate();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // "Edit my information" on the results page returns here, straight to the insurance step.
  const [step, setStep] = useState(() => (current && searchParams.get("step") === "insurance" ? 2 : 0));
  const [form, setForm] = useState<FormState>(() => {
    if (current) return toForm(current);
    const match = matchProcedure(searchParams.get("q") ?? "");
    return match ? { ...EMPTY_FORM, procedureId: match.id } : EMPTY_FORM;
  });
  const [errors, setErrors] = useState<Errors>({});
  const [docStatus, setDocStatus] = useState<Partial<Record<FieldKey, DocStatus>>>({});
  const [planName, setPlanName] = useState<string | null>(null);
  const [procedureOpen, setProcedureOpen] = useState(false);

  const fid = (key: string) => `${uid}-${key}`;

  const set = (key: FieldKey, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setDocStatus((s) => (s[key] === "confirm" || s[key] === "missing" ? { ...s, [key]: undefined } : s));
  };

  const goTo = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const next = () => {
    const all = validate(form);
    const stepErrors: Errors = {};
    STEP_FIELDS[step].forEach((k) => {
      if (all[k]) stepErrors[k] = all[k];
    });
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) goTo(step + 1);
  };

  const submit = () => {
    const all = validate(form);
    if (Object.keys(all).length) {
      setErrors(all);
      goTo(STEP_FIELDS.findIndex((fields) => fields.some((k) => all[k])));
      return;
    }
    const parsed = formToInputs(form, current?.providerId ?? SAMPLE_INPUTS.providerId);
    if (!parsed) return;
    setInputs(parsed);
    navigate("/results");
  };

  const applyDocument = (fields: ExtractedFields) => {
    const map: [keyof ExtractedFields, FieldKey][] = [
      ["provider", "insurer"],
      ["annualDeductible", "deductible"],
      ["deductibleMet", "deductibleMet"],
      ["copay", "copay"],
      ["coinsurancePct", "coinsurancePct"],
      ["oopMax", "oopMax"],
      ["oopMet", "oopMet"],
    ];
    const nextForm = { ...form };
    const nextStatus: Partial<Record<FieldKey, DocStatus>> = {};
    for (const [from, to] of map) {
      const { value, confidence } = fields[from];
      if (value === null || value === "") {
        nextStatus[to] = "missing";
      } else {
        nextForm[to] = String(value);
        nextStatus[to] = confidence >= 0.8 ? "found" : "confirm";
      }
    }
    setForm(nextForm);
    setDocStatus(nextStatus);
    setErrors({});
    setPlanName(fields.planName.value);
  };

  const fillSample = () => {
    setForm(toForm(SAMPLE_INPUTS));
    setErrors({});
    setDocStatus({});
    goTo(3);
  };

  const describedBy = (key: FieldKey) => (errors[key] ? `${fid(key)}-error ${fid(key)}-hint` : `${fid(key)}-hint`);

  const amountField = (f: AmountField) => (
    <Field
      key={f.key}
      id={fid(f.key)}
      label={f.label}
      required={f.required}
      term={f.term}
      error={errors[f.key]}
      hint={f.hint}
      status={docStatus[f.key]}
    >
      <div className="relative">
        {!f.suffix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">
            $
          </span>
        )}
        <Input
          id={fid(f.key)}
          inputMode="decimal"
          placeholder={f.placeholder}
          className={f.suffix ? "pr-8" : "pl-7"}
          value={form[f.key]}
          onChange={(e) => set(f.key, e.target.value)}
          aria-required={f.required}
          aria-invalid={!!errors[f.key]}
          aria-describedby={describedBy(f.key)}
        />
        {f.suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">
            {f.suffix}
          </span>
        )}
      </div>
    </Field>
  );

  const procedure = form.procedureId ? getProcedure(form.procedureId) : null;

  const moneyOrDash = (key: FieldKey) => {
    const n = toNumber(form[key]);
    return Number.isNaN(n) ? "—" : money(n);
  };
  const paidOrAssumed = (key: FieldKey) => (isBlank(form[key]) ? "$0 (assumed)" : moneyOrDash(key));

  const review: { title: string; step: number; rows: [string, string, Term?][] }[] = [
    {
      title: "Patient info",
      step: 0,
      rows: [
        ["First name", form.firstName || "—"],
        ["State", form.state || "—"],
        ["Plan type", form.planType || "—", "planType"],
      ],
    },
    {
      title: "Procedure",
      step: 1,
      rows: [
        ["Procedure", procedure?.label ?? "—"],
        ["Setting", form.setting ? getSettingLabel(form.setting) : "—"],
        ["ZIP code", form.zip || "—"],
      ],
    },
    {
      title: "Insurance",
      step: 2,
      rows: [
        ["Provider", form.insurer || "—"],
        ["Annual deductible", moneyOrDash("deductible"), "deductible"],
        ["Copayment", moneyOrDash("copay"), "copay"],
        ["Coinsurance", form.coinsurancePct ? `${form.coinsurancePct}%` : "—", "coinsurance"],
        ["Out-of-pocket maximum", moneyOrDash("oopMax"), "oopMax"],
        ["Paid toward deductible", paidOrAssumed("deductibleMet"), "paidSoFar"],
        ["Paid toward out-of-pocket max", paidOrAssumed("oopMet"), "paidSoFar"],
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-3xl rounded-[20px] border border-border bg-card p-6 shadow-lift sm:p-10">
      <ol className="flex items-start" aria-label="Progress">
        {STEPS.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li key={label} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? "step" : undefined}>
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 transition-colors duration-300",
                    i <= step ? "bg-primary" : "bg-border",
                  )}
                />
              )}
              <span
                className={cn(
                  "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors duration-300",
                  done && "border-primary bg-primary text-primary-foreground",
                  active && "border-primary bg-background text-primary ring-4 ring-secondary",
                  !done && !active && "border-border bg-background text-muted-foreground",
                )}
              >
                {done ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
              </span>
              <span className={cn("mt-2 text-xs font-medium sm:text-sm", active ? "text-primary" : "text-muted-foreground")}>
                {label}
                {done && <span className="sr-only"> (completed)</span>}
              </span>
            </li>
          );
        })}
      </ol>

      <form
        noValidate
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 3) next();
          else submit();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 ref={headingRef} tabIndex={-1} className="text-xl font-bold focus:outline-none">
            {["About you", "Your procedure", "Your insurance", "Review your details"][step]}
          </h3>
          {step === 0 && (
            <Button type="button" variant="link" className="h-auto p-0" onClick={fillSample}>
              Try the sample scenario
            </Button>
          )}
        </div>

        <div key={step} className="mt-6 animate-fade-up">
          {step === 0 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id={fid("firstName")} label="First name" error={errors.firstName} hint="We use it to personalize your estimate.">
                  <Input
                    id={fid("firstName")}
                    autoComplete="given-name"
                    placeholder="e.g. Ethan"
                    maxLength={60}
                    value={form.firstName}
                    onChange={(e) => set("firstName", e.target.value)}
                    aria-required
                    aria-invalid={!!errors.firstName}
                    aria-describedby={describedBy("firstName")}
                  />
                </Field>
              </div>
              <Field id={fid("state")} label="State" error={errors.state} hint="The state where you'll get care.">
                <Select value={form.state} onValueChange={(v) => set("state", v)}>
                  <SelectTrigger id={fid("state")} aria-required aria-invalid={!!errors.state} aria-describedby={describedBy("state")}>
                    <SelectValue placeholder="Choose your state" />
                  </SelectTrigger>
                  <SelectContent>
                    {US_STATES.map((s) => (
                      <SelectItem key={s} value={s} className={itemClass}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id={fid("planType")} label="Plan type" term="planType" error={errors.planType} hint="Printed on your insurance card.">
                <Select value={form.planType} onValueChange={(v) => set("planType", v)}>
                  <SelectTrigger id={fid("planType")} aria-required aria-invalid={!!errors.planType} aria-describedby={describedBy("planType")}>
                    <SelectValue placeholder="Choose your plan type" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLAN_TYPES.map((p) => (
                      <SelectItem key={p} value={p} className={itemClass}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field
                  id={fid("procedureId")}
                  label="Procedure"
                  error={errors.procedureId}
                  hint="The name on your doctor's order or referral."
                >
                  <Popover open={procedureOpen} onOpenChange={setProcedureOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        id={fid("procedureId")}
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={procedureOpen}
                        aria-required
                        aria-invalid={!!errors.procedureId}
                        aria-describedby={describedBy("procedureId")}
                        className={cn("w-full justify-between font-normal", !procedure && "text-muted-foreground")}
                      >
                        {procedure?.label ?? "Search procedures, e.g. MRI"}
                        <ChevronsUpDown className="opacity-50" aria-hidden="true" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search procedures…" />
                        <CommandList>
                          <CommandEmpty>No procedure found.</CommandEmpty>
                          <CommandGroup>
                            {PROCEDURES.map((p) => (
                              <CommandItem
                                key={p.id}
                                value={`${p.label} ${p.keywords}`}
                                onSelect={() => {
                                  set("procedureId", p.id);
                                  setProcedureOpen(false);
                                }}
                                className={cn(form.procedureId === p.id && "bg-secondary font-semibold text-primary")}
                              >
                                <Check className={cn("text-primary", form.procedureId === p.id ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                                {p.label}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </Field>
              </div>
              <Field id={fid("setting")} label="Setting" error={errors.setting} hint="Hospitals usually cost more than clinics.">
                <Select value={form.setting} onValueChange={(v) => set("setting", v)}>
                  <SelectTrigger id={fid("setting")} aria-required aria-invalid={!!errors.setting} aria-describedby={describedBy("setting")}>
                    <SelectValue placeholder="Where will you have it?" />
                  </SelectTrigger>
                  <SelectContent>
                    {SETTINGS.map((s) => (
                      <SelectItem key={s.id} value={s.id} className={itemClass}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id={fid("zip")} label="ZIP code" error={errors.zip} hint="Where you'll have the procedure.">
                <Input
                  id={fid("zip")}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="e.g. 94107"
                  maxLength={5}
                  value={form.zip}
                  onChange={(e) => set("zip", e.target.value.replace(/\D/g, ""))}
                  aria-required
                  aria-invalid={!!errors.zip}
                  aria-describedby={describedBy("zip")}
                />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8">
              <section aria-labelledby={fid("upload-title")}>
                <h4 id={fid("upload-title")} className="font-semibold">
                  Fastest: upload your insurance card or Summary of Benefits and we'll fill this in
                </h4>
                <div className="mt-3">
                  <DocumentUpload onExtracted={applyDocument} />
                </div>
                {planName && (
                  <p className="mb-2 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
                    Plan found in your document: <span className="font-semibold">{planName}</span>
                  </p>
                )}
                <Accordion type="single" collapsible>
                  <AccordionItem value="where" className="rounded-xl border border-border px-4">
                    <AccordionTrigger className="py-3 text-left text-sm font-semibold text-primary">
                      Where do I find these numbers?
                    </AccordionTrigger>
                    <AccordionContent>
                      <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
                        {WHERE_TO_FIND.map(([name, text]) => (
                          <li key={name}>
                            <span className="font-semibold text-foreground">{name}: </span>
                            {text}
                          </li>
                        ))}
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </section>

              <fieldset>
                <legend className="text-lg font-bold">Your plan's costs</legend>
                <p className="mt-1 text-sm text-muted-foreground">
                  Usually on your insurance card or your plan's Summary of Benefits.
                </p>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field
                      id={fid("insurer")}
                      label="Insurance provider"
                      error={errors.insurer}
                      hint="The company name on the front of your insurance card."
                      status={docStatus.insurer}
                    >
                      <Input
                        id={fid("insurer")}
                        placeholder="e.g. Blue Shield"
                        maxLength={80}
                        value={form.insurer}
                        onChange={(e) => set("insurer", e.target.value)}
                        aria-required
                        aria-invalid={!!errors.insurer}
                        aria-describedby={describedBy("insurer")}
                      />
                    </Field>
                  </div>
                  {PLAN_COST_FIELDS.map(amountField)}
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-lg font-bold">What you've paid so far this year</legend>
                <p className="mt-1 text-sm text-muted-foreground">
                  Usually in your insurer's member portal or a recent Explanation of Benefits. Not sure? Leave blank and
                  we'll assume $0.
                </p>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">{PAID_FIELDS.map(amountField)}</div>
              </fieldset>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              {review.map((section) => (
                <section key={section.title} className="rounded-2xl border border-border p-5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold">{section.title}</h4>
                    <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => goTo(section.step)}>
                      <Pencil aria-hidden="true" />
                      Edit<span className="sr-only"> {section.title}</span>
                    </Button>
                  </div>
                  <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                    {section.rows.map(([k, v, term]) => (
                      <div key={k} className="flex items-center justify-between gap-4">
                        <dt className="flex items-center gap-1 text-muted-foreground">
                          {k}
                          {term && <TermHelp term={term} />}
                        </dt>
                        <dd className="text-right font-medium">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              {Object.values(errors).some(Boolean) && (
                <p role="alert" className="text-sm text-destructive">
                  Some details are missing. Use Edit to complete them.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between gap-3">
          {step > 0 ? (
            <Button type="button" variant="outline" onClick={() => goTo(step - 1)}>
              <ArrowLeft aria-hidden="true" />
              Back
            </Button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <Button type="submit">
              Continue
              <ArrowRight aria-hidden="true" />
            </Button>
          ) : (
            <Button type="submit" size="lg">
              <Calculator aria-hidden="true" />
              Estimate My Costs
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
