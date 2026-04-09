import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { modelsApi } from "@/api/client";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";

interface RunData {
  run_id: string;
  params: Record<string, string>;
  metrics: Record<string, number>;
  tags: Record<string, string>;
  error?: string;
}

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

export default function ModelComparison() {
  const [searchParams] = useSearchParams();
  const runIds = (searchParams.get("runs") || "").split(",").filter(Boolean);

  const { data, isLoading, error } = useQuery({
    queryKey: ["compare", runIds.join(",")],
    queryFn: () => modelsApi.compare(runIds),
    enabled: runIds.length >= 2,
  });

  const runs: RunData[] = data?.runs || [];

  if (runIds.length < 2) {
    return (
      <div className="p-6">
        <p className="text-sm text-muted-foreground">Select at least 2 models from the registry to compare.</p>
      </div>
    );
  }

  if (isLoading) return <div className="p-6 text-sm text-muted-foreground">Loading comparison...</div>;
  if (error) return <div className="p-6 text-sm text-destructive">Failed to load comparison.</div>;

  // Collect all keys
  const allParams = [...new Set(runs.flatMap((r) => Object.keys(r.params || {})))];
  const allMetrics = [...new Set(runs.flatMap((r) => Object.keys(r.metrics || {})))];

  // Find best value per metric
  const bestMetricValues: Record<string, number> = {};
  const higherIsBetter = new Set(["accuracy", "f1_macro", "roc_auc", "r2", "silhouette_score"]);
  for (const metric of allMetrics) {
    const values = runs.map((r) => r.metrics?.[metric]).filter((v) => v !== undefined) as number[];
    if (values.length === 0) continue;
    bestMetricValues[metric] = higherIsBetter.has(metric)
      ? Math.max(...values)
      : Math.min(...values);
  }

  // Build chart data (one point per run)
  const chartData = allMetrics.map((metric) => {
    const point: Record<string, number | string> = { metric };
    runs.forEach((run, i) => {
      point[`run_${i + 1}`] = run.metrics?.[metric] ?? 0;
    });
    return point;
  });

  return (
    <div className="p-6 space-y-6 font-body">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight">Model Comparison</h1>
        <p className="text-sm text-muted-foreground">
          Comparing {runs.length} runs side by side. Green = best value for each metric.
        </p>
      </div>

      {/* Educational context */}
      <div className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-3 leading-relaxed">
        <span className="font-medium text-foreground">How to read this:</span> Look at the metrics
        table first. Green values indicate the best model for each metric. Then check the
        Parameters table -- highlighted rows show where the models differ. Differences in
        hyperparameters explain differences in performance.
      </div>

      {/* Metrics table */}
      <div>
        <h2 className="text-base font-semibold mb-3">Metrics</h2>
        <div className="border rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left py-2 px-4 font-medium">Metric</th>
                {runs.map((run, i) => (
                  <th key={run.run_id} className="text-right py-2 px-4 font-medium">
                    <span style={{ color: COLORS[i % COLORS.length] }}>Run {i + 1}</span>
                    <span className="block text-xs text-muted-foreground font-normal font-mono truncate max-w-28">
                      {run.run_id.slice(0, 8)}...
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allMetrics.map((metric) => (
                <tr key={metric} className="border-b hover:bg-muted/20">
                  <td className="py-2 px-4 font-mono text-muted-foreground">{metric}</td>
                  {runs.map((run) => {
                    const val = run.metrics?.[metric];
                    const isBest = val !== undefined && val === bestMetricValues[metric];
                    return (
                      <td
                        key={run.run_id}
                        className={`text-right py-2 px-4 font-mono ${isBest ? "text-green-600 font-semibold" : ""}`}
                      >
                        {val !== undefined ? val.toFixed(4) : "-"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bar chart comparing metric values */}
      {chartData.length > 0 && (
        <div>
          <h2 className="text-base font-semibold mb-3">Metric Overview</h2>
          <div className="border rounded-lg p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ left: 10, right: 10, top: 5, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="metric" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend />
                {runs.map((run, i) => (
                  <Line
                    key={run.run_id}
                    type="monotone"
                    dataKey={`run_${i + 1}`}
                    stroke={COLORS[i % COLORS.length]}
                    strokeWidth={2}
                    name={`Run ${i + 1} (${run.run_id.slice(0, 6)})`}
                    dot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Params diff */}
      <div>
        <h2 className="text-base font-semibold mb-3">Parameters</h2>
        <div className="border rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left py-2 px-4 font-medium">Parameter</th>
                {runs.map((run, i) => (
                  <th key={run.run_id} className="text-right py-2 px-4 font-medium" style={{ color: COLORS[i % COLORS.length] }}>
                    Run {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allParams.map((param) => {
                const values = runs.map((r) => r.params?.[param] ?? "-");
                const allSame = values.every((v) => v === values[0]);
                return (
                  <tr key={param} className={`border-b hover:bg-muted/20 ${!allSame ? "bg-yellow-50/50" : ""}`}>
                    <td className="py-2 px-4 font-mono text-muted-foreground">{param}</td>
                    {values.map((val, i) => (
                      <td key={i} className={`text-right py-2 px-4 font-mono text-xs ${!allSame ? "font-semibold" : ""}`}>
                        {String(val)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Highlighted rows have different values across runs.</p>
      </div>
    </div>
  );
}
