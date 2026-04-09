import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { concepts, type Concept } from "@/lib/knowledge";
import LearnMore from "@/components/LearnMore";
import { BookOpen } from "lucide-react";

/** Group concepts into themed sections for easier scanning. */
const sections: { title: string; ids: string[] }[] = [
  {
    title: "Getting started",
    ids: ["task_type", "target_column", "feature_columns", "dataset_quality"],
  },
  {
    title: "Training fundamentals",
    ids: ["train_val_test", "preprocessing", "hyperparameters", "model_selection"],
  },
  {
    title: "Evaluating your model",
    ids: ["overfitting", "underfitting", "confusion_matrix", "feature_importance"],
  },
  {
    title: "Common pitfalls",
    ids: ["data_leakage", "class_imbalance"],
  },
  {
    title: "Advanced topics",
    ids: ["cross_validation", "regularization", "ensemble_methods"],
  },
];

export default function Learn() {
  const location = useLocation();
  const scrolledRef = useRef(false);

  // Hash fragment = concept id to auto-scroll to
  const focusedId = location.hash?.replace("#", "") || null;

  useEffect(() => {
    if (!focusedId || scrolledRef.current) return;
    // Small delay so the DOM is painted
    const timer = setTimeout(() => {
      const el = document.getElementById(`concept-${focusedId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        scrolledRef.current = true;
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [focusedId]);

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-center gap-3 mb-2">
        <BookOpen className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-semibold tracking-tight">Learn ML</h1>
      </div>
      <p className="text-sm text-muted-foreground mb-8">
        Plain-language guides to every concept used in this platform. No math, no jargon
        -- just what you need to know to train good models.
      </p>

      {sections.map((section) => (
        <div key={section.title} className="mb-8">
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground/60 mb-3">
            {section.title}
          </h2>
          <div className="space-y-2">
            {section.ids.map((id) => {
              const concept = concepts[id];
              if (!concept) return null;
              return (
                <div key={id} id={`concept-${id}`}>
                  <LearnMore
                    conceptId={id}
                    defaultOpen={focusedId === id}
                    className={
                      focusedId === id
                        ? "ring-2 ring-primary/30 ring-offset-2 ring-offset-background"
                        : undefined
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
