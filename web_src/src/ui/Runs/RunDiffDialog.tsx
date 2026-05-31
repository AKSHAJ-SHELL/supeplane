import { useMemo } from "react";
import type {
  CanvasesCanvasNodeExecution,
  CanvasesCanvasRun,
  SuperplaneComponentsNode as ComponentsNode,
} from "@/api-client";
import { useEventExecutions } from "@/hooks/useCanvasData";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type RunDiffDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canvasId: string;
  baseRun: CanvasesCanvasRun | null;
  compareRun: CanvasesCanvasRun | null;
  workflowNodes: ComponentsNode[];
};

type ExecutionPair = {
  nodeId: string;
  baseExecution: CanvasesCanvasNodeExecution;
  compareExecution: CanvasesCanvasNodeExecution;
  hasDiff: boolean;
};

function stringifyPayload(value: unknown) {
  return JSON.stringify(value ?? {}, null, 2);
}

function stateLabel(state?: string | null) {
  if (!state) return "unknown";
  return state.toLowerCase();
}

function formatRunTimestamp(value?: string) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function runDisplayLabel(run: CanvasesCanvasRun | null) {
  if (!run) return "run";
  const runName = run.rootEvent?.customName || "Run";
  const runTime = formatRunTimestamp(run.createdAt);
  const shortId = run.id ? run.id.slice(0, 8) : "";
  if (runTime && shortId) {
    return `${runName} (${runTime}, ${shortId})`;
  }
  if (runTime) {
    return `${runName} (${runTime})`;
  }
  if (shortId) {
    return `${runName} (${shortId})`;
  }
  return runName;
}

export function RunDiffDialog({
  open,
  onOpenChange,
  canvasId,
  baseRun,
  compareRun,
  workflowNodes,
}: RunDiffDialogProps) {
  const baseQuery = useEventExecutions(canvasId, open ? (baseRun?.rootEvent?.id ?? null) : null);
  const compareQuery = useEventExecutions(canvasId, open ? (compareRun?.rootEvent?.id ?? null) : null);
  const nodeNamesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of workflowNodes) {
      if (node.id) {
        map.set(node.id, node.name || node.id);
      }
    }
    return map;
  }, [workflowNodes]);

  const pairs = useMemo(() => {
    const baseExecutions = baseQuery.data?.executions ?? [];
    const compareExecutions = compareQuery.data?.executions ?? [];
    const baseByNode = new Map<string, CanvasesCanvasNodeExecution>();
    for (const execution of baseExecutions) {
      if (!execution.nodeId || baseByNode.has(execution.nodeId)) continue;
      baseByNode.set(execution.nodeId, execution);
    }

    const compareByNode = new Map<string, CanvasesCanvasNodeExecution>();
    for (const execution of compareExecutions) {
      if (!execution.nodeId || compareByNode.has(execution.nodeId)) continue;
      compareByNode.set(execution.nodeId, execution);
    }

    const intersection: ExecutionPair[] = [];
    for (const [nodeId, baseExecution] of baseByNode.entries()) {
      const compareExecution = compareByNode.get(nodeId);
      if (!compareExecution) continue;
      const basePayload = stringifyPayload(baseExecution.rootEvent?.data);
      const comparePayload = stringifyPayload(compareExecution.rootEvent?.data);
      intersection.push({
        nodeId,
        baseExecution,
        compareExecution,
        hasDiff: basePayload !== comparePayload,
      });
    }

    intersection.sort((left, right) => {
      const leftTime = new Date(left.baseExecution.createdAt || 0).getTime();
      const rightTime = new Date(right.baseExecution.createdAt || 0).getTime();
      return leftTime - rightTime;
    });
    return intersection;
  }, [baseQuery.data?.executions, compareQuery.data?.executions]);

  const firstDiffNodeId = pairs.find((pair) => pair.hasDiff)?.nodeId ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="90vw" className="flex h-[90vh] flex-col gap-3">
        <DialogHeader>
          <DialogTitle>Run diff</DialogTitle>
          <DialogDescription>
            Comparing {runDisplayLabel(baseRun)} with {runDisplayLabel(compareRun)}.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3">
          {baseQuery.isLoading || compareQuery.isLoading ? (
            <p className="text-sm text-slate-600">Loading executions...</p>
          ) : null}
          {!baseQuery.isLoading && !compareQuery.isLoading && pairs.length === 0 ? (
            <p className="text-sm text-slate-600">No comparable node executions found for these runs.</p>
          ) : null}
          <div className="space-y-3">
            {pairs.map((pair) => {
              const basePayload = stringifyPayload(pair.baseExecution.rootEvent?.data);
              const comparePayload = stringifyPayload(pair.compareExecution.rootEvent?.data);
              const isDivergence = pair.nodeId === firstDiffNodeId;
              return (
                <div
                  key={pair.nodeId}
                  className={cn(
                    "overflow-hidden rounded-md border border-slate-200 bg-white",
                    isDivergence && "border-red-400 ring-1 ring-red-300",
                  )}
                >
                  <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 text-xs">
                    <span className="font-semibold text-slate-800">
                      {nodeNamesById.get(pair.nodeId) || pair.nodeId}
                      {isDivergence ? " - divergence" : ""}
                    </span>
                    <span className="flex gap-2 text-slate-600">
                      <span>Base: {stateLabel(pair.baseExecution.state)}</span>
                      <span>Compare: {stateLabel(pair.compareExecution.state)}</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-0 divide-x divide-slate-200">
                    <pre className="max-h-72 overflow-auto bg-slate-50 p-3 text-[11px] leading-4 whitespace-pre-wrap text-slate-800">
                      {basePayload}
                    </pre>
                    <pre className="max-h-72 overflow-auto bg-white p-3 text-[11px] leading-4 whitespace-pre-wrap text-slate-800">
                      {comparePayload}
                    </pre>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
