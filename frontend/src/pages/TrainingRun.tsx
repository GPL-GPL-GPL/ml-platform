import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Loader2,
  Circle,
  StopCircle,
  Sparkles,
  ChevronRight,
  Copy,
  AlertCircle,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { jobsApi } from "@/api/client";
import StatusBadge from "@/components/StatusBadge";
import Badge from "@/components/Badge";
import MetricGauge from "@/components/MetricGauge";
import HoverHelp from "@/components/HoverHelp";
import GlossaryTerm from "@/components/GlossaryTerm";
import { formatDuration } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface MetricPoint {
  step: number;
  [key: string]: number | string | undefined;
}

interface LogLine {
  type: string;
  message?: string;
  level?: string;
  timestamp?: string;
  [key: string]: unknown;
}

const TERMINAL = ["COMPLETED", "FAILED", "CANCELLED"];

const PHASES = [
  { id: "load", label: "Loading data", min: 0, description: "Reading the dataset and parsing columns." },
  {
    id: "preprocess",
    label: "Preprocessing",
    min: 10,
    description: "Filling missing values, encoding categories, and scaling features.",
  },
  {
    id: "split",
    label: "Splitting data",
    min: 20,
    description: "Holding out validation and test rows the model won't see during training.",
  },
  {
    id: "train",
    label: "Training model",
    min: 30,
    description: "The core fit step. The model is finding the best mapping from features to target.",
  },
  {
    id: "evaluate",
    label: "Evaluating",
    min: 70,
    description: "Scoring the model on validation and test rows.",
  },
  {
    id: "save",
    label: "Saving artifacts",
    min: 90,
    description: "Logging the model, parameters and metrics so you can compare runs later.",
  },
];

export default function TrainingRun() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  const [logs, setLogs] = useState<LogLine[]>([]);
  const [metrics, setMetrics] = useState<MetricPoint[]>([]);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const { data: job, refetch } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => jobsApi.get(jobId!),
    refetchInterval: (q) => (q.state.data?.status && TERMINAL.includes(q.state.data.status) ? false : 5000),
  });

  const cancelMutation = useMutation({
    mutationFn: () => jobsApi.cancel(jobId!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["job", jobId] }),
  });

  // SSE
  useEffect(() => {
    if (!jobId) return;
    if (job && TERMINAL.includes(job.status)) return;

    const url = jobsApi.streamUrl(jobId);
    const token = localStorage.getItem("access_token");
    const es = new EventSource(`${url}?token=${token}`);
    esRef.current = es;

    const handle = (event: MessageEvent) => {
      try {
        const data: LogLine = JSON.parse(event.data);
        if (data.type === "log") {
          if (data.message) {
            setLogs((prev) => [...prev.slice(-500), data]);
            setTimeout(() => {
              logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
            }, 50);
          }
        } else if (data.type === "metric") {
          const { type: _t, timestamp: _ts, ...vals } = data;
          setMetrics((prev) => [...prev, { step: prev.length + 1, ...(vals as Record<string, number>) }]);
        } else if (data.type === "status") {
          setLiveStatus(data.status as string);
          if (typeof data.progress === "number") setProgress(data.progress);
          if (TERMINAL.includes(data.status as string)) {
            refetch();
            es.close();
          }
        } else if (data.type === "complete") {
          refetch();
          es.close();
        }
      } catch {
        /* ignore */
      }
    };

    es.onmessage = handle;
    ["log", "metric", "status", "complete", "ping"].forEach((evt) =>
      es.addEventListener(evt, handle as EventListener),
    );
    es.onerror = () => es.close();
    return () => es.close();
  }, [jobId, job?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = liveStatus || job?.status;
  const isRunning = status && !TERMINAL.includes(status);
  const isComplete = status === "COMPLETED";

  const currentPhaseIndex = (() => {
    let idx = 0;
    for (let i = 0; i < PHASES.length; i++) {
      if (progress >= PHASES[i].min) idx = i;
    }
    return idx;
  })();

  const metricKeys = metrics.length
    ? Object.keys(metrics[0]).filter((k) => k !== "step" && k !== "split" && typeof metrics[0][k] === "number")
    : [];

  if (!job) {
    return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="p-5 max-w-5xl mx-auto space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{job.name}</h1>
          <p className="text-sm text-muted-foreground">
            {job.model_type} · {job.task_type} · {job.started_at ? formatDuration(job.started_at) : "queued"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isRunning && (
            <HoverHelp help="Stop this training run. The job will be marked as cancelled and any partial results will be discarded.">
              <button
                onClick={() => cancelMutation.mutate()}
                disabled={cancelMutation.isPending}
                className="inline-flex items-center gap-1.5 border border-destructive/30 text-destructive h-8 px-3 rounded-md text-xs hover:bg-destructive/10"
              >
                <StopCircle className="h-4 w-4" />
                Cancel
              </button>
            </HoverHelp>
          )}
          <StatusBadge status={status || job.status} />
        </div>
      </div>

      {/* Phase timeline */}
      <div className="border rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-semibold">Training pipeline</p>
          <span className="text-xs text-muted-foreground tabular-nums">{progress}%</span>
        </div>

        <div className="space-y-3">
          {PHASES.map((phase, i) => {
            const done = i < currentPhaseIndex || isComplete;
            const active = i === currentPhaseIndex && isRunning;
            return (
              <motion.div
                key={phase.id}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: done || active ? 1 : 0.4 }}
                className="flex items-start gap-3"
              >
                <div className="mt-0.5">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : active ? (
                    <Loader2 className="h-5 w-5 text-primary animate-spin" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1">
                  <p className={cn("text-sm", active && "font-medium")}>{phase.label}</p>
                  <AnimatePresence>
                    {active && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="text-xs text-muted-foreground mt-1"
                      >
                        {phase.description}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </div>

        {isRunning && (
          <div className="mt-5 h-1.5 bg-muted rounded-full overflow-hidden">
            <motion.div
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="h-full bg-gradient-to-r from-primary to-violet-500"
            />
          </div>
        )}
      </div>

      {/* Live metrics chart */}
      {metrics.length > 0 && (
        <div className="border rounded-xl p-5">
          <p className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            Live validation metrics
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="step" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <RTooltip contentStyle={{ fontSize: 11 }} />
                <Legend />
                {metricKeys.map((key, i) => (
                  <Line
                    key={key}
                    dataKey={key}
                    type="monotone"
                    stroke={["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6"][i % 5]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Quick metric summary on completion */}
      {isComplete && job.evaluation_report?.test && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-2 border-emerald-500/30 rounded-xl p-5 bg-emerald-500/5"
        >
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Training complete
            </p>
            <Link
              to={`/jobs/${jobId}/results`}
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              See full validation
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(job.evaluation_report.test).map(([k, v]) => (
              <MetricGauge key={k} metricKey={k} value={v as number} />
            ))}
          </div>
        </motion.div>
      )}

      {status === "FAILED" && job.error_message && (
        <div className="border border-destructive/30 bg-destructive/5 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="h-4 w-4 text-destructive" />
            <p className="text-sm font-semibold text-destructive">Training failed</p>
          </div>
          <pre className="text-xs font-mono text-destructive whitespace-pre-wrap">{job.error_message}</pre>
        </div>
      )}

      {/* Logs */}
      <div className="border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/30">
          <p className="text-xs font-semibold">Live logs</p>
          <button
            onClick={() => {
              const text = logs.map((l) => `[${l.level || "INFO"}] ${l.message}`).join("\n");
              navigator.clipboard.writeText(text);
            }}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>
        <div ref={logRef} className="bg-gray-950 text-xs font-mono p-3 max-h-72 overflow-y-auto space-y-0.5">
          {logs.length === 0 && <p className="text-gray-500">Waiting for logs...</p>}
          {logs.map((l, i) => (
            <p
              key={i}
              className={
                l.level === "ERROR"
                  ? "text-red-400"
                  : l.level === "WARNING"
                  ? "text-yellow-400"
                  : "text-green-300"
              }
            >
              <span className="text-gray-500">
                {l.timestamp ? new Date(l.timestamp).toLocaleTimeString() : ""}{" "}
              </span>
              <span className="text-gray-400">[{l.level || "INFO"}]</span> {l.message}
            </p>
          ))}
        </div>
      </div>

      {isComplete && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => navigate(`/jobs/${jobId}/results`)}
            className="inline-flex items-center bg-primary text-primary-foreground h-8 px-4 rounded-md text-xs font-medium hover:bg-primary/90"
          >
            Open the results page
          </button>
        </div>
      )}
    </div>
  );
}
