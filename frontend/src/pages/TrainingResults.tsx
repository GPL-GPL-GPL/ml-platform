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
import InfoTooltip from "@/components/InfoTooltip";
import ConceptCard from "@/components/ConceptCard";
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

export default function TrainingResults() {
  const { jobId } = useParams<{ jobId: string }>();

  const { data: job } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => jobsApi.get(jobId!),
    enabled: !!jobId,
  });

  if (!job) return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;
  if (job.status !== "COMPLETED") {
    return (
      <div className="p-6 max-w-3xl mx-auto">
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

  const evalReport = job.evaluation_report || {};
  const test = evalReport.test || {};
  const explainability = evalReport.explainability || {};
  const cm: ConfusionMatrix | undefined = explainability.confusion_matrix;
  const perClass: PerClass | undefined = explainability.per_class;
  const importance: FeatureImportance[] | undefined = explainability.feature_importance;
  const samples: PredictionSample[] | undefined = explainability.predictions_sample;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <Link to={`/jobs/${jobId}`} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          <ArrowLeft className="h-3 w-3" /> Back to training run
        </Link>
        <div className="flex items-start justify-between mt-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{job.name}</h1>
            <p className="text-sm text-muted-foreground">
              {job.model_type} · {job.task_type}
            </p>
          </div>
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" /> Completed
          </Badge>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Test set metrics</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(test).map(([k, v], i) => {
            const info = metricInfo[k] || metricInfo[k.replace("f1_macro", "f1")];
            return (
              <motion.div
                key={k}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="border rounded-lg p-4"
              >
                <div className="flex items-center gap-1.5">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                    {info?.label || k.replace(/_/g, " ")}
                  </p>
                  {info && <InfoTooltip text={info.explanation} />}
                </div>
                <p className="text-2xl font-bold tabular-nums mt-1">
                  {typeof v === "number" ? v.toFixed(4) : String(v)}
                </p>
                {info && (
                  <p className="text-[10px] text-muted-foreground mt-1 leading-tight">
                    Good when: {info.goodWhen}
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Train vs val vs test comparison */}
      {(evalReport.val || evalReport.train) && (
        <div className="border rounded-xl p-5">
          <p className="text-sm font-semibold mb-3">Train vs validation vs test</p>
          <p className="text-xs text-muted-foreground mb-3">
            A big drop from validation to test usually means the model overfit. Numbers should be close.
          </p>
          <table className="text-xs w-full">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-left py-1">Metric</th>
                {evalReport.train && <th className="text-right py-1">Train</th>}
                {evalReport.val && <th className="text-right py-1">Validation</th>}
                <th className="text-right py-1">Test</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(test).map((k) => (
                <tr key={k} className="border-t">
                  <td className="py-1.5 capitalize">{k.replace(/_/g, " ")}</td>
                  {evalReport.train && (
                    <td className="text-right tabular-nums font-mono">
                      {evalReport.train[k]?.toFixed(4) ?? "—"}
                    </td>
                  )}
                  {evalReport.val && (
                    <td className="text-right tabular-nums font-mono">
                      {evalReport.val[k]?.toFixed(4) ?? "—"}
                    </td>
                  )}
                  <td className="text-right tabular-nums font-mono">{(test[k] as number)?.toFixed(4) ?? "—"}</td>
                </tr>
              ))}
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
              <p className="text-sm font-semibold">Confusion matrix</p>
            </div>
          </div>
          <ConceptCard conceptId="confusion_matrix" />
          <div className="mt-4 inline-block">
            <ConfusionMatrixView matrix={cm} />
          </div>

          {perClass && (
            <div className="mt-4">
              <p className="text-xs font-medium mb-2">Per-class breakdown</p>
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
                      <td className="text-right tabular-nums">{m.precision.toFixed(3)}</td>
                      <td className="text-right tabular-nums">{m.recall.toFixed(3)}</td>
                      <td className="text-right tabular-nums">{m.f1.toFixed(3)}</td>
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
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Predicted vs actual</p>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            A perfect model would have all dots along the diagonal line. Vertical distance from the line is
            the residual — how wrong the prediction was.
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
          <div className="flex items-center gap-2 mb-3">
            <Award className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Feature importance</p>
          </div>
          <ConceptCard conceptId="feature_importance" />
          <div className="mt-4" style={{ height: 24 * importance.length + 30 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={importance.slice(0, 20)} layout="vertical" margin={{ left: 100 }}>
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="feature" tick={{ fontSize: 10 }} width={120} />
                <RTooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="importance" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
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

function ConfusionMatrixView({ matrix }: { matrix: ConfusionMatrix }) {
  const max = Math.max(...matrix.matrix.flat());
  return (
    <table className="text-xs border-collapse">
      <thead>
        <tr>
          <th className="px-2 py-1" />
          <th className="px-2 py-1 font-normal text-muted-foreground" colSpan={matrix.labels.length}>
            Predicted →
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
                >
                  {v}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
