import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Cpu, Gauge, Eye, Zap, Award } from "lucide-react";
import { insightsApi } from "@/api/client";
import { useWizard } from "./WizardContext";
import LearnMore from "@/components/LearnMore";
import GlossaryTerm from "@/components/GlossaryTerm";
import Badge from "@/components/Badge";

interface ModelCard {
  name: string;
  label: string;
  complexity: "beginner" | "intermediate" | "advanced";
  speed: "fast" | "medium" | "slow";
  interpretability: "high" | "medium" | "low";
  description: string;
  defaults: Record<string, unknown>;
  recommended: boolean;
  why_recommended: string | null;
}

export default function StepModel() {
  const { state, patch } = useWizard();

  const featureCount = state.featureColumns.length || state.datasetCols;

  const { data, isLoading } = useQuery({
    queryKey: ["model-recs", state.taskType, state.datasetRows, featureCount],
    queryFn: () =>
      insightsApi.modelRecommendations(state.taskType, state.datasetRows, featureCount),
    enabled: !!state.taskType,
  });

  const models: ModelCard[] = data?.models || [];

  // Auto-pick the recommended model the first time we see options.
  useEffect(() => {
    if (!state.modelName && models.length) {
      const rec = models.find((m) => m.recommended) || models[0];
      patch({ modelName: rec.name, hyperparams: rec.defaults });
    }
  }, [models, state.modelName, patch]);

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-display font-bold tracking-tight">Choose a model</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Different models trade off speed, <GlossaryTerm term="accuracy">accuracy</GlossaryTerm>,
          and interpretability. Start with the recommendation.
        </p>
      </header>

      <LearnMore conceptId="model_selection" />
      <LearnMore conceptId="overfitting" variant="compact" />

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading model options...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {models.map((m, i) => {
            const selected = state.modelName === m.name;
            return (
              <motion.button
                key={m.name}
                type="button"
                onClick={() => patch({ modelName: m.name, hyperparams: m.defaults })}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                whileHover={{ y: -2 }}
                className={`text-left border rounded-xl p-4 transition-all relative ${
                  selected
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                {m.recommended && (
                  <div className="absolute -top-2 left-3">
                    <Badge variant="success">
                      <Award className="h-2.5 w-2.5" /> Recommended
                    </Badge>
                  </div>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <Cpu className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm font-semibold">{m.label}</p>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mb-3 min-h-[3rem]">
                  {m.description}
                </p>
                <div className="space-y-1">
                  <Stat icon={<Gauge className="h-3 w-3" />} label="Complexity" value={m.complexity} />
                  <Stat icon={<Zap className="h-3 w-3" />} label="Speed" value={m.speed} />
                  <Stat icon={<Eye className="h-3 w-3" />} label="Interpretable" value={m.interpretability} />
                </div>
                {m.why_recommended && (
                  <p className="text-xs text-emerald-600 mt-3 border-t pt-2">
                    {m.why_recommended}
                  </p>
                )}
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      <span className="capitalize text-foreground">{value}</span>
    </div>
  );
}
