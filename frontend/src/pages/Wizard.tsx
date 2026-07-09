import { useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Check, Rocket } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { jobsApi } from "@/api/client";
import {
  WizardProvider,
  useWizard,
  WizardState,
} from "@/components/wizard/WizardContext";
import StepDataset from "@/components/wizard/StepDataset";
import StepTaskTarget from "@/components/wizard/StepTaskTarget";
import StepFeatures from "@/components/wizard/StepFeatures";
import StepSplit from "@/components/wizard/StepSplit";
import StepModel from "@/components/wizard/StepModel";
import StepHyperparams from "@/components/wizard/StepHyperparams";
import StepReview from "@/components/wizard/StepReview";
import HoverHelp from "@/components/HoverHelp";
import { cn } from "@/lib/utils";

interface StepDef {
  id: string;
  title: string;
  shortTitle: string;
  Component: React.ComponentType;
  canAdvance: (s: WizardState) => boolean;
}

const STEPS: StepDef[] = [
  {
    id: "dataset",
    title: "Dataset",
    shortTitle: "Data",
    Component: StepDataset,
    canAdvance: (s) => !!s.datasetId,
  },
  {
    id: "task",
    title: "Target & task",
    shortTitle: "Target",
    Component: StepTaskTarget,
    canAdvance: (s) => s.taskType === "clustering" || !!s.targetColumn,
  },
  {
    id: "features",
    title: "Features",
    shortTitle: "Features",
    Component: StepFeatures,
    canAdvance: (s) => s.featureColumns.length > 0,
  },
  {
    id: "split",
    title: "Data split",
    shortTitle: "Split",
    Component: StepSplit,
    canAdvance: (s) => s.testSize > 0 && s.valSize > 0 && s.testSize + s.valSize < 0.9,
  },
  {
    id: "model",
    title: "Model",
    shortTitle: "Model",
    Component: StepModel,
    canAdvance: (s) => !!s.modelName,
  },
  {
    id: "tune",
    title: "Tuning",
    shortTitle: "Tune",
    Component: StepHyperparams,
    canAdvance: () => true,
  },
  {
    id: "review",
    title: "Review",
    shortTitle: "Review",
    Component: StepReview,
    canAdvance: () => true,
  },
];

function Stepper() {
  const { step, setStep, state } = useWizard();
  return (
    <div className="flex items-center justify-between gap-1 mb-5 overflow-x-auto pb-1">
      {STEPS.map((s, i) => {
        const isCurrent = i === step;
        const isComplete = i < step;
        const reachable = i <= step || STEPS.slice(0, i).every((p) => p.canAdvance(state));
        return (
          <div key={s.id} className="flex items-center flex-1 min-w-fit">
            <button
              type="button"
              disabled={!reachable}
              onClick={() => reachable && setStep(i)}
              className={cn(
                "flex items-center gap-2 group transition-opacity",
                !reachable && "opacity-40 cursor-not-allowed",
              )}
            >
              <div
                className={cn(
                  "h-7 w-7 rounded-full flex items-center justify-center text-xs font-medium transition-all",
                  isCurrent && "bg-primary text-primary-foreground ring-2 ring-primary/25 ring-offset-2 ring-offset-background",
                  isComplete && "bg-primary/15 text-primary",
                  !isCurrent && !isComplete && "bg-muted text-muted-foreground",
                )}
              >
                {isComplete ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </div>
              <span
                className={cn(
                  "text-xs whitespace-nowrap hidden md:inline",
                  isCurrent ? "font-medium" : "text-muted-foreground",
                )}
              >
                {s.shortTitle}
              </span>
            </button>
            {i < STEPS.length - 1 && (
              <div
                className={cn(
                  "h-px flex-1 mx-2 transition-colors",
                  i < step ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function WizardInner() {
  const { state, step, setStep } = useWizard();
  const navigate = useNavigate();

  const launchMutation = useMutation({
    mutationFn: jobsApi.create,
    onSuccess: (job) => navigate(`/jobs/${job.id}`),
  });

  const current = STEPS[step];
  const StepComponent = current.Component;
  const isLast = step === STEPS.length - 1;
  const canAdvance = current.canAdvance(state);

  const handleLaunch = () => {
    launchMutation.mutate({
      name: state.jobName || `${state.modelName} on ${state.datasetName}`,
      dataset_id: state.datasetId,
      model_type: state.modelName,
      task_type: state.taskType,
      target_column: state.targetColumn || undefined,
      feature_columns: state.featureColumns.length > 0 ? state.featureColumns : undefined,
      hyperparameters: state.hyperparams,
      preprocessing_config: {
        impute_strategy: state.imputeStrategy,
        test_size: state.testSize,
        val_size: state.valSize,
        time_split_column: state.timeSplitColumn ?? null,
        class_weight_strategy: state.classWeightStrategy,
        smote: state.smote,
        calibrate: state.calibrate,
        threshold_tuning: state.thresholdTuning,
      },
      priority: 5,
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 max-w-4xl w-full mx-auto px-5 py-5">
        <div className="mb-2 text-xs text-muted-foreground">
          Step {step + 1} of {STEPS.length}
        </div>
        <h1 className="text-xl font-semibold tracking-tight mb-1">Train a new model</h1>
        <p className="text-sm text-muted-foreground mb-6">
          We'll walk you through it. Hover any <span className="glossary-term cursor-default">dotted-underlined term</span> for a quick definition.
        </p>

        <Stepper />

        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <StepComponent />
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between mt-6 pt-4 border-t">
          <HoverHelp help="Go back to the previous step. Your choices on this step are remembered.">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 border h-8 px-3 rounded-md text-xs font-medium hover:bg-muted/50 transition-colors disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          </HoverHelp>

          {launchMutation.error && (
            <p className="text-xs text-destructive max-w-md text-center">
              {(launchMutation.error as { response?: { data?: { detail?: string } } })?.response?.data
                ?.detail || "Failed to launch job"}
            </p>
          )}

          {isLast ? (
            <HoverHelp help="Send the configured job to the training queue. The model starts training immediately and you'll watch its progress live on the next screen.">
              <button
                type="button"
                onClick={handleLaunch}
                disabled={launchMutation.isPending || !canAdvance}
                className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground h-8 px-3.5 rounded-md text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                <Rocket className="h-4 w-4" />
                {launchMutation.isPending ? "Launching..." : "Launch training"}
              </button>
            </HoverHelp>
          ) : (
            <HoverHelp help="Move to the next step. Disabled until you've made the required selection on this step.">
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                disabled={!canAdvance}
                className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground h-8 px-3.5 rounded-md text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-40"
              >
                Continue
                <ChevronRight className="h-4 w-4" />
              </button>
            </HoverHelp>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Wizard() {
  return (
    <WizardProvider>
      <WizardInner />
    </WizardProvider>
  );
}
