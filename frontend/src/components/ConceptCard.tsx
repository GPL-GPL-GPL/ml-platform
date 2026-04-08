import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Lightbulb } from "lucide-react";
import { concepts } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

interface ConceptCardProps {
  /** Concept id from `lib/knowledge.ts`. */
  conceptId: string;
  /** Render expanded by default. */
  defaultOpen?: boolean;
  className?: string;
}

/**
 * A collapsible "learn more" card used throughout the wizard to introduce
 * an ML idea in plain language. Pulls its content from `concepts`.
 */
export default function ConceptCard({ conceptId, defaultOpen = false, className }: ConceptCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const concept = concepts[conceptId];
  if (!concept) return null;

  return (
    <div
      className={cn(
        "border rounded-lg bg-muted/30 overflow-hidden transition-colors",
        open && "bg-muted/40",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-start gap-3 p-3 text-left hover:bg-muted/50 transition-colors"
      >
        <Lightbulb className="h-4 w-4 mt-0.5 text-amber-500 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">{concept.title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{concept.short}</p>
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
            <div className="px-3 pb-3 pt-1 pl-10 space-y-2 text-xs leading-relaxed">
              <p>{concept.long}</p>
              {concept.example && (
                <div className="border-l-2 border-primary/40 pl-3 text-muted-foreground italic">
                  Example: {concept.example}
                </div>
              )}
              {concept.whenItMatters && (
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">When it matters:</span> {concept.whenItMatters}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
