import { z } from "zod";
import { calculateEstimate, type CostBreakdown } from "./engine";

/**
 * SAMPLE DATA. Procedure prices, provider names and ratings are fictional and
 * exist only to illustrate how an estimate works.
 */

export const PLAN_TYPES = ["HMO", "PPO", "EPO", "HDHP"] as const;
export const SETTINGS = [
  { id: "outpatient", label: "Outpatient clinic" },
  { id: "hospital", label: "Hospital" },
] as const;

export const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY",
  "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
  "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
] as const;

export interface Procedure {
  id: string;
  label: string;
  keywords: string;
  /** Sample allowed amount (outpatient) at the reference provider. */
  baseLow: number;
  baseHigh: number;
}

export const PROCEDURES: Procedure[] = [
  { id: "mri", label: "MRI (knee)", keywords: "mri magnetic imaging scan knee", baseLow: 575, baseHigh: 725 },
  { id: "ct", label: "CT scan", keywords: "ct cat scan imaging", baseLow: 400, baseHigh: 650 },
  { id: "blood-test", label: "Blood test", keywords: "blood test lab panel bloodwork", baseLow: 40, baseHigh: 90 },
  { id: "colonoscopy", label: "Colonoscopy", keywords: "colonoscopy screening", baseLow: 1200, baseHigh: 1900 },
  { id: "knee-surgery", label: "Knee surgery", keywords: "knee surgery arthroscopy orthopedic", baseLow: 9000, baseHigh: 14000 },
  { id: "pt-visit", label: "Physical therapy visit", keywords: "physical therapy pt rehab visit", baseLow: 90, baseHigh: 160 },
  { id: "er-visit", label: "ER visit", keywords: "er emergency room visit urgent", baseLow: 900, baseHigh: 1800 },
];

export interface CareProvider {
  id: string;
  name: string;
  rating: number;
  /** Price level relative to the reference provider. */
  factor: number;
}

export const PROVIDERS: CareProvider[] = [
  { id: "riverside", name: "Riverside Med Center", rating: 5, factor: 1 },
  { id: "metrohealth", name: "Metrohealth Clinic", rating: 4.5, factor: 0.8 },
  { id: "city-general", name: "City General Hospital", rating: 3, factor: 1.45 },
];

const HOSPITAL_FACTOR = 1.6;

/** Exact sample figures for the scenario in the brief (MRI, outpatient). */
const OVERRIDES: Record<string, [number, number]> = {
  "mri|outpatient|metrohealth": [450, 600],
  "mri|outpatient|city-general": [800, 1100],
};

const roundTo5 = (n: number) => Math.round(n / 5) * 5;

export const inputsSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  state: z.string().min(2).max(2),
  planType: z.enum(PLAN_TYPES),
  procedureId: z.string().refine((id) => PROCEDURES.some((p) => p.id === id)),
  setting: z.enum(["outpatient", "hospital"]),
  zip: z.string().regex(/^\d{5}$/),
  insurer: z.string().trim().max(80),
  deductible: z.number().min(0),
  deductibleMet: z.number().min(0),
  copay: z.number().min(0),
  coinsurancePct: z.number().min(0).max(100),
  oopMax: z.number().min(0),
  oopMet: z.number().min(0),
  providerId: z.string().refine((id) => PROVIDERS.some((p) => p.id === id)),
});

export type EstimateInputs = z.infer<typeof inputsSchema>;

export function parseInputs(value: unknown): EstimateInputs | null {
  const parsed = inputsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export const SAMPLE_INPUTS: EstimateInputs = {
  firstName: "Ethan",
  state: "CA",
  planType: "PPO",
  procedureId: "mri",
  setting: "outpatient",
  zip: "94107",
  insurer: "Blue Shield",
  deductible: 1500,
  deductibleMet: 1450,
  copay: 25,
  coinsurancePct: 20,
  oopMax: 4000,
  oopMet: 1450,
  providerId: "riverside",
};

export const getProcedure = (id: string) => PROCEDURES.find((p) => p.id === id) ?? PROCEDURES[0];
export const getProvider = (id: string) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
export const getSettingLabel = (id: string) => SETTINGS.find((s) => s.id === id)?.label ?? id;

export function getAllowedRange(procedureId: string, setting: string, providerId: string): [number, number] {
  const override = OVERRIDES[`${procedureId}|${setting}|${providerId}`];
  if (override) return override;
  const procedure = getProcedure(procedureId);
  const factor = getProvider(providerId).factor * (setting === "hospital" ? HOSPITAL_FACTOR : 1);
  if (factor === 1) return [procedure.baseLow, procedure.baseHigh];
  return [roundTo5(procedure.baseLow * factor), roundTo5(procedure.baseHigh * factor)];
}

export interface ProviderEstimate {
  provider: CareProvider;
  allowedLow: number;
  allowedHigh: number;
  low: CostBreakdown;
  high: CostBreakdown;
}

export function estimateForProvider(inputs: EstimateInputs, providerId: string): ProviderEstimate {
  const [allowedLow, allowedHigh] = getAllowedRange(inputs.procedureId, inputs.setting, providerId);
  const { low, high } = calculateEstimate({
    allowedAmountLow: allowedLow,
    allowedAmountHigh: allowedHigh,
    deductible: inputs.deductible,
    deductibleMet: inputs.deductibleMet,
    copay: inputs.copay,
    coinsurancePct: inputs.coinsurancePct,
    oopMax: inputs.oopMax,
    oopMet: inputs.oopMet,
  });
  return { provider: getProvider(providerId), allowedLow, allowedHigh, low, high };
}

export const estimateAllProviders = (inputs: EstimateInputs) =>
  PROVIDERS.map((p) => estimateForProvider(inputs, p.id));

/** Finds the procedure that best matches free text such as "knee mri". */
export function matchProcedure(query: string): Procedure | null {
  const words = query.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1);
  if (!words.length) return null;
  let best: Procedure | null = null;
  let bestScore = 0;
  for (const p of PROCEDURES) {
    const haystack = `${p.label} ${p.keywords}`.toLowerCase().split(/[^a-z]+/);
    const score = words.filter((w) => haystack.includes(w)).length;
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}
