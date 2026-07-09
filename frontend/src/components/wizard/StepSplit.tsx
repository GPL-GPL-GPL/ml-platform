import { motion } from "framer-motion";
import { GraduationCap, ClipboardList, Lock, Clock, Scale, Target } from "lucide-react";
import { useWizard } from "./WizardContext";
import LearnMore from "@/components/LearnMore";
import GlossaryTerm from "@/components/GlossaryTerm";

const DATETIME_DTYPE_RE = /datetime|timestamp|^date$/i;

export default function StepSplit() {
  const { state, patch } = useWizard();
  const trainSize = Math.max(0, 1 - state.testSize - state.valSize);
  const datetimeColumns = state.datasetColumns.filter((c) => DATETIME_DTYPE_RE.test(c.dtype));
  const usingTimeSplit = !!state.timeSplitColumn;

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
        <h2 className="text-lg font-semibold tracking-tight">Set up your data split</h2>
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

      {/* Class imbalance (classification only) */}
      {state.taskType === "classification" && (
        <div className="border rounded-lg p-4 space-y-3">
          <div className="flex items-start gap-2">
            <Scale className="h-4 w-4 text-muted-foreground mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium">Handle class imbalance</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                When one class is rare (e.g. churn is 5% of customers), models drift toward the
                majority. These levers are combinable \u2014 you can use both.
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium mb-1.5">Weighting strategy</p>
            <div className="grid grid-cols-2 gap-2">
              {(["none", "balanced"] as const).map((s) => {
                const selected = state.classWeightStrategy === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => patch({ classWeightStrategy: s })}
                    className={`text-left rounded-lg border p-3 transition-all ${
                      selected
                        ? "border-primary bg-primary/5"
                        : "hover:border-primary/40 hover:bg-muted/30"
                    }`}
                  >
                    <p className="text-sm font-medium">
                      {s === "none" ? "No weighting" : "Balanced weights"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {s === "none"
                        ? "Train as-is. Default."
                        : "Weight each class inversely to its frequency (class_weight / scale_pos_weight / auto_class_weights)."}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-start gap-2 cursor-pointer border rounded-lg p-3 hover:bg-muted/30">
            <input
              type="checkbox"
              checked={state.smote}
              onChange={(e) => patch({ smote: e.target.checked })}
              className="mt-0.5 accent-primary"
            />
            <div>
              <p className="text-sm font-medium">Oversample minority class (SMOTE)</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Synthesize new minority-class rows by interpolating between existing ones.
                Applied to the training split only, after preprocessing.
              </p>
            </div>
          </label>
        </div>
      )}

      {/* Threshold tuning (binary classification only) */}
      {state.taskType === "classification" && state.targetUniqueCount === 2 && (
        <div className="border rounded-lg p-4 space-y-3">
          <div className="flex items-start gap-2">
            <Target className="h-4 w-4 text-muted-foreground mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium">Tune the decision threshold</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                The default cutoff (0.5) is rarely optimal for imbalanced targets. Pick an
                objective to tune on the validation split; test metrics at the tuned threshold
                are reported alongside the default.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {([
              { v: "none", label: "None", desc: "Keep the default threshold of 0.5." },
              { v: "max_f1", label: "Max F1", desc: "Best balance of precision & recall on validation." },
              { v: "max_lift_top_decile", label: "Top-10% lift", desc: "Cutoff that surfaces the top-10% riskiest rows \u2014 retention spend prioritization." },
            ] as const).map((opt) => {
              const selected = state.thresholdTuning === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => patch({ thresholdTuning: opt.v })}
                  className={`text-left rounded-lg border p-3 transition-all ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <p className="text-sm font-medium">{opt.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Probability calibration (classification only) */}
      {state.taskType === "classification" && (
        <div className="border rounded-lg p-4 space-y-2">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={state.calibrate}
              onChange={(e) => patch({ calibrate: e.target.checked })}
              className="mt-0.5 accent-primary"
            />
            <div>
              <p className="text-sm font-medium">Calibrate output probabilities</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Wrap the fitted model with isotonic calibration using the validation split. This
                doesn't change the model's ranking \u2014 only rescales the probability values so
                they're usable as "probability of churn in 30 days" for prioritizing retention spend.
              </p>
            </div>
          </label>
        </div>
      )}

      {/* Time-based split */}
      <div className="border rounded-lg p-4 space-y-3">
        <div className="flex items-start gap-2">
          <Clock className="h-4 w-4 text-muted-foreground mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium">Use a time-based split?</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              For time-ordered problems like churn, a random split leaks future into past. Pick a
              datetime column and we'll split chronologically: train on the earliest rows,
              validate on the middle, test on the latest.
            </p>
          </div>
        </div>
        {datetimeColumns.length === 0 ? (
          <p className="text-xs text-muted-foreground italic border-t pt-3">
            No datetime columns detected in this dataset. A random split will be used.
          </p>
        ) : (
          <>
            <select
              value={state.timeSplitColumn ?? ""}
              onChange={(e) => patch({ timeSplitColumn: e.target.value || null })}
              className="w-full border rounded-md px-3 py-2 text-sm bg-background"
            >
              <option value="">None (random split)</option>
              {datetimeColumns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} <span>({c.dtype})</span>
                </option>
              ))}
            </select>
            {usingTimeSplit && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded px-2 py-1.5">
                Chronological mode: the train/val/test sizes above will be applied as
                past-to-future slices. The datetime column is dropped from the feature set.
              </p>
            )}
          </>
        )}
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
