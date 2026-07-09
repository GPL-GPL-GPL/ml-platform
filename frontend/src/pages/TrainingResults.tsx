import { useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Award,
  TrendingUp,
  BarChart3,
  Grid3x3,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  AlertTriangle,
  Sparkles,
  Target,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RTooltip,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { jobsApi } from "@/api/client";
import Badge from "@/components/Badge";
import MetricGauge from "@/components/MetricGauge";
import LearnMore from "@/components/LearnMore";
import GlossaryTerm from "@/components/GlossaryTerm";
import { metricInfo } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

interface ConfusionMatrix {
  labels: string[];
  matrix: number[][];
}
interface PerClass {
  [k: string]: { precision: number; recall: number; f1: number; support: number };
}
interface FeatureImportance {
  feature: string;
  importance: number;
}
interface PredictionSample {
  actual: number;
  predicted: number;
  residual: number;
}
interface ShapGlobalRow {
  feature: string;
  mean_abs_shap: number;
}
interface ShapContribution {
  feature: string;
  shap: number;
  value: number;
}
interface ShapPerRow {
  row_idx: number;
  base_value: number;
  prediction: number | null;
  contributions: ShapContribution[];
}
interface ShapReport {
  global?: ShapGlobalRow[];
  per_row?: ShapPerRow[];
}
interface ThresholdReport {
  value: number;
  objective: "max_f1" | "max_lift_top_decile" | string;
  test_metrics_at_threshold: Record<string, number>;
}

const THRESHOLD_OBJECTIVE_LABEL: Record<string, string> = {
  max_f1: "max F1 on validation",
  max_lift_top_decile: "max lift at top 10% on validation",
};

export default function TrainingResults() {
  const { jobId } = useParams<{ jobId: string }>();

  const { data: job } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => jobsApi.get(jobId!),
    enabled: !!jobId,
  });

  const evalReport = job?.evaluation_report || {};
  const threshold: ThresholdReport | undefined = evalReport.threshold;
  const [useTunedThreshold, setUseTunedThreshold] = useState<boolean>(true);

  if (!job) return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;
  if (job.status !== "COMPLETED") {
    return (
      <div className="p-5 max-w-3xl mx-auto">
        <Link to={`/jobs/${jobId}`} className="text-xs text-muted-foreground inline-flex items-center gap-1">
          <ArrowLeft className="h-3 w-3" /> Back to training run
        </Link>
        <div className="mt-4 border rounded-lg p-8 text-center">
          <AlertCircle className="h-8 w-8 text-amber-500 mx-auto mb-2" />
          <p className="text-sm font-medium">No results yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Results will appear here once the training run finishes.
          </p>
        </div>
      </div>
    );
  }

  const testDefault = evalReport.test || {};
  const explainability = evalReport.explainability || {};
  const cm: ConfusionMatrix | undefined = explainability.confusion_matrix;
  const perClass: PerClass | undefined = explainability.per_class;
  const importance: FeatureImportance[] | undefined = explainability.feature_importance;
  const samples: PredictionSample[] | undefined = explainability.predictions_sample;
  const shap: ShapReport | undefined = explainability.shap;

  const showTuned = !!threshold && useTunedThreshold;
  const test: Record<string, number> = showTuned
    ? { ...testDefault, ...threshold.test_metrics_at_threshold }
    : testDefault;

  // Detect potential overfitting
  const trainTest = evalReport.train && evalReport.test;
  const overfit = trainTest
    ? Object.keys(test).some((k) => {
        const trainVal = evalReport.train?.[k];
        const testVal = test[k] as number;
        if (typeof trainVal !== "number" || typeof testVal !== "number") return false;
        return Math.abs(trainVal - testVal) > 0.1;
      })
    : false;

  return (
    <div className="p-5 max-w-5xl mx-auto space-y-4">
      <div>
        <Link to={`/jobs/${jobId}`} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          <ArrowLeft className="h-3 w-3" /> Back to training run
        </Link>
        <div className="flex items-start justify-between mt-2">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">{job.name}</h1>
            <p className="text-sm text-muted-foreground">
              {job.model_type} · {job.task_type}
            </p>
          </div>
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" /> Completed
          </Badge>
        </div>
      </div>

      {/* Test set metrics with quality gauges */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <TrendingUp className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Test set metrics</p>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          These scores come from the <GlossaryTerm term="test_set">test set</GlossaryTerm> --
          data the model never saw during training. This is your honest report card.
        </p>

        {threshold && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-md border border-primary/25 bg-primary/5 p-3 text-xs">
            <div className="flex items-start gap-2">
              <Target className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <p className="text-muted-foreground leading-relaxed">
                <span className="font-medium text-foreground">
                  {showTuned
                    ? `Metrics shown at tuned threshold ${threshold.value.toFixed(3)}`
                    : `Metrics shown at default threshold 0.5`}
                </span>{" "}
                ({THRESHOLD_OBJECTIVE_LABEL[threshold.objective] ?? threshold.objective}).
                A tuned threshold re-draws the classification cutoff on probabilities to
                maximize your chosen objective on the validation set.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUseTunedThreshold((v) => !v)}
              className="shrink-0 border rounded-md px-2 py-1 text-[11px] font-medium hover:bg-muted/60 transition-colors"
            >
              {showTuned ? "Show default 0.5" : `Show tuned ${threshold.value.toFixed(3)}`}
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(test).map(([k, v]) => (
            <motion.div
              key={k}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <MetricGauge
                metricKey={k}
                value={v as number}
                showInterpretation
              />
            </motion.div>
          ))}
        </div>
      </div>

      {/* Overfitting warning */}
      {overfit && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
          <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-medium">Possible <GlossaryTerm term="overfitting">overfitting</GlossaryTerm> detected</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              There's a noticeable gap between training and test performance. This means the model
              may have memorized the training data rather than learning general patterns. Consider:
              reducing model complexity, adding more training data, or increasing regularization.
            </p>
          </div>
        </div>
      )}

      {/* Train vs val vs test comparison */}
      {(evalReport.val || evalReport.train) && (
        <div className="border rounded-xl p-5">
          <p className="text-sm font-semibold mb-1">Train vs validation vs test</p>
          <p className="text-xs text-muted-foreground mb-3">
            A big drop from training to test usually means <GlossaryTerm term="overfitting" />.
            Numbers should be close across all three splits.
          </p>
          <table className="text-xs w-full">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-left py-1">Metric</th>
                {evalReport.train && <th className="text-right py-1">Train</th>}
                {evalReport.val && <th className="text-right py-1">Validation</th>}
                <th className="text-right py-1">Test</th>
                {evalReport.train && <th className="text-right py-1">Gap</th>}
              </tr>
            </thead>
            <tbody>
              {Object.keys(test).map((k) => {
                const trainVal = evalReport.train?.[k];
                const testVal = test[k] as number;
                const gap = typeof trainVal === "number" && typeof testVal === "number"
                  ? trainVal - testVal
                  : null;
                return (
                  <tr key={k} className="border-t">
                    <td className="py-1.5 capitalize">{k.replace(/_/g, " ")}</td>
                    {evalReport.train && (
                      <td className="text-right tabular-nums font-mono">
                        {evalReport.train[k]?.toFixed(4) ?? "--"}
                      </td>
                    )}
                    {evalReport.val && (
                      <td className="text-right tabular-nums font-mono">
                        {evalReport.val[k]?.toFixed(4) ?? "--"}
                      </td>
                    )}
                    <td className="text-right tabular-nums font-mono font-medium">
                      {testVal?.toFixed(4) ?? "--"}
                    </td>
                    {evalReport.train && (
                      <td className={cn(
                        "text-right tabular-nums font-mono text-xs",
                        gap !== null && Math.abs(gap) > 0.1 ? "text-amber-600 font-medium" : "text-muted-foreground"
                      )}>
                        {gap !== null ? (gap > 0 ? `+${gap.toFixed(4)}` : gap.toFixed(4)) : "--"}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Confusion matrix */}
      {cm && (
        <div className="border rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Grid3x3 className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold">
                <GlossaryTerm term="confusion_matrix">Confusion matrix</GlossaryTerm>
              </p>
            </div>
          </div>
          <LearnMore conceptId="confusion_matrix" variant="compact" />
          <div className="mt-4 inline-block">
            <ConfusionMatrixView matrix={cm} />
          </div>

          {perClass && (
            <div className="mt-4">
              <p className="text-xs font-medium mb-1">Per-class breakdown</p>
              <p className="text-[10px] text-muted-foreground mb-2">
                <GlossaryTerm term="precision" /> = how accurate the positive predictions are.{" "}
                <GlossaryTerm term="recall" /> = how many positives we caught.{" "}
                <GlossaryTerm term="f1">F1</GlossaryTerm> = balance of both.
              </p>
              <table className="text-xs w-full">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="text-left py-1">Class</th>
                    <th className="text-right py-1">Precision</th>
                    <th className="text-right py-1">Recall</th>
                    <th className="text-right py-1">F1</th>
                    <th className="text-right py-1">Support</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(perClass).map(([cls, m]) => (
                    <tr key={cls} className="border-t">
                      <td className="py-1.5 font-mono">{cls}</td>
                      <td className="text-right tabular-nums font-mono">{m.precision.toFixed(3)}</td>
                      <td className="text-right tabular-nums font-mono">{m.recall.toFixed(3)}</td>
                      <td className="text-right tabular-nums font-mono">{m.f1.toFixed(3)}</td>
                      <td className="text-right tabular-nums text-muted-foreground">{m.support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Residuals (regression) */}
      {samples && samples.length > 0 && (
        <div className="border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Predicted vs actual</p>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            A perfect model would have all dots along the diagonal line. Points far from the line
            are cases where the model struggled. Hover a dot to see the actual prediction error.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual"
                  tick={{ fontSize: 11 }}
                  label={{ value: "Actual", position: "insideBottomRight", fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted"
                  tick={{ fontSize: 11 }}
                  label={{ value: "Predicted", angle: -90, position: "insideLeft", fontSize: 11 }}
                />
                <RTooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  segment={[
                    { x: Math.min(...samples.map((s) => s.actual)), y: Math.min(...samples.map((s) => s.actual)) },
                    { x: Math.max(...samples.map((s) => s.actual)), y: Math.max(...samples.map((s) => s.actual)) },
                  ]}
                  stroke="hsl(var(--primary))"
                  strokeDasharray="4 4"
                />
                <Scatter data={samples} fill="hsl(var(--primary))" fillOpacity={0.7} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Feature importance */}
      {importance && importance.length > 0 && (
        <div className="border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1">
            <Award className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">
              <GlossaryTerm term="feature_importance">Feature importance</GlossaryTerm>
            </p>
          </div>
          <LearnMore conceptId="feature_importance" variant="compact" />
          <div className="mt-4" style={{ height: 24 * Math.min(importance.length, 20) + 30 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={importance.slice(0, 20)} layout="vertical" margin={{ left: 100 }}>
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="feature" tick={{ fontSize: 10, fontFamily: "'JetBrains Mono'" }} width={120} />
                <RTooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="importance" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* Sanity check tip */}
          <p className="text-[10px] text-muted-foreground mt-3 italic">
            Sanity check: does the most important feature make sense for your domain? If an ID
            column or timestamp dominates, you may have <GlossaryTerm term="data_leakage">data leakage</GlossaryTerm>.
          </p>
        </div>
      )}

      {/* SHAP global feature impact */}
      {shap?.global && shap.global.length > 0 && (
        <div className="border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">SHAP feature impact</p>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Mean absolute <GlossaryTerm term="shap">SHAP</GlossaryTerm> value per feature on
            the test set. Bigger bars = bigger typical effect on the model's prediction,
            regardless of direction. Unlike the default feature-importance above, SHAP accounts
            for feature interactions and is comparable across model types.
          </p>
          <div style={{ height: 24 * Math.min(shap.global.length, 20) + 30 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shap.global.slice(0, 20)} layout="vertical" margin={{ left: 100 }}>
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis
                  type="category"
                  dataKey="feature"
                  tick={{ fontSize: 10, fontFamily: "'JetBrains Mono'" }}
                  width={120}
                />
                <RTooltip contentStyle={{ fontSize: 11 }} formatter={(v: number) => v.toFixed(4)} />
                <Bar dataKey="mean_abs_shap" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* SHAP per-row waterfall */}
      {shap?.per_row && shap.per_row.length > 0 && (
        <ShapWaterfallSection rows={shap.per_row} />
      )}

      {/* MLflow link */}
      {job.mlflow_run_id && (
        <div className="text-xs text-muted-foreground">
          Logged to MLflow as run{" "}
          <code className="font-mono bg-muted px-1.5 py-0.5 rounded">{job.mlflow_run_id}</code>
        </div>
      )}
    </div>
  );
}

function ShapWaterfallSection({ rows }: { rows: ShapPerRow[] }) {
  const [selectedIdx, setSelectedIdx] = useState<number>(rows[0]?.row_idx ?? 0);
  const row = useMemo(
    () => rows.find((r) => r.row_idx === selectedIdx) ?? rows[0],
    [rows, selectedIdx],
  );

  if (!row) return null;

  const TOP_N = 15;
  const sorted = [...row.contributions].sort(
    (a, b) => Math.abs(b.shap) - Math.abs(a.shap),
  );
  const top = sorted.slice(0, TOP_N);
  const rest = sorted.slice(TOP_N);
  const restSum = rest.reduce((s, c) => s + c.shap, 0);
  const steps: { label: string; value: number; shap: number }[] = top.map((c) => ({
    label: c.feature,
    value: c.value,
    shap: c.shap,
  }));
  if (rest.length > 0) {
    steps.push({
      label: `+${rest.length} other features`,
      value: NaN,
      shap: restSum,
    });
  }

  const endValue =
    row.prediction ?? row.base_value + steps.reduce((s, c) => s + c.shap, 0);

  // Compute per-step running totals to draw waterfall bars
  let running = row.base_value;
  const barRows = steps.map((s) => {
    const start = running;
    const end = running + s.shap;
    running = end;
    return { ...s, start, end };
  });
  const allValues = [row.base_value, endValue, ...barRows.flatMap((b) => [b.start, b.end])];
  const minV = Math.min(...allValues);
  const maxV = Math.max(...allValues);
  const range = maxV - minV || 1;

  const scalePct = (v: number) => ((v - minV) / range) * 100;

  return (
    <div className="border rounded-xl p-5">
      <div className="flex items-center justify-between mb-1 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Per-row SHAP waterfall</p>
        </div>
        <label className="text-xs text-muted-foreground flex items-center gap-2">
          Row
          <select
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="border rounded-md px-2 py-1 text-xs bg-background"
          >
            {rows.map((r) => (
              <option key={r.row_idx} value={r.row_idx}>
                #{r.row_idx}
                {r.prediction !== null && r.prediction !== undefined
                  ? ` -- pred ${r.prediction.toFixed(3)}`
                  : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        How this single test row's prediction was built up from the model's baseline.
        Green bars push the prediction higher, red bars pull it down. The sum of all
        contributions, starting from the base value, equals the final prediction.
      </p>

      <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-2 font-mono">
        <span>Base value: {row.base_value.toFixed(4)}</span>
        <span>
          Prediction: {typeof endValue === "number" ? endValue.toFixed(4) : "--"}
        </span>
      </div>

      <div className="space-y-1.5">
        {barRows.map((b, i) => {
          const positive = b.shap >= 0;
          const leftPct = scalePct(Math.min(b.start, b.end));
          const widthPct = Math.max(0.5, (Math.abs(b.shap) / range) * 100);
          return (
            <div key={i} className="flex items-center gap-2 text-[11px]">
              <div className="w-36 truncate font-mono text-right" title={b.label}>
                {b.label}
              </div>
              <div className="w-16 text-right tabular-nums font-mono text-muted-foreground">
                {Number.isNaN(b.value) ? "--" : b.value.toFixed(3)}
              </div>
              <div className="relative flex-1 h-5 bg-muted/30 rounded">
                <div
                  className={cn(
                    "absolute top-0 h-full rounded",
                    positive ? "bg-emerald-500/70" : "bg-red-500/70",
                  )}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  title={`${positive ? "+" : ""}${b.shap.toFixed(4)}`}
                />
              </div>
              <div
                className={cn(
                  "w-20 text-right tabular-nums font-mono",
                  positive ? "text-emerald-600" : "text-red-600",
                )}
              >
                {positive ? "+" : ""}
                {b.shap.toFixed(4)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ConfusionMatrixView({ matrix }: { matrix: ConfusionMatrix }) {
  const max = Math.max(...matrix.matrix.flat());
  return (
    <table className="text-xs border-collapse">
      <thead>
        <tr>
          <th className="px-2 py-1" />
          <th className="px-2 py-1 font-normal text-muted-foreground" colSpan={matrix.labels.length}>
            Predicted
          </th>
        </tr>
        <tr>
          <th className="px-2 py-1" />
          {matrix.labels.map((l) => (
            <th key={l} className="px-3 py-1 font-mono font-normal text-muted-foreground">
              {l}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {matrix.matrix.map((row, i) => (
          <tr key={i}>
            <th className="px-2 py-1 font-mono font-normal text-right text-muted-foreground">
              {i === 0 && (
                <span className="text-[9px] text-muted-foreground/50 block -mb-1">Actual</span>
              )}
              {matrix.labels[i]}
            </th>
            {row.map((v, j) => {
              const intensity = max > 0 ? v / max : 0;
              const isDiagonal = i === j;
              return (
                <td
                  key={j}
                  className={cn(
                    "border w-14 h-12 text-center font-mono transition-all",
                    isDiagonal ? "border-emerald-500/40" : "border-border",
                  )}
                  style={{
                    backgroundColor: isDiagonal
                      ? `hsla(160, 80%, 50%, ${intensity * 0.5})`
                      : `hsla(0, 80%, 60%, ${intensity * 0.3})`,
                  }}
                  title={`Actual: ${matrix.labels[i]}, Predicted: ${matrix.labels[j]} -- ${v} ${isDiagonal ? "correct" : "incorrect"}`}
                >
                  {v}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      <tr>
        <td colSpan={matrix.labels.length + 1} className="pt-2 text-[10px] text-muted-foreground">
          Green diagonal = correct predictions. Red off-diagonal = errors. Darker = more instances.
        </td>
      </tr>
    </table>
  );
}
