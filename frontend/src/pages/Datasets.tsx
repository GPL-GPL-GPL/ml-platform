import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { datasetsApi } from "@/api/client";
import StatusBadge from "@/components/StatusBadge";
import HoverHelp from "@/components/HoverHelp";
import { formatBytes, formatDate } from "@/lib/utils";
import { Upload, Trash2, FileText, ChevronDown, ChevronRight, BarChart3, Lightbulb } from "lucide-react";

interface Dataset {
  id: string;
  name: string;
  original_filename: string;
  size_bytes: number;
  status: string;
  created_at: string;
  description?: string;
  schema_info?: { columns: string[]; shape: number[] };
  quality_report?: Record<string, { null_count: number; null_pct: number; dtype: string; unique_count: number; mean?: number; std?: number }>;
}

function QualityReport({ report }: { report: Dataset["quality_report"] }) {
  if (!report) return null;
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-muted-foreground border-b">
            <th className="text-left py-1 pr-4">Column</th>
            <th className="text-right py-1 pr-4">Type</th>
            <th className="text-right py-1 pr-4">Nulls</th>
            <th className="text-right py-1 pr-4">Unique</th>
            <th className="text-right py-1">Mean</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(report).map(([col, stats]) => (
            <tr key={col} className="border-b border-border/50">
              <td className="py-1 pr-4 font-mono">{col}</td>
              <td className="text-right py-1 pr-4 text-muted-foreground">{stats.dtype}</td>
              <td className={`text-right py-1 pr-4 ${stats.null_pct > 10 ? "text-destructive" : ""}`}>
                {stats.null_pct}%
              </td>
              <td className="text-right py-1 pr-4">{stats.unique_count}</td>
              <td className="text-right py-1">{stats.mean !== undefined ? stats.mean.toFixed(3) : "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Datasets() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: datasets = [], isLoading } = useQuery<Dataset[]>({
    queryKey: ["datasets"],
    queryFn: datasetsApi.list,
    refetchInterval: 3000,
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => datasetsApi.upload(file, setUploadProgress),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["datasets"] });
      setUploadProgress(null);
    },
    onError: () => setUploadProgress(null),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => datasetsApi.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["datasets"] }),
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadMutation.mutate(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) uploadMutation.mutate(file);
  };

  return (
    <div className="p-6 space-y-6 font-body">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Datasets</h1>
          <p className="text-sm text-muted-foreground">Upload and manage training data</p>
        </div>
        <HoverHelp help="Upload a new dataset. Accepts CSV, Excel, Parquet, or JSON. The platform auto-profiles every column once the upload completes.">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Upload className="h-4 w-4" />
            Upload Dataset
          </button>
        </HoverHelp>
        <input ref={fileInputRef} type="file" className="hidden" accept=".csv,.xlsx,.xls,.parquet,.json" onChange={handleFileSelect} />
      </div>

      {/* Educational context for first-time users */}
      {datasets.length === 0 && !isLoading && (
        <div className="border rounded-xl p-4 bg-amber-500/5 border-amber-500/20 flex items-start gap-3">
          <Lightbulb className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground mb-1">What makes a good dataset?</p>
            <ul className="space-y-1">
              <li>Rows represent individual observations (customers, transactions, sensor readings).</li>
              <li>Columns represent features (attributes) you want the model to learn from.</li>
              <li>One column should be the "target" -- the thing you want to predict.</li>
              <li>Fewer missing values = better model performance. The platform will flag quality issues automatically.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        className="border-2 border-dashed rounded-xl p-8 text-center text-sm text-muted-foreground hover:border-primary/40 transition-colors"
      >
        {uploadProgress !== null ? (
          <div className="space-y-2">
            <p>Uploading... {uploadProgress}%</p>
            <div className="w-full bg-muted rounded-full h-1.5">
              <div className="bg-primary h-1.5 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        ) : (
          <div>
            <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
            <p className="font-medium text-foreground mb-1">Drag and drop files here</p>
            <p className="text-xs">Supports CSV, Excel (.xlsx/.xls), Parquet, and JSON</p>
          </div>
        )}
      </div>

      {/* Dataset list */}
      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading...</div>
      ) : datasets.length === 0 ? (
        <div className="border rounded-xl p-8 text-center text-muted-foreground text-sm">
          No datasets yet. Upload your first dataset to get started.
        </div>
      ) : (
        <div className="border rounded-xl divide-y">
          {datasets.map((ds) => (
            <div key={ds.id}>
              <div
                className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 cursor-pointer"
                onClick={() => setExpandedId(expandedId === ds.id ? null : ds.id)}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {expandedId === ds.id ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  )}
                  <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{ds.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBytes(ds.size_bytes)} &middot; {formatDate(ds.created_at)}
                      {ds.schema_info && ` \u00b7 ${ds.schema_info.shape[0].toLocaleString()} rows`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 ml-4">
                  <StatusBadge status={ds.status} />
                  {ds.status === "READY" && (
                    <HoverHelp help="Open the full data profile: per-column distributions, null counts, correlations, and a sample preview." side="left">
                      <Link
                        to={`/datasets/${ds.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <BarChart3 className="h-4 w-4" />
                      </Link>
                    </HoverHelp>
                  )}
                  <HoverHelp help="Delete this dataset permanently. Models already trained from it keep working, but you can't start new runs on it." side="left">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm("Delete this dataset?")) deleteMutation.mutate(ds.id);
                      }}
                      className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </HoverHelp>
                </div>
              </div>

              {expandedId === ds.id && ds.quality_report && (
                <div className="px-4 pb-4 bg-muted/20">
                  <p className="text-xs font-medium text-muted-foreground mb-2 pt-3">Quality Report</p>
                  <QualityReport report={ds.quality_report} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
