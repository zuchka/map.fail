"use client";

interface FilterState {
  statuses: Set<string>;
  maxDepth: number;
  showExternal: boolean;
}

interface FilterPanelProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  maxDepthAvailable: number;
}

const STATUS_OPTIONS = [
  { key: "2xx", label: "2xx Towns", color: "#c9a84c" },
  { key: "3xx", label: "3xx Wormholes", color: "#00b4d8" },
  { key: "404", label: "404 Sinkholes", color: "#7b1c1c" },
  { key: "4xx", label: "4xx Errors", color: "#f97316" },
  { key: "5xx", label: "5xx Storms", color: "#ef4444" },
  { key: "none", label: "Uncrawled", color: "#9ca3af" },
];

export function FilterPanel({ filters, onChange, maxDepthAvailable }: FilterPanelProps) {
  function toggleStatus(key: string) {
    const next = new Set(filters.statuses);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange({ ...filters, statuses: next });
  }

  return (
    <div
      className="absolute top-4 left-4 z-10 rounded-lg border p-4 w-52 shadow-md"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}
    >
      <h3 className="text-xs font-semibold uppercase mb-3" style={{ color: "var(--fog)", letterSpacing: "0.05em" }}>
        Filters
      </h3>
      <div className="space-y-1.5 mb-4">
        {STATUS_OPTIONS.map(({ key, label, color }) => (
          <label key={key} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.statuses.has(key)}
              onChange={() => toggleStatus(key)}
              className="rounded"
            />
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ background: color }}
            />
            <span className="text-xs" style={{ color: "var(--ink)" }}>
              {label}
            </span>
          </label>
        ))}
      </div>
      <div className="mb-3">
        <div className="flex justify-between text-xs mb-1" style={{ color: "var(--fog)" }}>
          <span>Max Depth</span>
          <span>{filters.maxDepth}</span>
        </div>
        <input
          type="range"
          min={0}
          max={maxDepthAvailable}
          value={filters.maxDepth}
          onChange={(e) => onChange({ ...filters, maxDepth: Number(e.target.value) })}
          className="w-full"
        />
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={filters.showExternal}
          onChange={(e) => onChange({ ...filters, showExternal: e.target.checked })}
          className="rounded"
        />
        <span className="text-xs" style={{ color: "var(--ink)" }}>
          Show external links
        </span>
      </label>
    </div>
  );
}

export function createDefaultFilters(maxDepth = 10): FilterState {
  return {
    statuses: new Set(["2xx", "3xx", "404", "4xx", "5xx", "none"]),
    maxDepth,
    showExternal: false,
  };
}

export function filterNodes(
  nodes: import("./simulation").GraphNode[],
  edges: import("./simulation").GraphEdge[],
  filters: FilterState
) {
  const filteredNodes = nodes.filter((n) => {
    if (n.depth > filters.maxDepth) return false;
    const code = n.statusCode;
    if (!code) return filters.statuses.has("none");
    if (code >= 500) return filters.statuses.has("5xx");
    if (code === 404) return filters.statuses.has("404");
    if (code >= 400) return filters.statuses.has("4xx");
    if (code >= 300) return filters.statuses.has("3xx");
    return filters.statuses.has("2xx");
  });
  const nodeIds = new Set(filteredNodes.map((n) => n.id));
  const filteredEdges = edges.filter((e) => {
    if (!filters.showExternal && e.isExternal) return false;
    const srcId = typeof e.source === "object" ? (e.source as any).id : e.source;
    const tgtId = typeof e.target === "object" ? (e.target as any).id : e.target;
    return nodeIds.has(srcId) && nodeIds.has(tgtId);
  });
  return { filteredNodes, filteredEdges };
}
