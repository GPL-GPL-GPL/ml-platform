import { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { suggestionsApi } from "@/api/client";

const MODULES = [
  "Dashboard",
  "Datasets",
  "Training Wizard",
  "Models",
  "Learn / Guides",
  "Feature Requests",
];

const LS_AUTHOR = "ml-suggest-author";
const LS_MODULE = "ml-suggest-module";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function SuggestionsPanel({ open, onClose }: Props) {
  const [author, setAuthor] = useState(() => localStorage.getItem(LS_AUTHOR) || "");
  const [module, setModule] = useState(() => localStorage.getItem(LS_MODULE) || MODULES[0]);
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<{ type: "idle" | "saving" | "ok" | "error"; msg?: string }>({
    type: "idle",
  });

  const authorRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Focus on open
  useEffect(() => {
    if (!open) return;
    setTimeout(() => {
      if (!author) authorRef.current?.focus();
      else bodyRef.current?.focus();
    }, 50);
  }, [open, author]);

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  const submit = async () => {
    if (!author.trim() || !body.trim()) return;
    setStatus({ type: "saving" });
    try {
      await suggestionsApi.create({ author: author.trim(), module, body: body.trim() });
      localStorage.setItem(LS_AUTHOR, author.trim());
      localStorage.setItem(LS_MODULE, module);
      setBody("");
      setStatus({ type: "ok", msg: "Thanks -- saved." });
      setTimeout(() => setStatus({ type: "idle" }), 4000);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || "Failed to save";
      setStatus({ type: "error", msg });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div className="fixed inset-0 z-40" onClick={onClose} />
      )}

      {/* Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-80 bg-card border-l shadow-xl z-50 flex flex-col transition-transform duration-200 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h2 className="text-sm font-semibold">Suggestions</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <p className="text-xs text-muted-foreground">
            Leave a suggestion, bug report, or feature idea. These go straight to the dev log.
          </p>

          {/* Author */}
          <div>
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/70 block mb-1">
              Your name
            </label>
            <input
              ref={authorRef}
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              maxLength={60}
              className="w-full border rounded-lg px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="Name"
            />
          </div>

          {/* Module */}
          <div>
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/70 block mb-1">
              Module
            </label>
            <select
              value={module}
              onChange={(e) => setModule(e.target.value)}
              className="w-full border rounded-lg px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              {MODULES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* Body */}
          <div>
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/70 block mb-1">
              Suggestion
            </label>
            <textarea
              ref={bodyRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={4000}
              rows={6}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="What would make this better?"
            />
            <p className="text-[10px] text-muted-foreground/50 mt-0.5 text-right">
              {body.length}/4000
            </p>
          </div>

          {/* Submit */}
          <button
            onClick={submit}
            disabled={status.type === "saving" || !author.trim() || !body.trim()}
            className="w-full bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {status.type === "saving" ? "Saving..." : "Submit"}
          </button>

          {/* Status */}
          {status.type === "ok" && (
            <p className="text-xs text-green-600 dark:text-green-400">{status.msg}</p>
          )}
          {status.type === "error" && (
            <p className="text-xs text-red-600 dark:text-red-400">{status.msg}</p>
          )}
        </div>
      </div>
    </>
  );
}
