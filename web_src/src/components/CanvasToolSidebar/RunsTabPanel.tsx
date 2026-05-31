import type { CanvasesCanvasRun, SuperplaneComponentsNode as ComponentsNode } from "@/api-client";
import { useCallback, useEffect, useMemo, useRef, useState, type UIEvent } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getRunStatus, RUN_STATUS_META, type RunStatusFilter } from "@/ui/Runs/runPresentation";
import { RunsList } from "./RunsList";
import { RunsToolbar } from "./RunsToolbar";
import { useAutoLoadMoreOnScroll } from "./useAutoLoadMoreOnScroll";
import { useRunFilters } from "./useRunFilters";

export interface RunsTabPanelProps {
  runs: CanvasesCanvasRun[];
  selectedRunId: string | null;
  onSelectRun: (runId: string) => void;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  workflowNodes?: ComponentsNode[];
  componentIconMap?: Record<string, string>;
  onStatusFiltersChange?: (filters: RunStatusFilter[]) => void;
  onCompareRuns?: (otherRunId: string) => void;
}

function formatRunTime(value?: string) {
  if (!value) return "Unknown time";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Unknown time";
  return parsed.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function RunsTabPanel({
  runs,
  selectedRunId,
  onSelectRun,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  isLoading,
  isError,
  onRetry,
  workflowNodes = [],
  componentIconMap = {},
  onStatusFiltersChange,
  onCompareRuns,
}: RunsTabPanelProps) {
  const {
    search,
    setSearch,
    selectedStatuses,
    selectedTriggerIds,
    triggerOptions,
    filteredRuns,
    orderedRuns,
    hasAnyFilter,
    clearFilters,
    toggleStatus,
    toggleTrigger,
    clearStatuses,
    clearTriggers,
  } = useRunFilters({ runs, workflowNodes, componentIconMap, onStatusFiltersChange });
  const scrollRef = useRef<HTMLDivElement>(null);
  const [compareRunId, setCompareRunId] = useState<string>("");
  const loadMoreIfNeeded = useAutoLoadMoreOnScroll({
    hasMore: hasNextPage,
    isLoading: isFetchingNextPage,
    onLoadMore,
  });
  const handleScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      loadMoreIfNeeded(event.currentTarget);
    },
    [loadMoreIfNeeded],
  );

  useEffect(() => {
    loadMoreIfNeeded(scrollRef.current);
  }, [filteredRuns.length, loadMoreIfNeeded]);

  const compareCandidates = useMemo(
    () => runs.filter((run) => run.id && run.id !== selectedRunId),
    [runs, selectedRunId],
  );

  useEffect(() => {
    if (compareCandidates.length === 0) {
      setCompareRunId("");
      return;
    }
    if (!compareRunId || !compareCandidates.some((run) => run.id === compareRunId)) {
      setCompareRunId(compareCandidates[0]?.id ?? "");
    }
  }, [compareCandidates, compareRunId]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <RunsToolbar
        search={search}
        onSearchChange={setSearch}
        selectedStatuses={selectedStatuses}
        selectedTriggerIds={selectedTriggerIds}
        triggerOptions={triggerOptions}
        onToggleStatus={toggleStatus}
        onClearStatuses={clearStatuses}
        onToggleTrigger={toggleTrigger}
        onClearTriggers={clearTriggers}
      />
      {selectedRunId && compareCandidates.length > 0 && onCompareRuns ? (
        <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
          <Select value={compareRunId} onValueChange={setCompareRunId}>
            <SelectTrigger className="min-w-0 flex-1" size="sm">
              <SelectValue placeholder="Compare with..." />
            </SelectTrigger>
            <SelectContent>
              {compareCandidates.map((run) => (
                <SelectItem key={run.id} value={run.id!}>
                  {(run.rootEvent?.customName || "Run").trim()} • {RUN_STATUS_META[getRunStatus(run)].label} •{" "}
                  {formatRunTime(run.createdAt)} ({(run.id || "").slice(0, 8)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            disabled={!compareRunId}
            onClick={() => {
              if (!compareRunId) return;
              onCompareRuns(compareRunId);
            }}
          >
            Compare
          </Button>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto"
        data-testid="runs-sidebar-scroll"
        onScroll={handleScroll}
      >
        <RunsList
          runs={runs}
          filteredRuns={filteredRuns}
          orderedRuns={orderedRuns}
          selectedRunId={selectedRunId}
          onSelectRun={onSelectRun}
          componentIconMap={componentIconMap}
          isLoading={isLoading}
          isError={isError}
          onRetry={onRetry}
          onClearFilters={clearFilters}
        />
      </div>

      {hasAnyFilter && runs.length > 0 ? (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-gray-500">
          <span>
            Showing {filteredRuns.length} of {runs.length} loaded
          </span>
          <button type="button" onClick={clearFilters} className="shrink-0 text-sky-600 hover:text-sky-800">
            Clear filters
          </button>
        </div>
      ) : null}
    </div>
  );
}
