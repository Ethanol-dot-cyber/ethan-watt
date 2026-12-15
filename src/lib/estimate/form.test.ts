import { describe, expect, it } from "vitest";
import { SAMPLE_INPUTS } from "./data";
import { formToInputs, toForm, validate } from "./form";

const sample = toForm(SAMPLE_INPUTS);

describe("amounts paid so far this year", () => {
  it("may be left blank and then count as $0", () => {
    const form = { ...sample, deductibleMet: "", oopMet: "  " };
    expect(validate(form)).toEqual({});
    const inputs = formToInputs(form, "riverside");
    expect(inputs?.deductibleMet).toBe(0);
    expect(inputs?.oopMet).toBe(0);
  });

  it("keeps entered values exactly", () => {
    const inputs = formToInputs(sample, "riverside");
    expect(inputs).toEqual(SAMPLE_INPUTS);
  });

  it("can't exceed the deductible or the out-of-pocket maximum", () => {
    const errors = validate({ ...sample, deductibleMet: "1501", oopMet: "4001" });
    expect(errors.deductibleMet).toBe("This can't be more than your deductible.");
    expect(errors.oopMet).toBe("This can't be more than your out-of-pocket maximum.");
  });
});

describe("plan costs", () => {
  it("are still required", () => {
    const errors = validate({ ...sample, deductible: "", copay: "", coinsurancePct: "", oopMax: "" });
    expect(Object.keys(errors).sort()).toEqual(["coinsurancePct", "copay", "deductible", "oopMax"]);
    expect(formToInputs({ ...sample, deductible: "" }, "riverside")).toBeNull();
  });
});
