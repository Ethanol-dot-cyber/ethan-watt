import { parseInputs, type EstimateInputs } from "./data";

/** The wizard's text-field state, its validation and its conversion to calculator inputs. */
export type FieldKey = Exclude<keyof EstimateInputs, "providerId">;
export type FormState = Record<FieldKey, string>;
export type Errors = Partial<Record<FieldKey, string>>;

/** "Paid so far this year" amounts may be left blank and then count as $0. */
export const OPTIONAL_FIELDS: FieldKey[] = ["deductibleMet", "oopMet"];
const REQUIRED_AMOUNTS: FieldKey[] = ["deductible", "copay", "coinsurancePct", "oopMax"];

export const EMPTY_FORM: FormState = {
  firstName: "",
  state: "",
  planType: "",
  procedureId: "",
  setting: "",
  zip: "",
  insurer: "",
  deductible: "",
  deductibleMet: "",
  copay: "",
  coinsurancePct: "",
  oopMax: "",
  oopMet: "",
};

export const STEP_FIELDS: FieldKey[][] = [
  ["firstName", "state", "planType"],
  ["procedureId", "setting", "zip"],
  ["insurer", "deductible", "copay", "coinsurancePct", "oopMax", "deductibleMet", "oopMet"],
];

export const toForm = (inputs: EstimateInputs): FormState => {
  const form = { ...EMPTY_FORM };
  (Object.keys(EMPTY_FORM) as FieldKey[]).forEach((k) => (form[k] = String(inputs[k])));
  return form;
};

export const isBlank = (value: string) => value.replace(/[$,%\s]/g, "") === "";

export const toNumber = (value: string) => (isBlank(value) ? NaN : Number(value.replace(/[$,%\s]/g, "")));

/** A blank optional amount counts as 0. */
const optionalAmount = (value: string) => (isBlank(value) ? 0 : toNumber(value));

export function validate(form: FormState): Errors {
  const errors: Errors = {};
  if (!form.firstName.trim()) errors.firstName = "Enter your first name.";
  if (!form.state) errors.state = "Choose your state.";
  if (!form.planType) errors.planType = "Choose your plan type.";
  if (!form.procedureId) errors.procedureId = "Choose a procedure.";
  if (!form.setting) errors.setting = "Choose where you'll have it.";
  if (!/^\d{5}$/.test(form.zip.trim())) errors.zip = "Enter a 5-digit ZIP code.";
  if (!form.insurer.trim()) errors.insurer = "Enter your insurance provider.";

  for (const key of REQUIRED_AMOUNTS) {
    const n = toNumber(form[key]);
    if (Number.isNaN(n)) errors[key] = "Enter an amount (use 0 if none).";
    else if (n < 0) errors[key] = "This can't be negative.";
  }
  for (const key of OPTIONAL_FIELDS) {
    const n = optionalAmount(form[key]);
    if (Number.isNaN(n)) errors[key] = "Enter an amount, or leave this blank.";
    else if (n < 0) errors[key] = "This can't be negative.";
  }

  if (!errors.coinsurancePct && toNumber(form.coinsurancePct) > 100) errors.coinsurancePct = "Enter a percentage from 0 to 100.";
  if (!errors.deductible && !errors.deductibleMet && optionalAmount(form.deductibleMet) > toNumber(form.deductible))
    errors.deductibleMet = "This can't be more than your deductible.";
  if (!errors.oopMax && !errors.oopMet && optionalAmount(form.oopMet) > toNumber(form.oopMax))
    errors.oopMet = "This can't be more than your out-of-pocket maximum.";
  return errors;
}

/** Turns a valid form into calculator inputs; returns null when the form is not valid. */
export function formToInputs(form: FormState, providerId: string): EstimateInputs | null {
  if (Object.keys(validate(form)).length) return null;
  return parseInputs({
    firstName: form.firstName.trim(),
    state: form.state,
    planType: form.planType,
    procedureId: form.procedureId,
    setting: form.setting,
    zip: form.zip.trim(),
    insurer: form.insurer.trim(),
    deductible: toNumber(form.deductible),
    deductibleMet: optionalAmount(form.deductibleMet),
    copay: toNumber(form.copay),
    coinsurancePct: toNumber(form.coinsurancePct),
    oopMax: toNumber(form.oopMax),
    oopMet: optionalAmount(form.oopMet),
    providerId,
  });
}
