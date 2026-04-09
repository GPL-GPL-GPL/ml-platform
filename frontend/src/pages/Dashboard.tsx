import { useQuery } from "@tanstack/react-query";
import { jobsApi, datasetsApi, modelsApi } from "@/api/client";
import { useNavigate } from "react-router-dom";
import StatusBadge from "@/components/StatusBadge";
import HoverHelp from "@/components/HoverHelp";
import { formatDate, formatDuration } from "@/lib/utils";
import { Database, Play, BarChart3, Clock, Sparkles } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  sub?: string;
}

function StatCard({ label, value, icon: Icon, sub }: StatCardProps) {
  return (
    <div className="bg-card border rounded-lg p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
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

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">ML Training Platform overview</p>
        </div>
        <HoverHelp help="Open the guided 7-step training wizard. Pick a dataset, choose what to predict, select features, and launch a training run.">
          <button
            onClick={() => navigate("/wizard")}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            Train a Model
          </button>
        </HoverHelp>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Jobs"
          value={activeJobs.length}
          icon={Play}
          sub={`${jobs.length} total`}
        />
        <StatCard
          label="Datasets"
          value={datasets.filter((d: { status: string }) => d.status === "READY").length}
          icon={Database}
          sub={`${datasets.length} uploaded`}
        />
        <StatCard
          label="Models in Production"
          value={prodModels.length}
          icon={BarChart3}
          sub={`${models.length} total`}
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
        />
      </div>

      {/* Recent jobs */}
      <div>
        <h2 className="text-base font-semibold mb-3">Recent Jobs</h2>
        {jobs.length === 0 ? (
          <div className="border rounded-lg p-8 text-center text-muted-foreground text-sm">
            No jobs yet. Start your first training run.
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
                    <span className="text-xs text-muted-foreground hidden sm:block">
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
