import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  BarChart3,
  Table as TableIcon,
  Network,
  Sparkles,
  ArrowLeft,
  Rocket,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RTooltip,
  ResponsiveContainer,
} from "recharts";
import { datasetsApi, insightsApi } from "@/api/client";
import Badge from "@/components/Badge";
import LearnMore from "@/components/LearnMore";
import GlossaryTerm from "@/components/GlossaryTerm";
import HoverHelp from "@/components/HoverHelp";
import { cn } from "@/lib/utils";

interface ColumnProfile {
  name: string;
  dtype: string;
  null_count: number;
  null_pct: number;
  unique_count: number;
  unique_pct: number;
  semantic_type: string;
  flags: string[];
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  std?: number;
  histogram?: { bins: number[]; counts: number[] };
  value_counts?: { value: string; count: number }[];
}

const SEMANTIC_BADGE: Record<string, { variant: "info" | "success" | "warning" | "purple" | "muted"; label: string }> = {
  numeric: { variant: "info", label: "numeric" },
  numeric_empty: { variant: "muted", label: "empty" },
  datetime: { variant: "purple", label: "datetime" },
  boolean: { variant: "success", label: "boolean" },
  categorical: { variant: "warning", label: "categorical" },
  high_cardinality_text: { variant: "muted", label: "text" },
};

export default function DatasetDetail() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"overview" | "columns" | "preview" | "correlations">("overview");
  const [selectedColumn, setSelectedColumn] = useState<string | null>(null);

  const { data: dataset } = useQuery({
    queryKey: ["dataset", datasetId],
    queryFn: () => datasetsApi.get(datasetId!),
    enabled: !!datasetId,
  });

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile", datasetId],
    queryFn: () => insightsApi.profile(datasetId!),
    enabled: !!datasetId,
  });

  const { data: preview } = useQuery({
    queryKey: ["preview", datasetId],
    queryFn: () => insightsApi.preview(datasetId!, 100),
    enabled: !!datasetId && tab === "preview",
  });

  const { data: correlations } = useQuery({
    queryKey: ["correlations", datasetId],
    queryFn: () => insightsApi.correlations(datasetId!, 20),
    enabled: !!datasetId && tab === "correlations",
  });

  if (!dataset) {
    return <div className="p-6 text-sm text-muted-foreground">Loading dataset...</div>;
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <Link to="/datasets" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          <ArrowLeft className="h-3 w-3" /> Back to datasets
        </Link>
        <div className="flex items-start justify-between mt-2">
          <div>
            <h1 className="text-2xl font-display font-bold tracking-tight">{dataset.name}</h1>
            <p className="text-sm text-muted-foreground">
              {profile?.n_rows.toLocaleString() || "?"} rows · {profile?.n_cols || "?"} columns
            </p>
          </div>
          <HoverHelp help="Open the wizard with this dataset pre-selected. You'll choose a target column, features, and model, then launch training.">
            <button
              onClick={() => navigate("/wizard")}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 shadow-sm"
            >
              <Rocket className="h-4 w-4" />
              Train a model
            </button>
          </HoverHelp>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b text-sm">
        {[
          { id: "overview", label: "Overview", icon: <Sparkles className="h-3.5 w-3.5" /> },
          { id: "columns", label: "Columns", icon: <BarChart3 className="h-3.5 w-3.5" /> },
          { id: "preview", label: "Preview", icon: <TableIcon className="h-3.5 w-3.5" /> },
          { id: "correlations", label: "Correlations", icon: <Network className="h-3.5 w-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 border-b-2 transition-colors",
              tab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview tab */}
      {tab === "overview" && profile && (
        <div className="space-y-5">
          <LearnMore conceptId="dataset_quality" defaultOpen />
          <div className="border rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-semibold">Quality score</p>
              <Badge
                variant={
                  profile.quality_score.grade === "A"
                    ? "success"
                    : profile.quality_score.grade === "B"
                    ? "info"
                    : profile.quality_score.grade === "C"
                    ? "warning"
                    : "danger"
                }
              >
                {profile.quality_score.grade} · {profile.quality_score.score}/100
              </Badge>
            </div>
            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${profile.quality_score.score}%` }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className={cn(
                  "h-full rounded-full",
                  profile.quality_score.score >= 75
                    ? "bg-emerald-500"
                    : profile.quality_score.score >= 50
                    ? "bg-amber-500"
                    : "bg-rose-500",
                )}
              />
            </div>
            {profile.quality_score.reasons.length > 0 ? (
              <ul className="text-xs text-muted-foreground space-y-1 mt-3">
                {profile.quality_score.reasons.map((r: string, i: number) => (
                  <li key={i}>· {r}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground mt-3">No issues found. Looking great!</p>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Rows" value={profile.n_rows.toLocaleString()} />
            <Stat label="Columns" value={profile.n_cols.toString()} />
            <Stat
              label="Numeric cols"
              value={profile.columns.filter((c: ColumnProfile) => c.semantic_type === "numeric").length.toString()}
            />
            <Stat
              label="Categorical cols"
              value={profile.columns
                .filter((c: ColumnProfile) =>
                  ["categorical", "boolean"].includes(c.semantic_type),
                )
                .length.toString()}
            />
          </div>
        </div>
      )}

      {/* Columns tab */}
      {tab === "columns" && profile && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1 space-y-1.5 max-h-[600px] overflow-y-auto pr-1">
            {profile.columns.map((c: ColumnProfile) => {
              const selected = selectedColumn === c.name;
              const badge = SEMANTIC_BADGE[c.semantic_type] || SEMANTIC_BADGE.numeric;
              return (
                <button
                  key={c.name}
                  onClick={() => setSelectedColumn(c.name)}
                  className={cn(
                    "w-full text-left border rounded-md p-2.5 transition-colors",
                    selected
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/30 hover:border-primary/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono truncate">{c.name}</span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                  {c.flags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {c.flags.map((f) => (
                        <Badge key={f} variant="warning">
                          {f.replace(/_/g, " ")}
                        </Badge>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <div className="md:col-span-2">
            {selectedColumn ? (
              <ColumnDetail column={profile.columns.find((c: ColumnProfile) => c.name === selectedColumn)!} />
            ) : (
              <div className="border border-dashed rounded-lg p-12 text-center text-sm text-muted-foreground">
                Select a column on the left to inspect it.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preview tab */}
      {tab === "preview" && (
        <div>
          {preview ? (
            <div className="border rounded-lg overflow-x-auto">
              <table className="text-xs w-full">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    {preview.columns.map((c: string) => (
                      <th key={c} className="px-3 py-2 text-left font-mono font-medium border-b">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row: Record<string, unknown>, i: number) => (
                    <tr key={i} className="hover:bg-muted/30">
                      {preview.columns.map((c: string) => (
                        <td key={c} className="px-3 py-1.5 border-b font-mono">
                          {row[c] === null || row[c] === undefined ? (
                            <span className="text-muted-foreground italic">null</span>
                          ) : (
                            String(row[c])
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-3 py-2 text-xs text-muted-foreground border-t">
                Showing {preview.preview_rows} of {preview.total_rows.toLocaleString()} rows
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Loading preview...</div>
          )}
        </div>
      )}

      {/* Correlations tab */}
      {tab === "correlations" && (
        <div className="space-y-4">
          <div className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-3 leading-relaxed">
            <span className="font-medium text-foreground">What am I looking at?</span> Each cell
            shows the <GlossaryTerm term="r2">correlation</GlossaryTerm> between two columns.
            Values near +1 (blue) move together; near -1 (red) move opposite; near 0 means
            no linear relationship. Highly correlated features are redundant -- you typically
            only need one of them.
          </div>
          {correlations && correlations.columns.length > 1 ? (
            <CorrelationMatrix matrix={correlations.matrix} columns={correlations.columns} />
          ) : (
            <div className="text-sm text-muted-foreground">
              Need at least 2 numeric columns to compute correlations.
            </div>
          )}
        </div>
      )}

      {profileLoading && tab === "overview" && (
        <div className="text-sm text-muted-foreground">Profiling dataset...</div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border rounded-lg p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums mt-1">{value}</p>
    </div>
  );
}

function ColumnDetail({ column }: { column: ColumnProfile }) {
  const histogramData =
    column.histogram?.counts.map((count, i) => ({
      bin: column.histogram!.bins[i]?.toFixed(1),
      count,
    })) || [];

  const valueCountsData =
    column.value_counts?.slice(0, 15).map((v) => ({
      value: v.value,
      count: v.count,
    })) || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="border rounded-lg p-5 space-y-4"
    >
      <div>
        <p className="text-sm font-semibold font-mono">{column.name}</p>
        <p className="text-xs text-muted-foreground capitalize">
          {column.semantic_type.replace(/_/g, " ")} · {column.dtype}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <MiniStat label="Nulls" value={`${column.null_pct.toFixed(1)}%`} />
        <MiniStat label="Unique" value={column.unique_count.toLocaleString()} />
        {column.mean !== undefined && <MiniStat label="Mean" value={column.mean.toFixed(2)} />}
        {column.median !== undefined && <MiniStat label="Median" value={column.median.toFixed(2)} />}
        {column.std !== undefined && column.std !== null && (
          <MiniStat label="Std" value={column.std.toFixed(2)} />
        )}
        {column.min !== undefined && <MiniStat label="Min" value={String(column.min)} />}
        {column.max !== undefined && <MiniStat label="Max" value={String(column.max)} />}
      </div>

      {histogramData.length > 0 && (
        <div>
          <p className="text-xs font-medium mb-2">Distribution</p>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData}>
                <XAxis dataKey="bin" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 9 }} />
                <RTooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="count" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {valueCountsData.length > 0 && (
        <div>
          <p className="text-xs font-medium mb-2">Top values</p>
          <div className="space-y-1">
            {valueCountsData.map((v) => (
              <div key={v.value} className="flex items-center gap-2 text-xs">
                <span className="font-mono truncate w-32">{v.value}</span>
                <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${(v.count / valueCountsData[0].count) * 100}%` }}
                  />
                </div>
                <span className="tabular-nums text-muted-foreground w-12 text-right">{v.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {column.flags.length > 0 && (
        <div className="border-t pt-3">
          <p className="text-xs font-medium mb-2">Quality flags</p>
          <div className="flex flex-wrap gap-1">
            {column.flags.map((f) => (
              <Badge key={f} variant="warning">
                {f.replace(/_/g, " ")}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/40 px-2 py-1.5">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="text-xs font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function CorrelationMatrix({
  matrix,
  columns,
}: {
  matrix: number[][];
  columns: string[];
}) {
  const cellColor = (v: number) => {
    const intensity = Math.min(1, Math.abs(v));
    const hue = v >= 0 ? 200 : 0; // sky vs rose
    return `hsl(${hue}, 80%, ${100 - intensity * 50}%)`;
  };
  return (
    <div className="border rounded-lg p-4 overflow-auto">
      <table className="text-[10px] border-collapse">
        <thead>
          <tr>
            <th />
            {columns.map((c) => (
              <th
                key={c}
                className="px-1 py-1 font-mono font-normal text-muted-foreground -rotate-45 origin-bottom-left h-20 align-bottom"
              >
                <span className="block max-w-[100px] truncate">{c}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              <th className="px-2 py-1 text-right font-mono font-normal text-muted-foreground">
                {columns[i]}
              </th>
              {row.map((v, j) => (
                <td
                  key={j}
                  className="border border-background w-9 h-9 text-center"
                  style={{ backgroundColor: cellColor(v) }}
                  title={`${columns[i]} ↔ ${columns[j]}: ${v}`}
                >
                  <span className="text-[9px] tabular-nums">{v.toFixed(1)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
