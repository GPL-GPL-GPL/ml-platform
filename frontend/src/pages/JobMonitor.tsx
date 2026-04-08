import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { jobsApi } from "@/api/client";
import StatusBadge from "@/components/StatusBadge";
import { formatDate, formatDuration } from "@/lib/utils";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { Copy, StopCircle } from "lucide-react";

interface MetricPoint {
  step?: number;
  epoch?: number;
  [key: string]: number | undefined;
}

interface LogLine {
  type: string;
  message?: string;
  level?: string;
  timestamp?: string;
  [key: string]: unknown;
}

const TERMINAL_STATES = ["COMPLETED", "FAILED", "CANCELLED"];

export default function JobMonitor() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  const [logs, setLogs] = useState<LogLine[]>([]);
  const [metrics, setMetrics] = useState<MetricPoint[]>([]);
  const [activeTab, setActiveTab] = useState<"logs" | "metrics" | "config">("logs");
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const { data: job, refetch } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => jobsApi.get(jobId!),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && TERMINAL_STATES.includes(status) ? false : 5000;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => jobsApi.cancel(jobId!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["job", jobId] }),
  });

  // SSE stream
  useEffect(() => {
    if (!jobId) return;
    if (job && TERMINAL_STATES.includes(job.status)) return;

    const url = jobsApi.streamUrl(jobId);
    const token = localStorage.getItem("access_token");
    const es = new EventSource(`${url}?token=${token}`);
    esRef.current = es;

    const handleMessage = (event: MessageEvent) => {
      try {
        const data: LogLine = JSON.parse(event.data);
        if (data.type === "log" || data.type === "ping") {
          if (data.message) {
            setLogs((prev) => [...prev.slice(-500), data]);
            setTimeout(() => {
              logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
            }, 50);
          }
        } else if (data.type === "metric") {
          const { type: _t, timestamp: _ts, ...values } = data;
          setMetrics((prev) => {
            const step = prev.length + 1;
            return [...prev, { step, ...values } as MetricPoint];
          });
        } else if (data.type === "status") {
          const s = data.status as string;
          setLiveStatus(s);
          setProgress((data.progress as number) || progress);
          if (TERMINAL_STATES.includes(s)) {
            refetch();
            es.close();
          }
        } else if (data.type === "complete") {
          refetch();
          es.close();
        }
      } catch {
        // ignore parse errors
      }
    };

    es.onmessage = handleMessage;
    ["log", "metric", "status", "complete", "ping"].forEach((evt) => {
      es.addEventListener(evt, handleMessage as EventListener);
    });

    es.onerror = () => es.close();

    return () => es.close();
  }, [jobId, job?.status]);

  const currentStatus = liveStatus || job?.status;
  const isRunning = currentStatus && !TERMINAL_STATES.includes(currentStatus);

  const metricKeys = metrics.length > 0
    ? Object.keys(metrics[0]).filter((k) => k !== "step" && k !== "epoch" && k !== "split")
    : [];

  const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6"];

  const copyLogs = () => {
    const text = logs.map((l) => `[${l.level || "INFO"}] ${l.message}`).join("\n");
    navigator.clipboard.writeText(text);
  };

  if (!job) {
    return <div className="p-6 text-sm text-muted-foreground">Loading job...</div>;
  }

  return (
    <div className="p-6 space-y-4 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold">{job.name}</h1>
          <p className="text-sm text-muted-foreground">
            {job.model_type} &middot; {job.task_type} &middot; Started {formatDate(job.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isRunning && (
            <button
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
              className="flex items-center gap-2 border border-destructive text-destructive px-3 py-1.5 rounded-md text-sm hover:bg-destructive/10 transition-colors"
            >
              <StopCircle className="h-4 w-4" />
              Cancel
            </button>
          )}
          <StatusBadge status={currentStatus || job.status} />
        </div>
      </div>

      {/* Progress bar */}
      {isRunning && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Progress</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5">
            <div
              className="bg-primary h-1.5 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {job.started_at ? `Elapsed: ${formatDuration(job.started_at)}` : "Waiting to start..."}
          </p>
        </div>
      )}

      {/* Eval results */}
      {job.evaluation_report && (
        <div className="border rounded-lg p-4">
          <p className="text-sm font-medium mb-3">Evaluation Results</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Object.entries(job.evaluation_report.test || {}).map(([key, val]) => (
              <div key={key} className="text-center">
                <p className="text-xs text-muted-foreground capitalize">{key.replace(/_/g, " ")}</p>
                <p className="text-xl font-bold mt-1">{typeof val === "number" ? val.toFixed(4) : String(val)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b">
        {(["logs", "metrics", "config"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors ${
              activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === "logs" && (
          <div className="h-full flex flex-col border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/30">
              <span className="text-xs font-medium text-muted-foreground">Live Logs</span>
              <button onClick={copyLogs} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                <Copy className="h-3 w-3" />
                Copy
              </button>
            </div>
            <div ref={logRef} className="flex-1 overflow-y-auto p-3 bg-gray-950 terminal-log space-y-0.5">
              {logs.length === 0 && (
                <p className="text-gray-500 text-xs">Waiting for logs...</p>
              )}
              {logs.map((log, i) => (
                <p key={i} className={`${log.level === "ERROR" ? "text-red-400" : log.level === "WARNING" ? "text-yellow-400" : "text-green-300"}`}>
                  <span className="text-gray-500">{log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : ""} </span>
                  <span className="text-gray-400">[{log.level || "INFO"}] </span>
                  {log.message}
                </p>
              ))}
            </div>
          </div>
        )}

        {activeTab === "metrics" && (
          <div className="h-full border rounded-lg p-4">
            {metrics.length === 0 ? (
              <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                No metrics yet. Metrics appear during training.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="step" label={{ value: "Step", position: "insideBottomRight", offset: -10 }} tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, border: "1px solid hsl(var(--border))", borderRadius: "6px" }}
                  />
                  <Legend />
                  {metricKeys.map((key, i) => (
                    <Line
                      key={key}
                      type="monotone"
                      dataKey={key}
                      stroke={COLORS[i % COLORS.length]}
                      strokeWidth={2}
                      dot={false}
                      name={key.replace(/_/g, " ")}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        )}

        {activeTab === "config" && (
          <div className="border rounded-lg divide-y overflow-y-auto h-full">
            <div className="px-4 py-3">
              <p className="text-sm font-medium mb-2">Job Details</p>
              {[
                ["Dataset ID", job.dataset_id],
                ["MLflow Run", job.mlflow_run_id || "-"],
                ["Queue", job.queue],
                ["Priority", job.priority],
                ["Created", formatDate(job.created_at)],
                ["Started", job.started_at ? formatDate(job.started_at) : "-"],
                ["Completed", job.completed_at ? formatDate(job.completed_at) : "-"],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between py-1.5 text-sm">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="font-mono text-xs">{String(v)}</span>
                </div>
              ))}
            </div>
            <div className="px-4 py-3">
              <p className="text-sm font-medium mb-2">Hyperparameters</p>
              <pre className="text-xs font-mono text-muted-foreground">
                {JSON.stringify(job.hyperparameters, null, 2)}
              </pre>
            </div>
            {job.error_message && (
              <div className="px-4 py-3">
                <p className="text-sm font-medium text-destructive mb-2">Error</p>
                <pre className="text-xs font-mono text-destructive whitespace-pre-wrap">{job.error_message}</pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
