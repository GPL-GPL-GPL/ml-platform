import { useState, useRef, useEffect } from "react";
import { getGlossaryTerm } from "@/lib/knowledge";

interface GlossaryTermProps {
  /** The glossary key (e.g., "accuracy", "overfitting"). */
  term: string;
  /** Override display text. Defaults to the term key, capitalized. */
  children?: React.ReactNode;
}

/**
 * Inline jargon highlighter. Renders a dotted-underlined span that shows
 * the glossary definition on hover (instant) or focus. If the term isn't
 * in the glossary, it renders children as plain text with no decoration.
 *
 * Usage:
 *   <GlossaryTerm term="overfitting">overfitting</GlossaryTerm>
 *   or just:
 *   <GlossaryTerm term="overfitting" />
 */
export default function GlossaryTerm({ term, children }: GlossaryTermProps) {
  const definition = getGlossaryTerm(term);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const displayText =
    children || term.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  if (!definition) return <>{displayText}</>;

  return (
    <span ref={ref} className="relative inline">
      <span
        className="glossary-term"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        tabIndex={0}
        role="button"
        aria-describedby={`glossary-${term}`}
      >
        {displayText}
      </span>
      {open && (
        <span
          id={`glossary-${term}`}
          role="tooltip"
          className="absolute z-[60] bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 rounded-md border bg-popover p-2.5 text-xs leading-relaxed text-popover-foreground shadow-lg pointer-events-none animate-fade-in"
        >
          <span className="block font-semibold text-foreground mb-0.5 font-body">
            {term.replace(/_/g, " ")}
          </span>
          {definition}
        </span>
      )}
    </span>
  );
}
