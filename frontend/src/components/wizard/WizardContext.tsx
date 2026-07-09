import { createContext, useContext, useState, ReactNode, Dispatch, SetStateAction } from "react";

export interface DatasetColumn {
  name: string;
  dtype: string;
}

export interface WizardState {
  // Step 0
  datasetId: string;
  datasetName: string;
  datasetRows: number;
  datasetCols: number;
  datasetGrade: string;
  datasetColumns: DatasetColumn[];
  // Step 1
  taskType: "classification" | "regression" | "clustering";
  taskAutoDetected: boolean;
  // Step 2
  targetColumn: string;
  targetUniqueCount: number;
  // Step 3
  featureColumns: string[];
  // Step 4
  testSize: number;
  valSize: number;
  imputeStrategy: "mean" | "median" | "zero";
  timeSplitColumn: string | null;
  classWeightStrategy: "none" | "balanced";
  smote: boolean;
  calibrate: boolean;
  thresholdTuning: "none" | "max_f1" | "max_lift_top_decile";
  // Step 5
  modelName: string;
  hyperparams: Record<string, unknown>;
  presetName: "quick" | "balanced" | "best" | "custom";
  // Step 6
  jobName: string;
}

export const initialWizardState: WizardState = {
  datasetId: "",
  datasetName: "",
  datasetRows: 0,
  datasetCols: 0,
  datasetGrade: "",
  datasetColumns: [],
  taskType: "classification",
  taskAutoDetected: false,
  targetColumn: "",
  targetUniqueCount: 0,
  featureColumns: [],
  testSize: 0.15,
  valSize: 0.15,
  imputeStrategy: "mean",
  timeSplitColumn: null,
  classWeightStrategy: "none",
  smote: false,
  calibrate: false,
  thresholdTuning: "none",
  modelName: "",
  hyperparams: {},
  presetName: "balanced",
  jobName: "",
};

interface WizardContextValue {
  state: WizardState;
  setState: Dispatch<SetStateAction<WizardState>>;
  patch: (partial: Partial<WizardState>) => void;
  step: number;
  setStep: Dispatch<SetStateAction<number>>;
}

const WizardContext = createContext<WizardContextValue | null>(null);

export function WizardProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WizardState>(initialWizardState);
  const [step, setStep] = useState(0);
  const patch = (partial: Partial<WizardState>) =>
    setState((prev) => ({ ...prev, ...partial }));
  return (
    <WizardContext.Provider value={{ state, setState, patch, step, setStep }}>
      {children}
    </WizardContext.Provider>
  );
}

export function useWizard() {
  const ctx = useContext(WizardContext);
  if (!ctx) throw new Error("useWizard must be used inside WizardProvider");
  return ctx;
}
