import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { parseInputs, type EstimateInputs } from "@/lib/estimate/data";

/** The estimate being worked on. Kept for this browser tab only; saved estimates live in the database. */
const STORAGE_KEY = "medestimate.current";

interface EstimateValue {
  inputs: EstimateInputs | null;
  setInputs: (inputs: EstimateInputs | null) => void;
}

const EstimateContext = createContext<EstimateValue | null>(null);

function readStored(): EstimateInputs | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? parseInputs(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function EstimateProvider({ children }: { children: ReactNode }) {
  const [inputs, setState] = useState<EstimateInputs | null>(readStored);

  const setInputs = useCallback((next: EstimateInputs | null) => {
    setState(next);
    try {
      if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable (private mode); the estimate still works for this page view.
    }
  }, []);

  const value = useMemo(() => ({ inputs, setInputs }), [inputs, setInputs]);
  return <EstimateContext.Provider value={value}>{children}</EstimateContext.Provider>;
}

export function useEstimate() {
  const value = useContext(EstimateContext);
  if (!value) throw new Error("useEstimate must be used within EstimateProvider");
  return value;
}
