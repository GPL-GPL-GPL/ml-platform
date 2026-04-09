import { useQuery } from "@tanstack/react-query";
import { jobsApi, datasetsApi, modelsApi } from "@/api/client";
import { useNavigate } from "react-router-dom";
import StatusBadge from "@/components/StatusBadge";
import HoverHelp from "@/components/HoverHelp";
import GlossaryTerm from "@/components/GlossaryTerm";
import { formatDate, formatDuration } from "@/lib/utils";
import { Database, Play, BarChart3, Clock, Sparkles, Lightbulb, ArrowRight } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  sub?: string;
  help?: string;
}

function StatCard({ label, value, icon: Icon, sub, help }: StatCardProps) {
  const card = (
    <div className="bg-card border rounded-xl p-5 transition-colors hover:border-primary/20 hover:shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[13px] text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground/60" />
      </div>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1.5">{sub}</p>}
    </div>
  );
  return help ? <HoverHelp help={help}>{card}</HoverHelp> : card;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: jobs = [] } = useQuery({ queryKey: ["jobs"], queryFn: jobsApi.list, refetchInterval: 5000 });
  const { data: datasets = [] } = useQuery({ queryKey: ["datasets"], queryFn: datasetsApi.list });
  const { data: models = [] } = useQuery({ queryKey: ["models"], queryFn: modelsApi.list });

  const activeJobs = jobs.filter((j: { status: string }) =>
    ["QUEUED", "RUNNING", "PREPROCESSING"].includes(j.status)
  );
  const prodModels = models.filter((m: { stage: string }) => m.stage === "PRODUCTION");
  const isFirstTime = jobs.length === 0 && datasets.length === 0;

  return (
    <div className="p-6 space-y-6 font-body">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">ML Training Platform overview</p>
        </div>
        <HoverHelp help="Open the guided 7-step training wizard. Pick a dataset, choose what to predict, select features, and launch a training run.">
          <button
            onClick={() => navigate("/wizard")}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Sparkles className="h-4 w-4" />
            Train a Model
          </button>
        </HoverHelp>
      </div>

      {/* First-time educational welcome */}
      {isFirstTime && (
        <div className="border rounded-xl p-6 bg-gradient-to-br from-primary/5 via-transparent to-amber-500/5 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="rounded-lg bg-primary/10 p-2.5 shrink-0">
              <Lightbulb className="h-5 w-5 text-primary" />
            </div>
            <div className="space-y-3">
              <div>
                <h2 className="text-lg font-display font-bold tracking-tight">Welcome to your ML workshop</h2>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-2xl">
                  This platform guides you through training machine learning models from start to finish.
                  No PhD required -- every step explains what's happening and why. Here's the workflow:
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <StepPreview number={1} title="Upload data" description="CSV, Excel, Parquet, or JSON. The platform auto-profiles every column." />
                <StepPreview number={2} title="Configure" description="Pick what to predict, which columns to use, and how to split your data." />
                <StepPreview number={3} title="Train" description="Choose a model, set hyperparameters, and launch. Watch progress live." />
                <StepPreview number={4} title="Evaluate" description="Review metrics, feature importance, and confusion matrices with plain-language explanations." />
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => navigate("/datasets")}
                  className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
                >
                  Upload your first dataset
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => navigate("/wizard")}
                  className="flex items-center gap-2 border px-4 py-2 rounded-lg text-sm font-medium hover:bg-muted/50 transition-colors"
                >
                  Skip to wizard (if data is uploaded)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Jobs"
          value={activeJobs.length}
          icon={Play}
          sub={`${jobs.length} total`}
          help="Training runs currently in progress. Jobs move through preprocessing, training, evaluation, and saving phases."
        />
        <StatCard
          label="Datasets"
          value={datasets.filter((d: { status: string }) => d.status === "READY").length}
          icon={Database}
          sub={`${datasets.length} uploaded`}
          help="Datasets that have been uploaded and profiled. Only 'Ready' datasets can be used for training."
        />
        <StatCard
          label="Models in Production"
          value={prodModels.length}
          icon={BarChart3}
          sub={`${models.length} total`}
          help="Models promoted to 'Production' stage. These are the models your team has deemed ready for real-world use."
        />
        <StatCard
          label="Completed Today"
          value={
            jobs.filter((j: { status: string; completed_at?: string }) => {
              if (j.status !== "COMPLETED" || !j.completed_at) return false;
              return new Date(j.completed_at).toDateString() === new Date().toDateString();
            }).length
          }
          icon={Clock}
          sub="training runs"
          help="Number of training jobs that finished successfully today."
        />
      </div>

      {/* Recent jobs */}
      <div>
        <h2 className="text-base font-semibold mb-3 font-body">Recent Jobs</h2>
        {jobs.length === 0 ? (
          <div className="border rounded-xl p-8 text-center text-muted-foreground text-sm">
            <p>No jobs yet. Start your first training run.</p>
            <p className="text-xs mt-2">
              Each job trains a <GlossaryTerm term="random_forest">model</GlossaryTerm> on your data
              and produces metrics you can use to evaluate performance.
            </p>
          </div>
        ) : (
          <div className="border rounded-xl divide-y">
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
                className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 cursor-pointer transition-colors"
                onClick={() => navigate(`/jobs/${job.id}`)}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{job.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {job.model_type} &middot; {job.task_type} &middot; {formatDate(job.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-4 ml-4">
                  {job.started_at && (
                    <span className="text-xs text-muted-foreground hidden sm:block font-mono tabular-nums">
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

function StepPreview({ number, title, description }: { number: number; title: string; description: string }) {
  return (
    <div className="border rounded-xl p-3.5 bg-card">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="h-5 w-5 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-semibold">
          {number}
        </span>
        <p className="font-medium text-foreground text-[13px]">{title}</p>
      </div>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}
