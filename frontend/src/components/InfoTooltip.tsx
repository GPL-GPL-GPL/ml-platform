import { useState, useRef, useEffect, ReactNode } from "react";
import { Info } from "lucide-react";
import { glossary } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

interface InfoTooltipProps {
  /** A glossary key, otherwise pass `text`. */
  termId?: string;
  /** Custom tooltip text overriding the glossary lookup. */
  text?: string;
  /** Element to wrap; if omitted an info icon is rendered. */
  children?: ReactNode;
  className?: string;
}

/**
 * Lightweight, dependency-free hover tooltip used to attach plain-language
 * explanations to jargon throughout the wizard.
 */
export default function InfoTooltip({ termId, text, children, className }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  const content = text || (termId ? glossary[termId] : undefined);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("click", handler);
    return () => window.removeEventListener("click", handler);
  }, [open]);

  if (!content) {
    return <>{children}</>;
  }

  return (
    <span
      ref={ref}
      className={cn("relative inline-flex items-center", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={(e) => {
        e.stopPropagation();
        setOpen((v) => !v);
      }}
    >
      {children ? (
        <span className="border-b border-dashed border-muted-foreground/40 cursor-help">{children}</span>
      ) : (
        <Info className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground cursor-help" />
      )}
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 rounded-md border bg-popover p-2.5 text-xs leading-relaxed text-popover-foreground shadow-md"
        >
          {content}
        </span>
      )}
    </span>
  );
}
