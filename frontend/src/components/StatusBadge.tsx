import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-700",
  QUEUED: "bg-blue-100 text-blue-700",
  PREPROCESSING: "bg-yellow-100 text-yellow-700",
  RUNNING: "bg-indigo-100 text-indigo-700",
  COMPLETED: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-500",
  CANCELLING: "bg-orange-100 text-orange-700",
  PREPROCESSING_FAILED: "bg-red-100 text-red-700",
  // Dataset statuses
  UPLOADING: "bg-blue-100 text-blue-700",
  UPLOADED: "bg-yellow-100 text-yellow-700",
  READY: "bg-green-100 text-green-700",
  ERROR: "bg-red-100 text-red-700",
  // Model stages
  NONE: "bg-gray-100 text-gray-700",
  STAGING: "bg-yellow-100 text-yellow-700",
  PRODUCTION: "bg-green-100 text-green-700",
  ARCHIVED: "bg-gray-100 text-gray-400",
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium",
        STATUS_STYLES[status] || "bg-gray-100 text-gray-700"
      )}
    >
      {status.replace("_", " ")}
    </span>
  );
}
