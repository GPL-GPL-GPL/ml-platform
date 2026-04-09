import { metricInfo, getMetricQuality } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

interface MetricGaugeProps {
  /** Metric key from metricInfo (e.g., "accuracy", "f1", "mae"). */
  metricKey: string;
  /** The numeric value of the metric. */
  value: number;
  /** Show the interpretation text below the value. */
  showInterpretation?: boolean;
  /** Compact layout: no description, just the colored value + label. */
  compact?: boolean;
}

const QUALITY_STYLES = {
  good: {
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    label: "Good",
  },
  warn: {
    dot: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    label: "Fair",
  },
  poor: {
    dot: "bg-rose-500",
    text: "text-rose-600 dark:text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    label: "Needs work",
  },
  unknown: {
    dot: "bg-muted-foreground",
    text: "text-muted-foreground",
    bg: "bg-muted/50",
    border: "border-border",
    label: "Context-dependent",
  },
};

/**
 * Visual quality indicator for ML metrics. Shows the metric value with
 * a color-coded quality label (good/fair/poor) and an optional plain-language
 * interpretation. Answers the question every beginner asks: "Is this number good?"
 */
export default function MetricGauge({
  metricKey,
  value,
  showInterpretation = false,
  compact = false,
}: MetricGaugeProps) {
  const info = metricInfo[metricKey] || metricInfo[metricKey.replace("f1_macro", "f1")];
  const quality = getMetricQuality(metricKey, value);
  const style = QUALITY_STYLES[quality];

  if (compact) {
    return (
      <div className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium", style.bg, style.text)}>
        <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
        {info?.label || metricKey}: {typeof value === "number" ? value.toFixed(4) : String(value)}
      </div>
    );
  }

  return (
    <div className={cn("border rounded-lg p-4 transition-colors", style.border)}>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-full", style.dot)} />
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-body">
            {info?.label || metricKey.replace(/_/g, " ")}
          </p>
        </div>
        <span className={cn("text-[10px] font-medium uppercase tracking-wide", style.text)}>
          {style.label}
        </span>
      </div>
      <p className={cn("text-2xl font-bold tabular-nums font-mono", style.text)}>
        {typeof value === "number" ? value.toFixed(4) : String(value)}
      </p>
      {info && (
        <p className="text-[10px] text-muted-foreground mt-1.5 leading-tight">
          {info.goodWhen}
        </p>
      )}
      {showInterpretation && info && typeof value === "number" && (
        <p className={cn("text-xs mt-2 pt-2 border-t leading-relaxed", style.text)}>
          {info.interpret(value)}
        </p>
      )}
    </div>
  );
}
