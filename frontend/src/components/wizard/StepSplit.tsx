import { motion } from "framer-motion";
import { GraduationCap, ClipboardList, Lock } from "lucide-react";
import { useWizard } from "./WizardContext";
import LearnMore from "@/components/LearnMore";
import GlossaryTerm from "@/components/GlossaryTerm";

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
        <h2 className="text-2xl font-display font-bold tracking-tight">Set up your data split</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Decide how much data the model trains on, validates on, and is tested with.
        </p>
      </header>

      <LearnMore conceptId="train_val_test" defaultOpen />

      {/* School analogy — makes the train/val/test distinction click for non-ML folks. */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div className="border rounded-lg p-3 bg-emerald-500/5 border-emerald-500/20">
          <div className="flex items-center gap-2 mb-1.5">
            <GraduationCap className="h-4 w-4 text-emerald-600" />
            <p className="font-medium text-emerald-700 dark:text-emerald-400">Training</p>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-medium text-foreground">Textbook practice problems.</span> The
            model studies these examples and adjusts itself to get them right.
          </p>
        </div>
        <div className="border rounded-lg p-3 bg-sky-500/5 border-sky-500/20">
          <div className="flex items-center gap-2 mb-1.5">
            <ClipboardList className="h-4 w-4 text-sky-600" />
            <p className="font-medium text-sky-700 dark:text-sky-400">Validation</p>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-medium text-foreground">Pop quizzes during the semester.</span>{" "}
            The model never trains on these but sees its score on them, so it can self-correct
            and we can catch overfitting early.
          </p>
        </div>
        <div className="border rounded-lg p-3 bg-violet-500/5 border-violet-500/20">
          <div className="flex items-center gap-2 mb-1.5">
            <Lock className="h-4 w-4 text-violet-600" />
            <p className="font-medium text-violet-700 dark:text-violet-400">Test</p>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-medium text-foreground">The final exam, locked in a vault.</span>{" "}
            The model never sees this until training is completely finished. It's our honest report
            card on real-world performance.
          </p>
        </div>
      </div>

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

      {/* Sliders — 1% granularity, with inline help on each. */}
      <div className="space-y-5 border rounded-lg p-4">
        <SliderRow
          label="Test set size"
          help="The slice we hold back to score the finished model. Bigger test = more reliable score, but fewer rows for the model to learn from. 15% is a sensible default."
          value={state.testSize}
          min={0.05}
          max={0.4}
          step={0.01}
          onChange={(v) => patch({ testSize: v })}
        />
        <SliderRow
          label="Validation set size"
          help="The slice the model peeks at during training to catch overfitting. The model never trains on these rows, but we use them to pick the best version. 15% is typical."
          value={state.valSize}
          min={0.05}
          max={0.3}
          step={0.01}
          onChange={(v) => patch({ valSize: v })}
        />
        <p className="text-[11px] text-muted-foreground italic">
          Tip: 70/15/15 (the default) is a common starting point, not a rule. With very small
          datasets you may want a larger training share; with huge datasets even 5% test can be
          plenty.
        </p>
      </div>

      {/* Imputation strategy */}
      <div className="border rounded-lg p-4 space-y-3">
        <div>
          <p className="text-sm font-medium flex items-center gap-2">
            How should we handle <GlossaryTerm term="imputation">missing values</GlossaryTerm>?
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
  help,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  help?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {Math.round(value * 100)}%
        </span>
      </div>
      {help && <p className="text-[11px] text-muted-foreground mb-2 leading-relaxed">{help}</p>}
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
