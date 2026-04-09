import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-muted text-muted-foreground",
  QUEUED: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  PREPROCESSING: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  RUNNING: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  COMPLETED: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  FAILED: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  CANCELLED: "bg-muted text-muted-foreground",
  CANCELLING: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  PREPROCESSING_FAILED: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  // Dataset statuses
  UPLOADING: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  UPLOADED: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  READY: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  ERROR: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  // Model stages
  NONE: "bg-muted text-muted-foreground",
  STAGING: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  PRODUCTION: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  ARCHIVED: "bg-muted text-muted-foreground/60",
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide",
        STATUS_STYLES[status] || "bg-muted text-muted-foreground"
      )}
    >
      {status.replace("_", " ")}
    </span>
  );
}
