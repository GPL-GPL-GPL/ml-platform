import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { modelsApi } from "@/api/client";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import StatusBadge from "@/components/StatusBadge";
import HoverHelp from "@/components/HoverHelp";
import MetricGauge from "@/components/MetricGauge";
import GlossaryTerm from "@/components/GlossaryTerm";
import { formatDate } from "@/lib/utils";
import { GitCompare, TrendingUp, Lightbulb } from "lucide-react";

interface Model {
  id: string;
  name: string;
  mlflow_run_id: string;
  stage: string;
  version: number;
  metrics: Record<string, number>;
  params: Record<string, unknown>;
  created_at: string;
  job_id: string;
}

const STAGE_ORDER = ["PRODUCTION", "STAGING", "NONE", "ARCHIVED"];

const STAGE_HELP: Record<string, string> = {
  NONE: "Default stage. The model exists but hasn't been reviewed or promoted yet.",
  STAGING: "Under evaluation. Use this stage when you're testing a model before rolling it out.",
  PRODUCTION: "Live / approved. This model has been validated and is considered ready for real-world use.",
  ARCHIVED: "Retired. Kept for reference but no longer actively used.",
};

export default function ModelRegistry() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isRole } = useAuth();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [stageFilter, setStageFilter] = useState("ALL");

  const { data: models = [], isLoading } = useQuery<Model[]>({
    queryKey: ["models"],
    queryFn: modelsApi.list,
    refetchInterval: 10000,
  });

  const promoteMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => modelsApi.promote(id, stage),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["models"] }),
  });

  const filtered = models
    .filter((m) => stageFilter === "ALL" || m.stage === stageFilter)
    .sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleCompare = () => {
    const selected = models.filter((m) => selectedIds.includes(m.id));
    const runIds = selected.map((m) => m.mlflow_run_id).join(",");
    navigate(`/models/compare?runs=${runIds}`);
  };

  const primaryMetric = (metrics: Record<string, number>): string => {
    const priority = ["accuracy", "f1_macro", "roc_auc", "r2", "mae", "rmse", "silhouette_score"];
    for (const k of priority) {
      if (k in metrics) return `${k}: ${metrics[k].toFixed(4)}`;
    }
    const first = Object.entries(metrics)[0];
    return first ? `${first[0]}: ${first[1].toFixed(4)}` : "-";
  };

  return (
    <div className="p-6 space-y-6 font-body">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Model Registry</h1>
          <p className="text-sm text-muted-foreground">Manage and promote trained models</p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.length >= 2 && (
            <HoverHelp help="Compare the selected models side-by-side. See which metrics improved and which hyperparameters changed.">
              <button
                onClick={handleCompare}
                className="flex items-center gap-2 border px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-muted/50 transition-colors"
              >
                <GitCompare className="h-4 w-4" />
                Compare ({selectedIds.length})
              </button>
            </HoverHelp>
          )}
        </div>
      </div>

      {/* Educational context */}
      {models.length > 0 && models.length <= 3 && (
        <div className="flex items-start gap-3 border rounded-xl p-4 bg-amber-500/5 border-amber-500/20">
          <Lightbulb className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground leading-relaxed">
            <p className="font-medium text-foreground mb-1">How model stages work</p>
            <p>
              Models start at <strong>None</strong> (just trained). Promote to <strong>Staging</strong> when
              you want to test further. Move to <strong>Production</strong> when validated and ready for use.
              <strong> Archive</strong> retired models. Select 2+ models and click Compare to see
              which performs better before promoting.
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2">
        {["ALL", "PRODUCTION", "STAGING", "NONE", "ARCHIVED"].map((s) => (
          <HoverHelp key={s} help={s === "ALL" ? "Show models in all stages." : STAGE_HELP[s]}>
            <button
              onClick={() => setStageFilter(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                stageFilter === s ? "bg-primary/10 text-primary" : "border hover:bg-muted/50 text-muted-foreground"
              }`}
            >
              {s}
            </button>
          </HoverHelp>
        ))}
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading models...</div>
      ) : filtered.length === 0 ? (
        <div className="border rounded-xl p-8 text-center text-muted-foreground text-sm">
          No models yet. Complete a training job to register a model.
        </div>
      ) : (
        <div className="border rounded-xl divide-y">
          {filtered.map((model) => (
            <div key={model.id} className="px-4 py-3 hover:bg-muted/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(model.id)}
                    onChange={() => toggleSelect(model.id)}
                    className="flex-shrink-0"
                  />
                  <TrendingUp className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{model.name} v{model.version}</p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {primaryMetric(model.metrics)} &middot; {formatDate(model.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 ml-4 flex-shrink-0">
                  <StatusBadge status={model.stage} />

                  {isRole("ADMIN") && (
                    <HoverHelp help="Change this model's lifecycle stage. Production models are visible to downstream consumers." side="left">
                      <select
                        value={model.stage}
                        onChange={(e) => promoteMutation.mutate({ id: model.id, stage: e.target.value })}
                        className="text-xs border rounded-lg px-2 py-1 bg-background"
                      >
                        <option value="NONE">None</option>
                        <option value="STAGING">Staging</option>
                        <option value="PRODUCTION">Production</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                    </HoverHelp>
                  )}

                  <button
                    onClick={() => navigate(`/jobs/${model.job_id}`)}
                    className="text-xs text-muted-foreground hover:text-foreground underline"
                  >
                    View Job
                  </button>
                </div>
              </div>

              {/* Metric chips with color coding */}
              {Object.entries(model.metrics).length > 0 && (
                <div className="flex gap-2 mt-2 ml-11 flex-wrap">
                  {Object.entries(model.metrics).map(([k, v]) => (
                    <MetricGauge key={k} metricKey={k} value={v} compact />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
