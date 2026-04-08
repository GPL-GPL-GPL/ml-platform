import { useEffect } from "react";
import Shepherd from "shepherd.js";
import "shepherd.js/dist/css/shepherd.css";

const STORAGE_KEY = "ml-platform.tour.seen.v1";

/**
 * First-run guided tour. Mounts Shepherd, runs once per browser, and exits
 * silently if the user has already seen it. Has a small "Replay tour" hook
 * via the `force` prop.
 */
export default function WelcomeTour({ force = false }: { force?: boolean }) {
  useEffect(() => {
    if (!force && localStorage.getItem(STORAGE_KEY)) return;

    const tour = new Shepherd.Tour({
      useModalOverlay: true,
      defaultStepOptions: {
        cancelIcon: { enabled: true },
        scrollTo: { behavior: "smooth", block: "center" },
        classes: "shadow-lg rounded-md",
      },
    });

    tour.addStep({
      id: "welcome",
      title: "Welcome to the ML Platform",
      text: "This quick tour will show you how to upload a dataset and train your first model. It takes about a minute.",
      buttons: [
        { text: "Skip", action: () => tour.cancel(), classes: "shepherd-button-secondary" },
        { text: "Show me", action: () => tour.next() },
      ],
    });

    tour.addStep({
      id: "datasets",
      title: "Step 1 — Upload data",
      text: "Datasets is where you upload CSV, Excel, Parquet, or JSON files. Each upload gets profiled automatically.",
      attachTo: { element: 'a[href="/datasets"]', on: "right" },
      buttons: [
        { text: "Back", action: () => tour.back(), classes: "shepherd-button-secondary" },
        { text: "Next", action: () => tour.next() },
      ],
    });

    tour.addStep({
      id: "wizard",
      title: "Step 2 — Train a model",
      text: "Train a Model walks you through choosing a target, picking features, and tuning a model — all with explanations along the way.",
      attachTo: { element: 'a[href="/wizard"]', on: "right" },
      buttons: [
        { text: "Back", action: () => tour.back(), classes: "shepherd-button-secondary" },
        { text: "Next", action: () => tour.next() },
      ],
    });

    tour.addStep({
      id: "models",
      title: "Step 3 — Compare models",
      text: "Models keeps every run you've trained so you can compare metrics and promote the winner.",
      attachTo: { element: 'a[href="/models"]', on: "right" },
      buttons: [
        { text: "Back", action: () => tour.back(), classes: "shepherd-button-secondary" },
        { text: "Got it", action: () => tour.complete() },
      ],
    });

    const markSeen = () => localStorage.setItem(STORAGE_KEY, "1");
    tour.on("complete", markSeen);
    tour.on("cancel", markSeen);

    // Defer slightly so the layout has rendered.
    const t = setTimeout(() => tour.start(), 400);
    return () => {
      clearTimeout(t);
      tour.complete();
    };
  }, [force]);

  return null;
}

/** Force-replay the tour from anywhere by clearing the seen flag. */
export function replayTour() {
  localStorage.removeItem(STORAGE_KEY);
  window.location.reload();
}
