import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Sparkles, Target, CheckCircle2 } from "lucide-react";
import { insightsApi } from "@/api/client";
import { useWizard } from "./WizardContext";
import { taskTypeInfo } from "@/lib/knowledge";
import ConceptCard from "@/components/ConceptCard";
import Badge from "@/components/Badge";

interface Suggestion {
  column: string;
  task_type: "classification" | "regression";
  n_classes: number | null;
  score: number;
  reason: string;
  null_pct: number;
}

export default function StepTaskTarget() {
  const { state, patch } = useWizard();

  const { data, isLoading } = useQuery({
    queryKey: ["recommendations", state.datasetId],
    queryFn: () => insightsApi.recommendations(state.datasetId),
    enabled: !!state.datasetId,
  });

  const suggestions: Suggestion[] = useMemo(() => data?.suggestions || [], [data]);
  const top = suggestions[0];

  // Auto-pick the highest-scoring suggestion the first time the user lands on this step.
  useEffect(() => {
    if (top && !state.targetColumn && !state.taskAutoDetected) {
      patch({
        targetColumn: top.column,
        taskType: top.task_type,
        taskAutoDetected: true,
      });
    }
  }, [top, state.targetColumn, state.taskAutoDetected, patch]);

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight">What are you trying to predict?</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Pick the column the model should learn to predict. We'll suggest a task type for you.
        </p>
      </header>

      <ConceptCard conceptId="target_column" />
      <ConceptCard conceptId="task_type" />

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Analyzing your columns...</div>
      ) : suggestions.length === 0 ? (
        <div className="border border-dashed rounded-lg p-6 text-sm text-muted-foreground">
          No good target candidates found. You may want to use clustering instead, or upload a different dataset.
        </div>
      ) : (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <p className="text-sm font-medium">Suggested target columns</p>
            <span className="text-xs text-muted-foreground">(ranked by how usable they look)</span>
          </div>
          <div className="space-y-2">
            {suggestions.map((s, i) => {
              const selected = state.targetColumn === s.column;
              return (
                <motion.button
                  key={s.column}
                  type="button"
                  onClick={() =>
                    patch({
                      targetColumn: s.column,
                      taskType: s.task_type,
                      taskAutoDetected: true,
                    })
                  }
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className={`w-full text-left border rounded-lg p-3 flex items-start gap-3 transition-all ${
                    selected ? "border-primary bg-primary/5" : "hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <div
                    className={`rounded-md p-2 mt-0.5 ${
                      selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {selected ? <CheckCircle2 className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium font-mono">{s.column}</p>
                      <Badge variant={s.task_type === "classification" ? "info" : "purple"}>
                        {s.task_type}
                        {s.n_classes ? ` · ${s.n_classes} classes` : ""}
                      </Badge>
                      {i === 0 && <Badge variant="success">Top pick</Badge>}
                      {s.null_pct > 5 && (
                        <Badge variant="warning">{s.null_pct.toFixed(0)}% nulls</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{s.reason}</p>
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums shrink-0">
                    score {s.score}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {state.targetColumn && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="border rounded-lg p-4 space-y-3"
        >
          <p className="text-sm font-medium">Confirm task type</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {(["classification", "regression", "clustering"] as const).map((t) => {
              const info = taskTypeInfo[t];
              const selected = state.taskType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => patch({ taskType: t })}
                  className={`text-left rounded-lg border p-3 transition-all ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <p className="text-sm font-medium">{info.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{info.tagline}</p>
                </button>
              );
            })}
          </div>
          <div className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-3">
            {taskTypeInfo[state.taskType].description}
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Examples: </span>
            {taskTypeInfo[state.taskType].examples.join(" · ")}
          </div>
        </motion.div>
      )}
    </div>
  );
}
