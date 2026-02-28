"use client";
import { useState } from "react";
import Link from "next/link";
import { trpc } from "~/lib/trpc/client";
import { toast } from "sonner";
import { RunStatusBadge } from "./RunStatusBadge";

interface Run {
  id: string;
  status: string;
  startedAt: Date | null;
  finishedAt: Date | null;
  stats: any;
}

interface Project {
  id: string;
  name: string;
  domain: string;
  seedUrls: string[];
  config: any;
  createdAt: Date;
  runs: Run[];
}

export function ProjectView({ project }: { project: Project }) {
  const [isStarting, setIsStarting] = useState(false);
  const cfg = project.config as {
    maxDepth?: number;
    maxPages?: number;
    crawlDelayMs?: number;
    respectRobotsTxt?: boolean;
  };

  const startRun = trpc.crawl.startRun.useMutation({
    onSuccess: (run) => {
      toast.success("Crawl started!");
      window.location.href = `/app/map/${run.id}`;
    },
    onError: (err) => {
      toast.error(err.message);
      setIsStarting(false);
    },
  });

  function handleStartCrawl() {
    setIsStarting(true);
    startRun.mutate({
      projectId: project.id,
      config: {
        maxDepth: cfg.maxDepth ?? 3,
        maxPages: cfg.maxPages ?? 500,
        crawlDelayMs: cfg.crawlDelayMs ?? 500,
        respectRobotsTxt: cfg.respectRobotsTxt ?? true,
        includePatterns: [],
        excludePatterns: [],
      },
    });
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-start justify-between mb-8">
        <div>
          <Link href="/app/dashboard" className="text-sm mb-2 block" style={{ color: "var(--fog)" }}>
            ← Back to dashboard
          </Link>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}
          >
            {project.name}
          </h1>
          <p className="text-sm mt-1" style={{ fontFamily: "var(--font-mono)", color: "var(--fog)" }}>
            {project.domain}
          </p>
        </div>
        <button
          onClick={handleStartCrawl}
          disabled={isStarting || startRun.isPending}
          className="px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
          style={{ background: "var(--gold)", color: "var(--ink)" }}
        >
          {isStarting ? "Starting..." : "Start Crawl"}
        </button>
      </div>

      {/* Config Summary */}
      <div
        className="rounded-lg border p-4 mb-6"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <h2 className="font-semibold mb-3" style={{ color: "var(--ink)" }}>
          Crawl Configuration
        </h2>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt style={{ color: "var(--fog)" }}>Max Depth</dt>
          <dd style={{ color: "var(--ink)" }}>{cfg.maxDepth ?? 3}</dd>
          <dt style={{ color: "var(--fog)" }}>Max Pages</dt>
          <dd style={{ color: "var(--ink)" }}>{cfg.maxPages ?? 500}</dd>
          <dt style={{ color: "var(--fog)" }}>Crawl Delay</dt>
          <dd style={{ color: "var(--ink)" }}>{cfg.crawlDelayMs ?? 500}ms</dd>
          <dt style={{ color: "var(--fog)" }}>Respect robots.txt</dt>
          <dd style={{ color: "var(--ink)" }}>{cfg.respectRobotsTxt ? "Yes" : "No"}</dd>
        </dl>
      </div>

      {/* Run History */}
      <div>
        <h2 className="font-semibold mb-3" style={{ color: "var(--ink)" }}>
          Crawl History
        </h2>
        {project.runs.length === 0 ? (
          <div
            className="rounded-lg border p-8 text-center"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}
          >
            <p style={{ color: "var(--fog)" }}>No crawl runs yet. Start your first crawl!</p>
          </div>
        ) : (
          <div className="rounded-lg border overflow-hidden" style={{ borderColor: "var(--border)" }}>
            <table className="w-full text-sm">
              <thead style={{ background: "var(--muted)" }}>
                <tr>
                  <th className="px-4 py-2 text-left font-medium" style={{ color: "var(--ink)" }}>Status</th>
                  <th className="px-4 py-2 text-left font-medium" style={{ color: "var(--ink)" }}>Started</th>
                  <th className="px-4 py-2 text-left font-medium" style={{ color: "var(--ink)" }}>Duration</th>
                  <th className="px-4 py-2 text-left font-medium" style={{ color: "var(--ink)" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {project.runs.map((run, i) => {
                  const duration =
                    run.startedAt && run.finishedAt
                      ? Math.round(
                          (new Date(run.finishedAt).getTime() -
                            new Date(run.startedAt).getTime()) /
                            1000
                        ) + "s"
                      : "—";
                  return (
                    <tr
                      key={run.id}
                      style={{
                        background: i % 2 === 0 ? "var(--card)" : "var(--background)",
                        borderTop: i > 0 ? `1px solid var(--border)` : "none",
                      }}
                    >
                      <td className="px-4 py-3">
                        <RunStatusBadge status={run.status} />
                      </td>
                      <td className="px-4 py-3" style={{ color: "var(--fog)" }}>
                        {run.startedAt
                          ? new Date(run.startedAt).toLocaleString()
                          : "Queued"}
                      </td>
                      <td className="px-4 py-3" style={{ color: "var(--fog)" }}>
                        {duration}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {(run.status === "COMPLETE" || run.status === "RUNNING") && (
                            <Link
                              href={`/app/map/${run.id}`}
                              className="text-xs px-2 py-1 rounded"
                              style={{ background: "var(--gold)", color: "var(--ink)" }}
                            >
                              View Map
                            </Link>
                          )}
                          {(run.status === "COMPLETE") && (
                            <a
                              href={`/api/runs/${run.id}/export`}
                              className="text-xs px-2 py-1 rounded border"
                              style={{ borderColor: "var(--border)", color: "var(--fog)" }}
                            >
                              Export CSV
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
