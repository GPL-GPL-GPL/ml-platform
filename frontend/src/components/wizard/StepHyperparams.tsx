import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useEffect } from "react";
import { Sliders, Clock, Zap, Crown } from "lucide-react";
import { insightsApi } from "@/api/client";
import { useWizard } from "./WizardContext";
import LearnMore from "@/components/LearnMore";
import GlossaryTerm from "@/components/GlossaryTerm";

const PRESET_INFO: Record<
  "quick" | "balanced" | "best",
  { icon: React.ReactNode; label: string; description: string }
> = {
  quick: {
    icon: <Zap className="h-4 w-4 text-amber-500" />,
    label: "Quick",
    description: "Fastest. Use to get a baseline in seconds before tuning.",
  },
  balanced: {
    icon: <Clock className="h-4 w-4 text-sky-500" />,
    label: "Balanced",
    description: "A sensible default that works well most of the time.",
  },
  best: {
    icon: <Crown className="h-4 w-4 text-emerald-500" />,
    label: "Best quality",
    description: "Most thorough. Slower, but tends to produce stronger models.",
  },
};

export default function StepHyperparams() {
  const { state, patch } = useWizard();

  const { data: presets } = useQuery({
    queryKey: ["presets", state.modelName],
    queryFn: () => insightsApi.modelPresets(state.modelName),
    enabled: !!state.modelName,
  });

  const { data: estimate } = useQuery({
    queryKey: [
      "training-estimate",
      state.modelName,
      state.datasetRows,
      state.featureColumns.length || state.datasetCols,
    ],
    queryFn: () =>
      insightsApi.trainingEstimate(
        state.modelName,
        state.datasetRows,
        state.featureColumns.length || state.datasetCols,
      ),
    enabled: !!state.modelName && state.datasetRows > 0,
  });

  // When the user picks a preset, copy its hyperparams into state.
  useEffect(() => {
    if (presets && state.presetName !== "custom" && presets[state.presetName]) {
      patch({ hyperparams: presets[state.presetName] });
    }
  }, [presets, state.presetName]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateParam = (key: string, raw: string) => {
    const old = state.hyperparams[key];
    let parsed: unknown = raw;
    if (typeof old === "number") parsed = raw === "" ? null : parseFloat(raw);
    else if (typeof old === "boolean") parsed = raw === "true";
    patch({
      hyperparams: { ...state.hyperparams, [key]: parsed },
      presetName: "custom",
    });
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-display font-bold tracking-tight">Tune the model</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Pick a preset to get started. You can fine-tune individual{" "}
          <GlossaryTerm term="hyperparameters">hyperparameters</GlossaryTerm> below if you'd like.
        </p>
      </header>

      <LearnMore conceptId="hyperparameters" />

      {/* Presets */}
      {presets && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(["quick", "balanced", "best"] as const).map((key) => {
            const info = PRESET_INFO[key];
            const selected = state.presetName === key;
            return (
              <motion.button
                key={key}
                type="button"
                onClick={() => patch({ presetName: key })}
                whileHover={{ y: -2 }}
                className={`text-left border rounded-xl p-4 transition-all ${
                  selected
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  {info.icon}
                  <p className="text-sm font-semibold">{info.label}</p>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{info.description}</p>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Estimate */}
      {estimate && (
        <div className="border rounded-lg p-3 flex items-center gap-3 bg-muted/30">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">
            Estimated training time: <span className="text-foreground font-medium">{estimate.estimated_label}</span>{" "}
            (rough — actual depends on hardware)
          </p>
        </div>
      )}

      {/* Per-param tuning */}
      <div className="border rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-muted-foreground" />
          <p className="text-sm font-medium">Hyperparameters</p>
          {state.presetName === "custom" && (
            <span className="text-[10px] uppercase tracking-wide text-amber-600">custom</span>
          )}
        </div>
        <div className="space-y-2.5">
          {Object.entries(state.hyperparams).map(([key, val]) => (
            <div key={key} className="flex items-center gap-3">
              <label className="text-xs font-mono text-muted-foreground w-44 shrink-0 flex items-center gap-1">
                <GlossaryTerm term={key}>{key}</GlossaryTerm>
              </label>
              <input
                type={typeof val === "number" ? "number" : "text"}
                value={val === null ? "" : String(val)}
                onChange={(e) => updateParam(key, e.target.value)}
                className="flex-1 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
