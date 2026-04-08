import { motion } from "framer-motion";
import { useWizard } from "./WizardContext";
import ConceptCard from "@/components/ConceptCard";
import InfoTooltip from "@/components/InfoTooltip";

export default function StepSplit() {
  const { state, patch } = useWizard();
  const trainSize = Math.max(0, 1 - state.testSize - state.valSize);

  // Round to keep the visual stable.
  const trainPct = Math.round(trainSize * 100);
  const valPct = Math.round(state.valSize * 100);
  const testPct = Math.round(state.testSize * 100);

  const trainRows = Math.round(state.datasetRows * trainSize);
  const valRows = Math.round(state.datasetRows * state.valSize);
  const testRows = Math.round(state.datasetRows * state.testSize);

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight">Set up your data split</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Decide how much data the model trains on, validates on, and is tested with.
        </p>
      </header>

      <ConceptCard conceptId="train_val_test" defaultOpen />

      {/* Visual split bar */}
      <div className="space-y-3">
        <div className="flex h-12 rounded-lg overflow-hidden border">
          <motion.div
            layout
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="bg-emerald-500/80 flex items-center justify-center text-white text-xs font-medium"
            style={{ width: `${trainPct}%` }}
          >
            {trainPct >= 8 ? `Train ${trainPct}%` : ""}
          </motion.div>
          <motion.div
            layout
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="bg-sky-500/80 flex items-center justify-center text-white text-xs font-medium"
            style={{ width: `${valPct}%` }}
          >
            {valPct >= 6 ? `Val ${valPct}%` : ""}
          </motion.div>
          <motion.div
            layout
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="bg-violet-500/80 flex items-center justify-center text-white text-xs font-medium"
            style={{ width: `${testPct}%` }}
          >
            {testPct >= 6 ? `Test ${testPct}%` : ""}
          </motion.div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <SplitStat color="bg-emerald-500" label="Training" pct={trainPct} rows={trainRows} />
          <SplitStat color="bg-sky-500" label="Validation" pct={valPct} rows={valRows} />
          <SplitStat color="bg-violet-500" label="Test" pct={testPct} rows={testRows} />
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-4 border rounded-lg p-4">
        <SliderRow
          label="Test set size"
          value={state.testSize}
          min={0.05}
          max={0.4}
          step={0.05}
          onChange={(v) => patch({ testSize: v })}
        />
        <SliderRow
          label="Validation set size"
          value={state.valSize}
          min={0.05}
          max={0.3}
          step={0.05}
          onChange={(v) => patch({ valSize: v })}
        />
      </div>

      {/* Imputation strategy */}
      <div className="border rounded-lg p-4 space-y-3">
        <div>
          <p className="text-sm font-medium flex items-center gap-2">
            How should we handle missing values? <InfoTooltip termId="imputation" />
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Most models can't deal with empty cells, so we fill them in before training.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(["mean", "median", "zero"] as const).map((s) => {
            const selected = state.imputeStrategy === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => patch({ imputeStrategy: s })}
                className={`text-left rounded-lg border p-3 transition-all ${
                  selected
                    ? "border-primary bg-primary/5"
                    : "hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <p className="text-sm font-medium capitalize">{s}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {s === "mean"
                    ? "Average of the column. Good default for normally distributed data."
                    : s === "median"
                    ? "Middle value. Resistant to outliers."
                    : "Replace with 0. Use only when 0 is meaningful."}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SplitStat({
  color,
  label,
  pct,
  rows,
}: {
  color: string;
  label: string;
  pct: number;
  rows: number;
}) {
  return (
    <div className="border rounded-lg p-3">
      <div className="flex items-center justify-center gap-2 mb-1">
        <span className={`h-2 w-2 rounded-full ${color}`} />
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <p className="text-lg font-semibold tabular-nums">{pct}%</p>
      <p className="text-[10px] text-muted-foreground">{rows.toLocaleString()} rows</p>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex justify-between text-sm mb-1.5">
        <span>{label}</span>
        <span className="font-mono text-xs text-muted-foreground">{Math.round(value * 100)}%</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}
