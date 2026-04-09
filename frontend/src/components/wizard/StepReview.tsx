import { motion } from "framer-motion";
import { Database, Target, Layers, GitBranch, Cpu, Sliders, Rocket } from "lucide-react";
import { useWizard } from "./WizardContext";
import Badge from "@/components/Badge";

export default function StepReview() {
  const { state, patch } = useWizard();

  const sections = [
    {
      icon: <Database className="h-4 w-4 text-primary" />,
      title: "Dataset",
      rows: [
        ["Name", state.datasetName],
        ["Rows", state.datasetRows.toLocaleString()],
        ["Columns", state.datasetCols.toString()],
      ] as [string, string][],
    },
    {
      icon: <Target className="h-4 w-4 text-primary" />,
      title: "Task",
      rows: [
        ["Type", state.taskType],
        ["Target", state.targetColumn || "—"],
      ] as [string, string][],
    },
    {
      icon: <Layers className="h-4 w-4 text-primary" />,
      title: "Features",
      rows: [
        ["Selected", `${state.featureColumns.length} columns`],
        ["Sample", state.featureColumns.slice(0, 5).join(", ") + (state.featureColumns.length > 5 ? "..." : "")],
      ] as [string, string][],
    },
    {
      icon: <GitBranch className="h-4 w-4 text-primary" />,
      title: "Data split",
      rows: [
        ["Train", `${Math.round((1 - state.testSize - state.valSize) * 100)}%`],
        ["Validation", `${Math.round(state.valSize * 100)}%`],
        ["Test", `${Math.round(state.testSize * 100)}%`],
        ["Imputation", state.imputeStrategy],
      ] as [string, string][],
    },
    {
      icon: <Cpu className="h-4 w-4 text-primary" />,
      title: "Model",
      rows: [
        ["Algorithm", state.modelName],
        ["Preset", state.presetName],
      ] as [string, string][],
    },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-display font-bold tracking-tight">Review and launch</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Double-check the configuration. You can go back to any step to make changes.
        </p>
      </header>

      <div>
        <label className="text-sm font-medium block mb-1.5">Job name</label>
        <input
          type="text"
          value={state.jobName}
          onChange={(e) => patch({ jobName: e.target.value })}
          placeholder={`${state.modelName || "Model"} on ${state.datasetName || "dataset"}`}
          className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
        />
        <p className="text-xs text-muted-foreground mt-1">
          A friendly name so you can find this run later.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sections.map((section, i) => (
          <motion.div
            key={section.title}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className="border rounded-lg p-4"
          >
            <div className="flex items-center gap-2 mb-3">
              {section.icon}
              <p className="text-sm font-semibold">{section.title}</p>
            </div>
            <dl className="space-y-1.5">
              {section.rows.map(([k, v]) => (
                <div key={k} className="flex justify-between text-xs">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-mono text-right max-w-[60%] truncate">{v}</dd>
                </div>
              ))}
            </dl>
          </motion.div>
        ))}
      </div>

      <div className="border rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <Sliders className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Hyperparameters</p>
          <Badge variant="muted">{state.presetName}</Badge>
        </div>
        <pre className="text-xs font-mono text-muted-foreground bg-muted/40 rounded-md p-3 overflow-x-auto">
{JSON.stringify(state.hyperparams, null, 2)}
        </pre>
      </div>

      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 flex items-start gap-3">
        <Rocket className="h-5 w-5 text-primary mt-0.5" />
        <div>
          <p className="text-sm font-medium">Ready to train</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            The training pipeline will preprocess your data, train the model, and evaluate it on the test set.
            Click <span className="font-medium text-foreground">Launch training</span> below when you're ready.
          </p>
        </div>
      </div>
    </div>
  );
}
