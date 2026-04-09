import { useQuery } from "@tanstack/react-query";
import { jobsApi, datasetsApi, modelsApi } from "@/api/client";
import { useNavigate } from "react-router-dom";
import StatusBadge from "@/components/StatusBadge";
import HoverHelp from "@/components/HoverHelp";
import GlossaryTerm from "@/components/GlossaryTerm";
import { formatDate, formatDuration } from "@/lib/utils";
import { Sparkles, Lightbulb, ArrowRight } from "lucide-react";

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: jobs = [] } = useQuery({ queryKey: ["jobs"], queryFn: jobsApi.list, refetchInterval: 5000 });
  const { data: datasets = [] } = useQuery({ queryKey: ["datasets"], queryFn: datasetsApi.list });
  const { data: models = [] } = useQuery({ queryKey: ["models"], queryFn: modelsApi.list });

  const activeJobs = jobs.filter((j: { status: string }) =>
    ["QUEUED", "RUNNING", "PREPROCESSING"].includes(j.status)
  );
  const readyDatasets = datasets.filter((d: { status: string }) => d.status === "READY");
  const prodModels = models.filter((m: { stage: string }) => m.stage === "PRODUCTION");
  const completedToday = jobs.filter((j: { status: string; completed_at?: string }) => {
    if (j.status !== "COMPLETED" || !j.completed_at) return false;
    return new Date(j.completed_at).toDateString() === new Date().toDateString();
  }).length;
  const isFirstTime = jobs.length === 0 && datasets.length === 0;

  return (
    <div className="p-5 space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold tracking-tight">Dashboard</h1>
        <HoverHelp help="Open the guided 7-step training wizard. Pick a dataset, choose what to predict, select features, and launch a training run.">
          <button
            onClick={() => navigate("/wizard")}
            className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground h-8 px-3 rounded-md text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Train a Model
          </button>
        </HoverHelp>
      </div>

      {/* Inline stat bar */}
      <div className="flex items-stretch gap-0 border rounded-lg bg-card overflow-hidden">
        <StatChip label="Active" value={activeJobs.length} sub={`${jobs.length} total`} />
        <StatChip label="Datasets" value={readyDatasets.length} sub={`${datasets.length} uploaded`} border />
        <StatChip label="Production" value={prodModels.length} sub={`${models.length} models`} border />
        <StatChip label="Today" value={completedToday} sub="completed" border />
      </div>

      {/* First-time welcome */}
      {isFirstTime && (
        <div className="border rounded-lg p-4 bg-gradient-to-br from-primary/5 via-transparent to-amber-500/5">
          <div className="flex items-start gap-3">
            <div className="rounded-md bg-primary/10 p-2 shrink-0">
              <Lightbulb className="h-4 w-4 text-primary" />
            </div>
            <div className="space-y-2.5 min-w-0">
              <div>
                <h2 className="text-sm font-semibold">Welcome to your ML workshop</h2>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  Train machine learning models from start to finish. Every step explains what's happening.
                </p>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <StepChip n={1} label="Upload" />
                <StepChip n={2} label="Configure" />
                <StepChip n={3} label="Train" />
                <StepChip n={4} label="Evaluate" />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => navigate("/datasets")}
                  className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground h-7 px-3 rounded-md text-xs font-medium hover:bg-primary/90 transition-colors"
                >
                  Upload data
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  onClick={() => navigate("/wizard")}
                  className="inline-flex items-center gap-1.5 border h-7 px-3 rounded-md text-xs font-medium hover:bg-muted/50 transition-colors text-muted-foreground"
                >
                  Skip to wizard
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recent jobs */}
      <div>
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">Recent Jobs</h2>
        {jobs.length === 0 ? (
          <div className="border rounded-lg p-6 text-center text-muted-foreground text-xs">
            <p>No jobs yet. Start your first training run.</p>
            <p className="mt-1.5">
              Each job trains a <GlossaryTerm term="random_forest">model</GlossaryTerm> on your data
              and produces metrics you can use to evaluate performance.
            </p>
          </div>
        ) : (
          <div className="border rounded-lg divide-y">
            {jobs.slice(0, 10).map((job: {
              id: string;
              name: string;
              model_type: string;
              task_type: string;
              status: string;
              created_at: string;
              started_at?: string;
              completed_at?: string;
            }) => (
              <div
                key={job.id}
                className="flex items-center justify-between px-3 py-2 hover:bg-muted/30 cursor-pointer transition-colors"
                onClick={() => navigate(`/jobs/${job.id}`)}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium truncate">{job.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {job.model_type} &middot; {job.task_type} &middot; {formatDate(job.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3 ml-3">
                  {job.started_at && (
                    <span className="text-[11px] text-muted-foreground hidden sm:block font-mono tabular-nums">
                      {formatDuration(job.started_at, job.completed_at)}
                    </span>
                  )}
                  <StatusBadge status={job.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatChip({ label, value, sub, border }: { label: string; value: number; sub: string; border?: boolean }) {
  return (
    <div className={`flex-1 px-4 py-2.5 text-center ${border ? "border-l" : ""}`}>
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/60 mb-0.5">{label}</p>
      <p className="text-lg font-semibold tabular-nums leading-none">{value}</p>
      <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>
    </div>
  );
}

function StepChip({ n, label }: { n: number; label: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className="h-4 w-4 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[9px] font-semibold shrink-0">
        {n}
      </span>
      {label}
    </div>
  );
}
