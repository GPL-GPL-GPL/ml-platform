import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Sparkles, AlertTriangle, Check } from "lucide-react";
import { insightsApi } from "@/api/client";
import { useWizard } from "./WizardContext";
import ConceptCard from "@/components/ConceptCard";
import Badge from "@/components/Badge";

interface FeatureRanking {
  column: string;
  score: number;
  explanation: string;
  selected_by_default: boolean;
}

export default function StepFeatures() {
  const { state, patch } = useWizard();

  const { data, isLoading } = useQuery({
    queryKey: ["feature-recs", state.datasetId, state.targetColumn],
    queryFn: () => insightsApi.featureRecommendations(state.datasetId, state.targetColumn, 30),
    enabled: !!state.datasetId && !!state.targetColumn,
  });

  const rankings: FeatureRanking[] = useMemo(() => data?.features || [], [data]);

  // First time we see rankings, pre-select the smart defaults.
  useEffect(() => {
    if (rankings.length && state.featureColumns.length === 0) {
      patch({
        featureColumns: rankings.filter((r) => r.selected_by_default).map((r) => r.column),
      });
    }
  }, [rankings, state.featureColumns.length, patch]);

  const toggle = (col: string) => {
    patch({
      featureColumns: state.featureColumns.includes(col)
        ? state.featureColumns.filter((c) => c !== col)
        : [...state.featureColumns, col],
    });
  };

  const selectAllRecommended = () =>
    patch({ featureColumns: rankings.filter((r) => r.selected_by_default).map((r) => r.column) });

  const clearAll = () => patch({ featureColumns: [] });

  const scoreColor = (score: number) => {
    if (score > 0.5) return "text-emerald-600";
    if (score > 0.2) return "text-amber-600";
    return "text-muted-foreground";
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight">Pick your features</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Features are the inputs the model gets to look at. We've ranked them by how predictive they look.
        </p>
      </header>

      <ConceptCard conceptId="feature_columns" />

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Scoring features against your target...</div>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span className="font-medium">{state.featureColumns.length} features selected</span>
              <span className="text-muted-foreground text-xs">
                of {rankings.length} candidates
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectAllRecommended}
                className="text-primary hover:underline"
              >
                Use recommended
              </button>
              <span className="text-muted-foreground">·</span>
              <button type="button" onClick={clearAll} className="text-muted-foreground hover:text-foreground">
                Clear all
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {rankings.map((f, i) => {
              const checked = state.featureColumns.includes(f.column);
              const scoreLabel = f.score === 0 ? "·" : f.score.toFixed(2);
              return (
                <motion.label
                  key={f.column}
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i * 0.015, 0.3) }}
                  className={`flex items-center gap-3 border rounded-md px-3 py-2 cursor-pointer transition-colors ${
                    checked ? "border-primary/50 bg-primary/5" : "hover:bg-muted/30"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      checked
                        ? "bg-primary border-primary text-primary-foreground"
                        : "border-input bg-background"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(f.column)}
                    className="sr-only"
                  />
                  <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-mono truncate">{f.column}</span>
                    {f.selected_by_default && (
                      <Badge variant="success">Recommended</Badge>
                    )}
                    {f.explanation === "Unique per row (likely ID)" && (
                      <Badge variant="warning">
                        <AlertTriangle className="h-2.5 w-2.5" /> ID-like
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground hidden sm:block max-w-xs truncate">
                    {f.explanation}
                  </span>
                  <span className={`text-xs font-mono tabular-nums w-12 text-right ${scoreColor(f.score)}`}>
                    {scoreLabel}
                  </span>
                </motion.label>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
