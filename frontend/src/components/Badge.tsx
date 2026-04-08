import { cn } from "@/lib/utils";
import { ReactNode } from "react";

type Variant =
  | "default"
  | "muted"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "purple";

interface BadgeProps {
  variant?: Variant;
  children: ReactNode;
  className?: string;
}

const variantClass: Record<Variant, string> = {
  default: "bg-muted text-foreground border border-border",
  muted: "bg-muted/60 text-muted-foreground",
  primary: "bg-primary/10 text-primary border border-primary/20",
  success: "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
  warning: "bg-amber-500/10 text-amber-600 border border-amber-500/20",
  danger: "bg-rose-500/10 text-rose-600 border border-rose-500/20",
  info: "bg-sky-500/10 text-sky-600 border border-sky-500/20",
  purple: "bg-violet-500/10 text-violet-600 border border-violet-500/20",
};

export default function Badge({ variant = "default", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide",
        variantClass[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
