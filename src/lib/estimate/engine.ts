/**
 * Deterministic cost engine. Every dollar figure shown in the app comes from here;
 * the AI features only read these results and never calculate numbers themselves.
 */

export interface PlanInputs {
  /** Annual deductible, in dollars. */
  deductible: number;
  /** Amount already paid toward the deductible this year. */
  deductibleMet: number;
  /** Flat copayment for the service. */
  copay: number;
  /** The patient's coinsurance share as a percentage, e.g. 20 for 20%. */
  coinsurancePct: number;
  /** Annual out-of-pocket maximum. */
  oopMax: number;
  /** Amount already paid toward the out-of-pocket maximum this year. */
  oopMet: number;
}

export interface CostBreakdown {
  allowed: number;
  deductiblePortion: number;
  copayPortion: number;
  coinsurancePortion: number;
  /** Deductible + copay + coinsurance before the out-of-pocket maximum is applied. */
  beforeCap: number;
  /** What is left before the out-of-pocket maximum is reached. */
  oopRemaining: number;
  /** True when the out-of-pocket maximum lowered what the patient pays. */
  oopCapApplied: boolean;
  patientPays: number;
  insurancePays: number;
}

export interface EstimateRequest extends PlanInputs {
  allowedAmountLow: number;
  allowedAmountHigh: number;
}

export interface EstimateResult {
  low: CostBreakdown;
  high: CostBreakdown;
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function calculateCost(allowed: number, plan: PlanInputs): CostBreakdown {
  const deductiblePortion = Math.min(Math.max(plan.deductible - plan.deductibleMet, 0), allowed);
  const afterDeductible = allowed - deductiblePortion;
  const copayPortion = Math.min(plan.copay, afterDeductible);
  const coinsurancePortion = (afterDeductible - copayPortion) * (plan.coinsurancePct / 100);
  const beforeCap = deductiblePortion + copayPortion + coinsurancePortion;
  const oopRemaining = Math.max(plan.oopMax - plan.oopMet, 0);
  const patientPays = Math.min(beforeCap, oopRemaining);

  return {
    allowed: cents(allowed),
    deductiblePortion: cents(deductiblePortion),
    copayPortion: cents(copayPortion),
    coinsurancePortion: cents(coinsurancePortion),
    beforeCap: cents(beforeCap),
    oopRemaining: cents(oopRemaining),
    oopCapApplied: beforeCap > oopRemaining,
    patientPays: cents(patientPays),
    insurancePays: cents(allowed - patientPays),
  };
}

export function calculateEstimate(request: EstimateRequest): EstimateResult {
  const { allowedAmountLow, allowedAmountHigh, ...plan } = request;
  return {
    low: calculateCost(allowedAmountLow, plan),
    high: calculateCost(allowedAmountHigh, plan),
  };
}
