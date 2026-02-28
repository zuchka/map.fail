"use client";
import { useState } from "react";
import Link from "next/link";
import { NewProjectDialog } from "./NewProjectDialog";
import { RunStatusBadge } from "./RunStatusBadge";

interface Project {
  id: string;
  name: string;
  domain: string;
  createdAt: Date;
  runs: Array<{
    id: string;
    status: string;
    startedAt: Date | null;
    finishedAt: Date | null;
    stats: any;
  }>;
}

export function DashboardView({ projects }: { projects: Project[] }) {
  const [showNew, setShowNew] = useState(false);

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1
          className="text-2xl font-bold"
          style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}
        >
          Your Projects
        </h1>
        <button
          onClick={() => setShowNew(true)}
          className="px-4 py-2 rounded-md text-sm font-medium"
          style={{ background: "var(--gold)", color: "var(--ink)" }}
        >
          + New Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-6xl mb-4">🗺️</div>
          <h2
            className="text-xl font-semibold mb-2"
            style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}
          >
            No projects yet
          </h2>
          <p className="mb-6" style={{ color: "var(--fog)" }}>
            Create your first project to start mapping broken links
          </p>
          <button
            onClick={() => setShowNew(true)}
            className="px-6 py-2 rounded-md text-sm font-medium"
            style={{ background: "var(--gold)", color: "var(--ink)" }}
          >
            Start your first crawl
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => {
            const lastRun = project.runs[0];
            return (
              <Link
                key={project.id}
                href={`/app/project/${project.id}`}
                className="block rounded-lg border p-6 hover:border-[var(--gold)] transition-colors"
                style={{ background: "var(--card)", borderColor: "var(--border)" }}
              >
                <h3
                  className="font-semibold text-lg mb-1"
                  style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}
                >
                  {project.name}
                </h3>
                <p
                  className="text-sm mb-3"
                  style={{ fontFamily: "var(--font-mono)", color: "var(--fog)" }}
                >
                  {project.domain}
                </p>
                {lastRun ? (
                  <div className="flex items-center gap-2">
                    <RunStatusBadge status={lastRun.status} />
                    <span className="text-xs" style={{ color: "var(--fog)" }}>
                      {lastRun.startedAt
                        ? new Date(lastRun.startedAt).toLocaleDateString()
                        : "Pending"}
                    </span>
                  </div>
                ) : (
                  <span className="text-sm" style={{ color: "var(--fog)" }}>
                    No runs yet
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}

      <NewProjectDialog open={showNew} onClose={() => setShowNew(false)} />
    </div>
  );
}
