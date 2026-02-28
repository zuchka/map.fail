"use client";
import { trpc } from "~/lib/trpc/client";
import type { GraphNode } from "./simulation";

interface NodeDetailPanelProps {
  node: GraphNode | null;
  runId: string;
  onClose: () => void;
}

const STATUS_FIXES: Record<string, string> = {
  "404": "Update or remove all links pointing to this URL, or restore the page.",
  "301": "Update internal links to point directly to the redirect target.",
  "302": "Verify this redirect is intentional; consider making it permanent (301).",
  "500": "Check server logs for errors on this page.",
  "503": "Service unavailable — verify the server is running.",
};

function getStatusFix(code: number | null): string {
  if (!code) return "Page not yet crawled.";
  const exact = STATUS_FIXES[String(code)];
  if (exact) return exact;
  if (code >= 500) return "Server error — check application logs.";
  if (code >= 400) return "Client error — verify the URL is correct.";
  if (code >= 300) return "Redirect detected — consider updating source links.";
  return "Page looks healthy.";
}

function statusLabel(code: number | null): string {
  if (!code) return "—";
  if (code >= 500) return `${code} Storm`;
  if (code === 404) return `${code} Sinkhole`;
  if (code >= 400) return `${code} Error`;
  if (code >= 300) return `${code} Wormhole`;
  return `${code} OK`;
}

function statusColor(code: number | null): string {
  if (!code) return "#9ca3af";
  if (code >= 500) return "#ef4444";
  if (code === 404) return "#7b1c1c";
  if (code >= 400) return "#f97316";
  if (code >= 300) return "#00b4d8";
  return "#15803d";
}

export function NodeDetailPanel({ node, runId, onClose }: NodeDetailPanelProps) {
  const referrers = trpc.nodes.referrers.useQuery(
    { runId, url: node?.url ?? "" },
    { enabled: !!node }
  );

  if (!node) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="absolute inset-0 z-20"
        onClick={onClose}
        style={{ cursor: "default" }}
      />
      {/* Panel */}
      <div
        className="absolute right-0 top-0 bottom-0 z-30 w-96 border-l shadow-xl overflow-y-auto"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold" style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}>
              Page Details
            </h2>
            <button
              onClick={onClose}
              className="text-lg leading-none"
              style={{ color: "var(--fog)" }}
            >
              ×
            </button>
          </div>

          {/* URL */}
          <div className="mb-4">
            <div className="text-xs mb-1 font-medium" style={{ color: "var(--fog)" }}>URL</div>
            <div
              className="text-sm break-all p-2 rounded border"
              style={{
                fontFamily: "var(--font-mono)",
                color: "var(--ink)",
                background: "var(--background)",
                borderColor: "var(--border)",
              }}
            >
              {node.url}
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(node.url)}
              className="mt-1 text-xs"
              style={{ color: "var(--gold)" }}
            >
              Copy URL
            </button>
          </div>

          {/* Status */}
          <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
            <div>
              <div className="text-xs mb-1" style={{ color: "var(--fog)" }}>Status</div>
              <span
                className="inline-block px-2 py-0.5 rounded text-xs font-medium"
                style={{
                  background: statusColor(node.statusCode) + "20",
                  color: statusColor(node.statusCode),
                }}
              >
                {statusLabel(node.statusCode)}
              </span>
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: "var(--fog)" }}>Depth</div>
              <div style={{ color: "var(--ink)" }}>{node.depth}</div>
            </div>
            {node.responseMs && (
              <div>
                <div className="text-xs mb-1" style={{ color: "var(--fog)" }}>Response Time</div>
                <div style={{ color: "var(--ink)" }}>{node.responseMs}ms</div>
              </div>
            )}
            {node.contentType && (
              <div>
                <div className="text-xs mb-1" style={{ color: "var(--fog)" }}>Content Type</div>
                <div className="text-xs" style={{ color: "var(--ink)", fontFamily: "var(--font-mono)" }}>
                  {node.contentType.split(";")[0]}
                </div>
              </div>
            )}
          </div>

          {/* Suggested fix */}
          {node.statusCode && node.statusCode >= 300 && (
            <div
              className="rounded-md border p-3 mb-4 text-sm"
              style={{ background: "var(--muted)", borderColor: "var(--border)" }}
            >
              <div className="text-xs font-medium mb-1" style={{ color: "var(--fog)" }}>
                Suggested Fix
              </div>
              <div style={{ color: "var(--ink)" }}>{getStatusFix(node.statusCode)}</div>
            </div>
          )}

          {/* Referrers */}
          <div>
            <div className="text-xs font-medium mb-2" style={{ color: "var(--fog)" }}>
              Referring Pages ({referrers.data?.length ?? 0})
            </div>
            {referrers.isLoading && (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-8 rounded animate-pulse" style={{ background: "var(--muted)" }} />
                ))}
              </div>
            )}
            {referrers.data?.length === 0 && (
              <p className="text-xs" style={{ color: "var(--fog)" }}>No internal referrers found.</p>
            )}
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {referrers.data?.map((ref) => (
                <div
                  key={ref.id}
                  className="text-xs p-2 rounded border"
                  style={{
                    background: "var(--background)",
                    borderColor: "var(--border)",
                    fontFamily: "var(--font-mono)",
                    color: "var(--fog)",
                  }}
                >
                  <div className="truncate">{ref.fromUrl}</div>
                  {ref.anchorText && (
                    <div className="truncate font-medium mt-0.5" style={{ color: "var(--ink)" }}>
                      &ldquo;{ref.anchorText}&rdquo;
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
