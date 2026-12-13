import { ClipboardList, Eye, FileSearch, Receipt, ShieldCheck, UserRound } from "lucide-react";

const FEATURES = [
  {
    Icon: Eye,
    title: "Transparent Pricing",
    text: "See the expected price range for your procedure before you book, not after.",
    tone: "text-primary bg-secondary",
  },
  {
    Icon: UserRound,
    title: "Personalized Estimates",
    text: "Your number is based on your own plan and how much you've already paid this year.",
    tone: "text-teal-strong bg-teal-soft",
  },
  {
    Icon: ShieldCheck,
    title: "Insurance Breakdown",
    text: "Deductible, copay and coinsurance are shown line by line, so the total makes sense.",
    tone: "text-primary bg-secondary",
  },
];

export function Features() {
  return (
    <section id="features" className="container py-16 md:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Medical costs, finally explained</h2>
        <p className="mt-3 text-muted-foreground">Three things every estimate gives you.</p>
      </div>
      <ul className="mt-10 grid gap-6 md:grid-cols-3">
        {FEATURES.map(({ Icon, title, text, tone }) => (
          <li
            key={title}
            className="rounded-2xl border border-border bg-card p-7 shadow-soft transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-lift"
          >
            <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
            </span>
            <h3 className="mt-5 text-lg font-bold">{title}</h3>
            <p className="mt-2 text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS = [
  { Icon: ClipboardList, title: "Tell us about your care", text: "Pick the procedure, where you'll have it and your ZIP code." },
  { Icon: FileSearch, title: "Add your insurance", text: "Type in your plan details, or upload a document and we'll read them for you." },
  { Icon: Receipt, title: "Get your estimate", text: "See what you'll likely pay, how it breaks down and how providers compare." },
];

const TERMS = [
  { term: "Deductible", text: "What you pay for care each year before your plan starts sharing the cost." },
  { term: "Copay", text: "A flat fee you pay for a visit or service, such as $25." },
  { term: "Coinsurance", text: "Your percentage of the remaining cost once the deductible is met, such as 20%." },
  { term: "Out-of-pocket maximum", text: "The most you pay in a year. After that, your plan pays 100% of covered care." },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-muted/50">
      <div className="container py-16 md:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <p className="mt-3 text-muted-foreground">An estimate takes about two minutes.</p>
        </div>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ Icon, title, text }, i) => (
            <li key={title} className="rounded-2xl border border-border bg-card p-7 shadow-soft">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <Icon className="h-5 w-5 text-teal" strokeWidth={2} aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>

        <div id="terms" className="mt-12 scroll-mt-24 rounded-2xl border border-border bg-card p-7 shadow-soft">
          <h3 className="text-lg font-bold">Insurance terms, in plain English</h3>
          <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {TERMS.map((t) => (
              <div key={t.term}>
                <dt className="font-semibold text-foreground">{t.term}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{t.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

export function About() {
  return (
    <section id="about" className="container py-16 md:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">About us</h2>
        <p className="mt-5 text-lg text-muted-foreground">
          Most people can't tell what a procedure will cost them until the bill shows up. Deductibles, copays and
          coinsurance make the math hard to follow. MedEstimate was built to do that math for you and show every
          step, so you can plan, compare and ask better questions before you get care.
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          Prices and provider ratings in this version are sample data, and every estimate is illustrative.
        </p>
      </div>
    </section>
  );
}
