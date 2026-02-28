"use client";
import { useState } from "react";
import { WorldMap } from "./WorldMap";
import { NodeDetailPanel } from "./NodeDetailPanel";
import type { GraphNode } from "./simulation";
import Link from "next/link";
import { trpc } from "~/lib/trpc/client";
import { toast } from "sonner";

interface MapViewProps {
  run: {
    id: string;
    status: string;
    project: { id: string; name: string; domain: string };
  };
  readOnly?: boolean;
}

export function MapView({ run, readOnly = false }: MapViewProps) {
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const isRunning = run.status === "RUNNING";

  const createShare = trpc.maps.createShare.useMutation({
    onSuccess: ({ shareToken }) => {
      const url = `${window.location.origin}/share/${shareToken}`;
      navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard!");
    },
  });

  return (
    <div className="flex flex-col h-full">
      {/* Top bar */}
      {!readOnly && (
        <div
          className="h-12 flex items-center justify-between px-4 border-b shrink-0"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-3">
            <Link
              href={`/app/project/${run.project.id}`}
              className="text-sm"
              style={{ color: "var(--fog)" }}
            >
              ← {run.project.name}
            </Link>
            {isRunning && (
              <span className="flex items-center gap-1.5 text-xs" style={{ color: "#1d4ed8" }}>
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse inline-block" />
                Crawling…
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/api/runs/${run.id}/export`}
              className="text-xs px-3 py-1 rounded border"
              style={{ borderColor: "var(--border)", color: "var(--fog)" }}
            >
              Export CSV
            </a>
            <button
              onClick={() => createShare.mutate({ runId: run.id })}
              disabled={createShare.isPending}
              className="text-xs px-3 py-1 rounded"
              style={{ background: "var(--gold)", color: "var(--ink)" }}
            >
              Share
            </button>
          </div>
        </div>
      )}

      {/* Map area */}
      <div className="flex-1 relative overflow-hidden">
        <WorldMap
          runId={run.id}
          isRunning={isRunning}
          onNodeSelect={setSelectedNode}
          readOnly={readOnly}
        />
        {selectedNode && (
          <NodeDetailPanel
            node={selectedNode}
            runId={run.id}
            onClose={() => setSelectedNode(null)}
          />
        )}
      </div>
    </div>
  );
}
