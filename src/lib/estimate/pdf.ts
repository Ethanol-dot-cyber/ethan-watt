import { jsPDF } from "jspdf";
import { getProcedure, getSettingLabel, type EstimateInputs, type ProviderEstimate } from "./data";
import { money, moneyRange } from "./format";

export const DISCLAIMER =
  "Illustrative estimate only. This is not a guaranteed bill. Actual costs depend on your insurance benefits and provider pricing.";

/** Builds the downloadable estimate from the calculator's numbers. */
export function buildEstimatePdf(inputs: EstimateInputs, estimate: ProviderEstimate): Blob {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const left = 56;
  const right = 556;
  let y = 64;

  const row = (label: string, value: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(11);
    doc.setTextColor(11, 27, 58);
    doc.text(label, left, y);
    doc.text(value, right, y, { align: "right" });
    y += 20;
  };
  const heading = (text: string) => {
    y += 10;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(37, 99, 235);
    doc.text(text, left, y);
    y += 8;
    doc.setDrawColor(226, 232, 240);
    doc.line(left, y, right, y);
    y += 20;
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(11, 27, 58);
  doc.text("MedEstimate", left, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(new Date().toLocaleDateString("en-US", { dateStyle: "long" }), right, y, { align: "right" });
  y += 28;
  doc.setFontSize(12);
  doc.text(`Estimate for ${inputs.firstName}`, left, y);
  y += 30;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(100, 116, 139);
  doc.text("Your estimated out-of-pocket cost", left, y);
  y += 30;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.setTextColor(11, 27, 58);
  doc.text(moneyRange(estimate.low.patientPays, estimate.high.patientPays), left, y);
  y += 24;

  heading("Your care");
  row("Procedure", getProcedure(inputs.procedureId).label);
  row("Setting", getSettingLabel(inputs.setting));
  row("Provider", estimate.provider.name);
  row("Expected price (sample data)", moneyRange(estimate.allowedLow, estimate.allowedHigh));

  heading("Breakdown");
  row("Deductible", moneyRange(estimate.low.deductiblePortion, estimate.high.deductiblePortion));
  row("Copay", moneyRange(estimate.low.copayPortion, estimate.high.copayPortion));
  row("Coinsurance", moneyRange(estimate.low.coinsurancePortion, estimate.high.coinsurancePortion));
  if (estimate.low.oopCapApplied || estimate.high.oopCapApplied) {
    row(
      "Out-of-pocket maximum adjustment",
      moneyRange(estimate.low.patientPays - estimate.low.beforeCap, estimate.high.patientPays - estimate.high.beforeCap),
    );
  }
  row("You pay", moneyRange(estimate.low.patientPays, estimate.high.patientPays), true);
  row("Insurance pays", moneyRange(estimate.low.insurancePays, estimate.high.insurancePays), true);

  heading("Your plan");
  row("Insurance provider", `${inputs.insurer} (${inputs.planType})`);
  row("Annual deductible", `${money(inputs.deductible)} (${money(inputs.deductibleMet)} paid)`);
  row("Copayment", money(inputs.copay));
  row("Coinsurance", `${inputs.coinsurancePct}%`);
  row("Out-of-pocket maximum", `${money(inputs.oopMax)} (${money(inputs.oopMet)} paid)`);

  y += 16;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(doc.splitTextToSize(`${DISCLAIMER} Prices and provider ratings are sample data.`, right - left), left, y);

  return doc.output("blob");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
