import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Sparkles, AlertTriangle, Check, Search, ChevronDown, ChevronRight } from "lucide-react";
import { insightsApi } from "@/api/client";
import { useWizard } from "./WizardContext";
import LearnMore from "@/components/LearnMore";
import Badge from "@/components/Badge";
import HoverHelp from "@/components/HoverHelp";
import GlossaryTerm from "@/components/GlossaryTerm";

interface FeatureRanking {
  column: string;
  score: number;
  explanation: string;
  selected_by_default: boolean;
}

export default function StepFeatures() {
  const { state, patch } = useWizard();
  const [search, setSearch] = useState("");
  const [showOthers, setShowOthers] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["feature-recs", state.datasetId, state.targetColumn],
    // Ask for top-15 to be flagged as recommended; the backend still returns
    // every column in the ranking, so we get the full list to show below.
    queryFn: () => insightsApi.featureRecommendations(state.datasetId, state.targetColumn, 15),
    enabled: !!state.datasetId && !!state.targetColumn,
  });

  const rankings: FeatureRanking[] = useMemo(() => data?.features || [], [data]);

  // Pre-select the smart defaults the first time we see this dataset/target.
  useEffect(() => {
    if (rankings.length && state.featureColumns.length === 0) {
      patch({
        featureColumns: rankings.filter((r) => r.selected_by_default).map((r) => r.column),
      });
    }
  }, [rankings, state.featureColumns.length, patch]);

  const toggle = (col: string) => {
    patch({
      featureColumns: state.featureColumns.includes(col)
        ? state.featureColumns.filter((c) => c !== col)
        : [...state.featureColumns, col],
    });
  };

  const selectAllRecommended = () =>
    patch({ featureColumns: rankings.filter((r) => r.selected_by_default).map((r) => r.column) });
  const selectAllVisible = () =>
    patch({ featureColumns: filtered.map((r) => r.column) });
  const clearAll = () => patch({ featureColumns: [] });

  const scoreColor = (score: number) => {
    if (score > 0.5) return "text-emerald-600";
    if (score > 0.2) return "text-amber-600";
    return "text-muted-foreground";
  };

  // Split into recommended and "others" buckets, then apply search.
  const recommended = useMemo(
    () => rankings.filter((r) => r.selected_by_default),
    [rankings]
  );
  const others = useMemo(
    () => rankings.filter((r) => !r.selected_by_default),
    [rankings]
  );

  const matchesSearch = (col: string) =>
    !search.trim() || col.toLowerCase().includes(search.trim().toLowerCase());

  const filteredRecommended = recommended.filter((r) => matchesSearch(r.column));
  const filteredOthers = others.filter((r) => matchesSearch(r.column));
  const filtered = [...filteredRecommended, ...filteredOthers];

  // Auto-open the "others" section when the user is searching, so matches in
  // there don't disappear under a collapsed panel.
  useEffect(() => {
    if (search.trim()) setShowOthers(true);
  }, [search]);

  const renderRow = (f: FeatureRanking, i: number) => {
    const checked = state.featureColumns.includes(f.column);
    const scoreLabel = f.score === 0 ? "·" : f.score.toFixed(2);
    return (
      <motion.label
        key={f.column}
        initial={{ opacity: 0, x: -4 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: Math.min(i * 0.01, 0.25) }}
        className={`flex items-center gap-3 border rounded-md px-3 py-2 cursor-pointer transition-colors ${
          checked ? "border-primary/50 bg-primary/5" : "hover:bg-muted/30"
        }`}
      >
        <span
          className={`flex h-4 w-4 items-center justify-center rounded border ${
            checked
              ? "bg-primary border-primary text-primary-foreground"
              : "border-input bg-background"
          }`}
        >
          {checked && <Check className="h-3 w-3" />}
        </span>
        <input
          type="checkbox"
          checked={checked}
          onChange={() => toggle(f.column)}
          className="sr-only"
        />
        <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
          <span className="text-sm font-mono truncate">{f.column}</span>
          {f.selected_by_default && <Badge variant="success">Recommended</Badge>}
          {f.explanation === "Unique per row (likely ID)" && (
            <Badge variant="warning">
              <AlertTriangle className="h-2.5 w-2.5" /> ID-like
            </Badge>
          )}
        </div>
        <span className="text-xs text-muted-foreground hidden sm:block max-w-xs truncate">
          {f.explanation}
        </span>
        <span className={`text-xs font-mono tabular-nums w-12 text-right ${scoreColor(f.score)}`}>
          {scoreLabel}
        </span>
      </motion.label>
    );
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-display font-bold tracking-tight">Pick your features</h2>
        <p className="text-sm text-muted-foreground mt-1">
          <GlossaryTerm term="feature_importance">Features</GlossaryTerm> are the inputs the model
          gets to look at. We've ranked every column by how predictive it looks; recommended ones
          are pre-selected, but you can include any column you want.
        </p>
      </header>

      <LearnMore conceptId="feature_columns" />

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Scoring features against your target...</div>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span className="font-medium">{state.featureColumns.length} features selected</span>
              <span className="text-muted-foreground text-xs">of {rankings.length} columns</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <HoverHelp help="Replace your current selection with just the columns we ranked as most predictive of your target.">
                <button
                  type="button"
                  onClick={selectAllRecommended}
                  className="text-primary hover:underline"
                >
                  Use recommended
                </button>
              </HoverHelp>
              <span className="text-muted-foreground">·</span>
              <HoverHelp help="Select every column currently shown in the lists below — useful after you've narrowed things down with the search box.">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="text-primary hover:underline"
                >
                  Select all visible
                </button>
              </HoverHelp>
              <span className="text-muted-foreground">·</span>
              <HoverHelp help="Deselect every column. Useful when you want to start your selection from scratch.">
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Clear all
                </button>
              </HoverHelp>
            </div>
          </div>

          {/* Search input — useful once a dataset has more than ~20 columns. */}
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search columns by name..."
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          {/* Recommended block */}
          {filteredRecommended.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recommended ({filteredRecommended.length})
                </p>
              </div>
              <div className="space-y-1.5">
                {filteredRecommended.map((f, i) => renderRow(f, i))}
              </div>
            </div>
          )}

          {/* Other columns — collapsible */}
          {others.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowOthers((s) => !s)}
                className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground transition-colors mb-2"
                title="Show every other column in the dataset, even ones with low predictive scores"
              >
                {showOthers ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                Other columns ({filteredOthers.length}
                {search.trim() && filteredOthers.length !== others.length
                  ? ` of ${others.length}`
                  : ""}
                )
              </button>
              {showOthers && (
                <div className="space-y-1.5">
                  {filteredOthers.map((f, i) => renderRow(f, i))}
                  {filteredOthers.length === 0 && (
                    <p className="text-xs text-muted-foreground italic px-3 py-2">
                      No columns match your search.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Empty search result across both blocks */}
          {search.trim() && filteredRecommended.length === 0 && filteredOthers.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No columns match "{search}".
            </p>
          )}
        </>
      )}
    </div>
  );
}
