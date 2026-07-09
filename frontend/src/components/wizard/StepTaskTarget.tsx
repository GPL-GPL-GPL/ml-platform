import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Sparkles, Target, CheckCircle2, AlertTriangle } from "lucide-react";
import { insightsApi } from "@/api/client";
import { useWizard } from "./WizardContext";
import { taskTypeInfo } from "@/lib/knowledge";
import LearnMore from "@/components/LearnMore";
import GlossaryTerm from "@/components/GlossaryTerm";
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

  useEffect(() => {
    if (top && !state.targetColumn && !state.taskAutoDetected) {
      patch({
        targetColumn: top.column,
        taskType: top.task_type,
        taskAutoDetected: true,
        targetUniqueCount: top.n_classes ?? 0,
      });
    }
  }, [top, state.targetColumn, state.taskAutoDetected, patch]);

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">What are you trying to predict?</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Pick the column the model should learn to predict. We'll suggest a{" "}
          <GlossaryTerm term="task_type">task type</GlossaryTerm> for you.
        </p>
      </header>

      <LearnMore conceptId="target_column" />

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Analyzing your columns...</div>
      ) : suggestions.length === 0 ? (
        <div className="border border-dashed rounded-lg p-6 text-sm text-muted-foreground space-y-2">
          <p className="font-medium text-foreground">No good target candidates found</p>
          <p>This usually means the dataset doesn't have a clear column to predict.
          You may want to use <GlossaryTerm term="kmeans">clustering</GlossaryTerm> instead
          (which finds groups without a target), or upload a different dataset.</p>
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
                      targetUniqueCount: s.n_classes ?? 0,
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
                  <div className="text-xs text-muted-foreground tabular-nums shrink-0 font-mono">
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
          <div className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-3 space-y-1.5">
            <p>{taskTypeInfo[state.taskType].description}</p>
            <p>
              <span className="font-medium text-foreground">Best metric:</span>{" "}
              {taskTypeInfo[state.taskType].bestMetric}
            </p>
            <p>
              <span className="font-medium text-foreground">What to watch:</span>{" "}
              {taskTypeInfo[state.taskType].whatToWatch}
            </p>
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Examples: </span>
            {taskTypeInfo[state.taskType].examples.join(" · ")}
          </div>
        </motion.div>
      )}

      {/* Data leakage warning */}
      {state.targetColumn && (
        <div className="flex items-start gap-2 rounded-md bg-amber-500/5 border border-amber-500/15 p-3 text-xs">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-muted-foreground leading-relaxed">
            <span className="font-medium text-foreground">Watch out for{" "}
            <GlossaryTerm term="data_leakage">data leakage</GlossaryTerm>:</span>{" "}
            Make sure none of your feature columns contain information that would only be available
            <em> after</em> the target event. For example, using "cancellation_date" to predict churn
            is cheating -- the model won't have that information at prediction time.
          </p>
        </div>
      )}
    </div>
  );
}
