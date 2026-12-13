import { describe, expect, it } from "vitest";
import { calculateCost, calculateEstimate, type PlanInputs } from "./engine";
import { SAMPLE_INPUTS, estimateForProvider } from "./data";

// Sample scenario from the brief: PPO, $1,500 deductible with $1,450 met,
// $25 copay, 20% coinsurance, $4,000 out-of-pocket max with $1,450 met.
const plan: PlanInputs = {
  deductible: 1500,
  deductibleMet: 1450,
  copay: 25,
  coinsurancePct: 20,
  oopMax: 4000,
  oopMet: 1450,
};

describe("calculateEstimate", () => {
  it("Riverside Med Center: $575–$725 allowed → patient pays $175–$205", () => {
    const { low, high } = calculateEstimate({ allowedAmountLow: 575, allowedAmountHigh: 725, ...plan });
    expect(low.patientPays).toBe(175);
    expect(high.patientPays).toBe(205);
    expect(low).toMatchObject({ deductiblePortion: 50, copayPortion: 25, coinsurancePortion: 100, insurancePays: 400 });
    expect(high).toMatchObject({ deductiblePortion: 50, copayPortion: 25, coinsurancePortion: 130, insurancePays: 520 });
  });

  it("Metrohealth Clinic: $450–$600 allowed → patient pays $150–$180", () => {
    const { low, high } = calculateEstimate({ allowedAmountLow: 450, allowedAmountHigh: 600, ...plan });
    expect([low.patientPays, high.patientPays]).toEqual([150, 180]);
  });

  it("City General Hospital: $800–$1,100 allowed → patient pays $220–$280", () => {
    const { low, high } = calculateEstimate({ allowedAmountLow: 800, allowedAmountHigh: 1100, ...plan });
    expect([low.patientPays, high.patientPays]).toEqual([220, 280]);
  });
});

describe("calculateCost", () => {
  it("never charges more deductible than the allowed amount", () => {
    const result = calculateCost(30, plan);
    expect(result).toMatchObject({ deductiblePortion: 30, copayPortion: 0, coinsurancePortion: 0, patientPays: 30, insurancePays: 0 });
  });

  it("skips the deductible once it has been fully met", () => {
    const result = calculateCost(500, { ...plan, deductibleMet: 1500 });
    // $25 copay + 20% of the remaining $475
    expect(result).toMatchObject({ deductiblePortion: 0, copayPortion: 25, coinsurancePortion: 95, patientPays: 120, insurancePays: 380 });
  });

  it("caps what the patient pays at the remaining out-of-pocket maximum", () => {
    const result = calculateCost(10000, { ...plan, oopMet: 3900 });
    expect(result.beforeCap).toBe(2060);
    expect(result.oopCapApplied).toBe(true);
    expect(result.patientPays).toBe(100);
    expect(result.insurancePays).toBe(9900);
  });

  it("charges nothing when the out-of-pocket maximum is already reached", () => {
    const result = calculateCost(800, { ...plan, oopMet: 4000 });
    expect(result.patientPays).toBe(0);
    expect(result.insurancePays).toBe(800);
  });
});

describe("sample price table", () => {
  it("reproduces the sample scenario for each provider", () => {
    const range = (providerId: string) => {
      const e = estimateForProvider(SAMPLE_INPUTS, providerId);
      return [e.allowedLow, e.allowedHigh, e.low.patientPays, e.high.patientPays];
    };
    expect(range("riverside")).toEqual([575, 725, 175, 205]);
    expect(range("metrohealth")).toEqual([450, 600, 150, 180]);
    expect(range("city-general")).toEqual([800, 1100, 220, 280]);
  });

  it("matches the sample estimates new accounts start with", () => {
    const blood = estimateForProvider({ ...SAMPLE_INPUTS, procedureId: "blood-test" }, "metrohealth");
    expect([blood.low.patientPays, blood.high.patientPays]).toEqual([30, 70]);
    const pt = estimateForProvider({ ...SAMPLE_INPUTS, procedureId: "pt-visit" }, "city-general");
    expect([pt.low.patientPays, pt.high.patientPays]).toEqual([86, 106]);
  });
});
