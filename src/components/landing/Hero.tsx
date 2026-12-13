import { Link } from "react-router-dom";
import { ArrowRight, Cross, HeartPulse, ShieldCheck, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SAMPLE_INPUTS, estimateForProvider, getProcedure } from "@/lib/estimate/data";
import { moneyRange } from "@/lib/estimate/format";

const sample = estimateForProvider(SAMPLE_INPUTS, "riverside");

const FLOATERS = [
  { Icon: Cross, className: "left-[4%] top-[14%] text-primary", delay: "0s" },
  { Icon: HeartPulse, className: "right-[6%] top-[8%] text-teal", delay: "1.2s" },
  { Icon: Stethoscope, className: "left-[10%] bottom-[8%] text-teal", delay: "2.4s" },
  { Icon: ShieldCheck, className: "right-[2%] bottom-[16%] text-primary", delay: "3.6s" },
];

export function Hero() {
  const insuranceShare = Math.round((sample.low.insurancePays / sample.low.allowed) * 100);

  return (
    <section className="bg-hero">
      <div className="container grid items-center gap-14 py-16 md:py-24 lg:grid-cols-2">
        <div className="animate-fade-up">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-sm font-medium text-teal-strong shadow-soft">
            <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
            For patients and families
          </p>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Know what you'll pay <span className="text-primary">before</span> the bill arrives.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            MedEstimate turns your deductible, copay and coinsurance into one clear number, with a plain-English
            explanation of how it adds up.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button asChild size="lg" className="h-12 px-6 text-base shadow-lift">
              <Link to="/#estimate">
                Estimate My Medical Costs
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Link
              to="/#how-it-works"
              className="rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              See how it works
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md py-6">
          {FLOATERS.map(({ Icon, className, delay }, i) => (
            <span
              key={i}
              aria-hidden="true"
              style={{ animationDelay: delay }}
              className={`absolute z-10 flex h-11 w-11 animate-float items-center justify-center rounded-2xl border border-border bg-background shadow-soft ${className}`}
            >
              <Icon className="h-5 w-5" strokeWidth={2} />
            </span>
          ))}

          <div className="relative mx-6 rounded-[20px] border border-border bg-card p-6 shadow-lift">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">{getProcedure("mri").label}</p>
                <p className="text-xs text-muted-foreground">{sample.provider.name} · PPO plan</p>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                Sample
              </span>
            </div>

            <dl className="mt-6 space-y-4">
              <div className="flex items-baseline justify-between">
                <dt className="text-sm text-muted-foreground">Projected cost</dt>
                <dd className="font-semibold text-foreground">{moneyRange(sample.allowedLow, sample.allowedHigh)}</dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-sm text-muted-foreground">Insurance coverage</dt>
                <dd className="font-semibold text-teal-strong">
                  {moneyRange(sample.low.insurancePays, sample.high.insurancePays)}
                </dd>
              </div>
              <div
                className="flex h-2.5 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`Insurance covers about ${insuranceShare}% of the projected cost`}
              >
                <div className="bg-teal" style={{ width: `${insuranceShare}%` }} />
                <div className="flex-1 bg-primary" />
              </div>
              <div className="rounded-2xl bg-secondary p-4">
                <dt className="text-sm font-medium text-secondary-foreground">Patient responsibility</dt>
                <dd className="mt-1 text-3xl font-extrabold tracking-tight text-foreground">
                  {moneyRange(sample.low.patientPays, sample.high.patientPays)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
