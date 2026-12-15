/** One source for every plain-English insurance definition shown in the app. */
export interface GlossaryEntry {
  title: string;
  /** Accessible name of the help button, e.g. "What is a deductible?" */
  question: string;
  definition: string;
  example?: string;
  items?: { name: string; text: string }[];
}

export const GLOSSARY = {
  deductible: {
    title: "Deductible",
    question: "What is a deductible?",
    definition: "What you pay for covered care each year before your insurance starts sharing the cost.",
    example: "Example: with a $1,500 deductible and $1,450 already paid, you pay the next $50 yourself.",
  },
  copay: {
    title: "Copayment",
    question: "What is a copayment?",
    definition: "A flat fee you pay for a service, no matter what the full price is.",
    example: "Example: $25 for a visit.",
  },
  coinsurance: {
    title: "Coinsurance",
    question: "What is coinsurance?",
    definition: "Your percentage share of a covered cost after your deductible.",
    example: "Example: at 20%, you pay $20 of every $100 and insurance pays $80.",
  },
  oopMax: {
    title: "Out-of-pocket maximum",
    question: "What is an out-of-pocket maximum?",
    definition: "The most you'd pay for covered care in a year. After you reach it, insurance pays 100%.",
    example:
      "Example: with a $4,000 maximum and $1,450 paid so far, the most you could owe for the rest of the year is $2,550.",
  },
  paidSoFar: {
    title: "Already paid this year",
    question: "What does already paid mean?",
    definition:
      "What you've already paid for covered care this year. It counts toward your deductible and your out-of-pocket maximum, so the more you've paid, the less you owe now.",
    example: "Example: if you've paid $1,450 of a $1,500 deductible, only $50 of it is left.",
  },
  insuranceCoverage: {
    title: "Insurance coverage",
    question: "What is insurance coverage?",
    definition: "The part of the price your plan pays once your deductible, copay and coinsurance are taken out.",
    example: "Example: on a $575 price where you owe $175, insurance covers $400.",
  },
  planType: {
    title: "Plan types",
    question: "What do the plan types mean?",
    definition: "Your plan type is printed on your insurance card.",
    items: [
      { name: "HMO", text: "You use the plan's network and usually need a referral to see a specialist." },
      { name: "PPO", text: "You can see any doctor without a referral; out-of-network care costs more." },
      { name: "EPO", text: "No referrals, but only in-network care is covered, except emergencies." },
      { name: "HDHP", text: "Lower monthly premium with a higher deductible, often paired with an HSA." },
    ],
  },
} satisfies Record<string, GlossaryEntry>;

export type Term = keyof typeof GLOSSARY;
