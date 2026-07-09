import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Database, FileSpreadsheet, Upload } from "lucide-react";
import { Link } from "react-router-dom";
import { datasetsApi, insightsApi } from "@/api/client";
import { useWizard } from "./WizardContext";
import LearnMore from "@/components/LearnMore";
import Badge from "@/components/Badge";
import GlossaryTerm from "@/components/GlossaryTerm";
import { formatBytes, formatDate } from "@/lib/utils";

interface Dataset {
  id: string;
  name: string;
  status: string;
  size_bytes?: number;
  created_at: string;
  schema_info?: { columns: string[]; shape: number[]; dtypes?: Record<string, string> };
}

export default function StepDataset() {
  const { state, patch } = useWizard();

  const { data: datasets = [], isLoading } = useQuery<Dataset[]>({
    queryKey: ["datasets"],
    queryFn: datasetsApi.list,
  });

  const ready = datasets.filter((d) => d.status === "READY");

  const { data: profile } = useQuery({
    queryKey: ["profile", state.datasetId],
    queryFn: () => insightsApi.profile(state.datasetId),
    enabled: !!state.datasetId,
  });

  const selectDataset = (d: Dataset) => {
    const cols = d.schema_info?.columns ?? [];
    const dtypes = d.schema_info?.dtypes ?? {};
    patch({
      datasetId: d.id,
      datasetName: d.name,
      datasetRows: d.schema_info?.shape[0] || 0,
      datasetCols: cols.length,
      datasetColumns: cols.map((name) => ({ name, dtype: dtypes[name] ?? "unknown" })),
    });
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">Choose a dataset</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Pick the data you want to learn from. The wizard will profile it and walk you through the rest.
        </p>
      </header>

      <LearnMore conceptId="dataset_quality" />

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading datasets...</div>
      ) : ready.length === 0 ? (
        <div className="border border-dashed rounded-lg p-8 text-center">
          <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-medium">No ready datasets yet</p>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            Upload a CSV, Excel, Parquet, or JSON file to get started.
          </p>
          <Link
            to="/datasets"
            className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground h-8 px-3 rounded-md text-xs font-medium hover:bg-primary/90"
          >
            <Upload className="h-4 w-4" />
            Go to Datasets
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ready.map((d) => {
            const selected = state.datasetId === d.id;
            return (
              <motion.button
                key={d.id}
                type="button"
                onClick={() => selectDataset(d)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                className={`text-left border rounded-lg p-4 transition-all ${
                  selected
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`rounded-md p-2 ${
                      selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{d.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {d.schema_info?.shape[0]?.toLocaleString() ?? "?"} rows ·{" "}
                      {d.schema_info?.columns.length ?? "?"} columns
                      {d.size_bytes ? ` · ${formatBytes(d.size_bytes)}` : ""}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Uploaded {formatDate(d.created_at)}
                    </p>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {state.datasetId && profile && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="border rounded-lg p-4 bg-card"
        >
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              Dataset health check
            </p>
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
              Grade {profile.quality_score.grade} · {profile.quality_score.score}/100
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-4 mb-3">
            <Stat label="Rows" value={profile.n_rows.toLocaleString()} />
            <Stat label="Columns" value={profile.n_cols.toString()} />
            <Stat
              label="Avg null rate"
              value={`${(
                profile.columns.reduce((s: number, c: { null_pct: number }) => s + c.null_pct, 0) /
                profile.columns.length
              ).toFixed(1)}%`}
            />
          </div>
          {profile.quality_score.reasons.length > 0 && (
            <ul className="text-xs text-muted-foreground space-y-1 mt-2">
              {profile.quality_score.reasons.map((r: string, i: number) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-amber-500 mt-0.5">·</span>
                  {r}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 pt-3 border-t flex items-center justify-between">
            <Link
              to={`/datasets/${state.datasetId}`}
              className="text-xs text-primary hover:underline"
            >
              View full data profile
            </Link>
            <p className="text-[10px] text-muted-foreground">
              Tip: a quality grade of B or above is usually fine for a first model.
            </p>
          </div>
        </motion.div>
      )}

      {/* Contextual tip */}
      {ready.length > 0 && !state.datasetId && (
        <p className="text-xs text-muted-foreground italic text-center">
          Not sure which dataset to pick? Start with one that has the fewest missing values
          and a clear <GlossaryTerm term="target_column">target column</GlossaryTerm> you want to predict.
        </p>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums font-mono">{value}</p>
    </div>
  );
}
