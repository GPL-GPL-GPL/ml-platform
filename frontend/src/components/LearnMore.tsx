import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Lightbulb, BookOpen, AlertTriangle } from "lucide-react";
import { concepts } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

interface LearnMoreProps {
  /** Concept id from `lib/knowledge.ts`. */
  conceptId: string;
  /** Render expanded by default. */
  defaultOpen?: boolean;
  /** Visual variant. */
  variant?: "default" | "compact" | "sidebar";
  className?: string;
}

/**
 * Rich educational card -- the upgraded version of ConceptCard. Shows:
 * - Title + short description (always visible)
 * - Expandable: long explanation, real-world analogy, example, common mistake
 *
 * Designed to teach ML concepts inline without sending users to external docs.
 */
export default function LearnMore({
  conceptId,
  defaultOpen = false,
  variant = "default",
  className,
}: LearnMoreProps) {
  const [open, setOpen] = useState(defaultOpen);
  const concept = concepts[conceptId];
  if (!concept) return null;

  const isCompact = variant === "compact";
  const isSidebar = variant === "sidebar";

  return (
    <div
      className={cn(
        "border rounded-lg overflow-hidden transition-colors",
        open ? "bg-muted/30" : "bg-transparent",
        !isCompact && "learn-card",
        isSidebar && "border-0 border-l-2 border-l-amber-500/40 rounded-none pl-3",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "w-full flex items-start gap-3 text-left hover:bg-muted/50 transition-colors",
          isCompact ? "p-2" : "p-3",
        )}
      >
        <Lightbulb
          className={cn(
            "shrink-0 text-amber-500",
            isCompact ? "h-3.5 w-3.5 mt-0.5" : "h-4 w-4 mt-0.5",
          )}
        />
        <div className="flex-1 min-w-0">
          <p className={cn("font-medium font-body", isCompact ? "text-xs" : "text-sm")}>
            {concept.title}
          </p>
          <p className={cn("text-muted-foreground mt-0.5", isCompact ? "text-[10px]" : "text-xs")}>
            {concept.short}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground transition-transform shrink-0",
            open && "rotate-180",
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className={cn("space-y-3 text-xs leading-relaxed", isCompact ? "px-2 pb-2 pl-8" : "px-3 pb-3 pl-10")}>
              {/* Main explanation */}
              <p className="text-foreground/90">{concept.long}</p>

              {/* Analogy */}
              {concept.analogy && (
                <div className="flex items-start gap-2 rounded-md bg-amber-500/5 border border-amber-500/15 p-2.5">
                  <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-700 dark:text-amber-400 text-[10px] uppercase tracking-wide mb-0.5">
                      Everyday analogy
                    </p>
                    <p className="text-foreground/80">{concept.analogy}</p>
                  </div>
                </div>
              )}

              {/* Example */}
              {concept.example && (
                <div className="border-l-2 border-primary/40 pl-3 text-muted-foreground italic">
                  <span className="not-italic font-medium text-foreground">Example:</span>{" "}
                  {concept.example}
                </div>
              )}

              {/* When it matters */}
              {concept.whenItMatters && (
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">When it matters:</span>{" "}
                  {concept.whenItMatters}
                </p>
              )}

              {/* Common mistake */}
              {concept.commonMistake && (
                <div className="flex items-start gap-2 rounded-md bg-rose-500/5 border border-rose-500/15 p-2.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-rose-600 dark:text-rose-400 text-[10px] uppercase tracking-wide mb-0.5">
                      Common mistake
                    </p>
                    <p className="text-foreground/80">{concept.commonMistake}</p>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
