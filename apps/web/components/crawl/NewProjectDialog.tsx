"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "~/lib/trpc/client";
import { toast } from "sonner";

interface NewProjectDialogProps {
  open: boolean;
  onClose: () => void;
}

export function NewProjectDialog({ open, onClose }: NewProjectDialogProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [seedUrls, setSeedUrls] = useState("");
  const [maxDepth, setMaxDepth] = useState(3);
  const [maxPages, setMaxPages] = useState(500);
  const [crawlDelayMs, setCrawlDelayMs] = useState(500);
  const [respectRobotsTxt, setRespectRobotsTxt] = useState(true);

  const createProject = trpc.projects.create.useMutation({
    onSuccess: (project) => {
      toast.success("Project created!");
      onClose();
      router.push(`/app/project/${project.id}`);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const urls = seedUrls
      .split("\n")
      .map((u) => u.trim())
      .filter(Boolean);
    createProject.mutate({
      name,
      domain,
      seedUrls: urls.length > 0 ? urls : [domain],
      config: {
        maxDepth,
        maxPages,
        crawlDelayMs,
        respectRobotsTxt,
        includePatterns: [],
        excludePatterns: [],
      },
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0"
        style={{ background: "rgba(0,0,0,0.4)" }}
        onClick={onClose}
      />
      <div
        className="relative z-10 w-full max-w-lg rounded-lg border p-6 shadow-xl"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <h2
          className="text-xl font-bold mb-4"
          style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}
        >
          New Project
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
              Project Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="My Website"
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--ink)" }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
              Domain
            </label>
            <input
              type="url"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              required
              placeholder="https://example.com"
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--ink)", fontFamily: "var(--font-mono)" }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
              Seed URLs <span style={{ color: "var(--fog)" }}>(one per line, optional)</span>
            </label>
            <textarea
              value={seedUrls}
              onChange={(e) => setSeedUrls(e.target.value)}
              rows={3}
              placeholder="https://example.com/sitemap.xml"
              className="w-full rounded-md border px-3 py-2 text-sm font-mono"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--ink)", fontFamily: "var(--font-mono)" }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
                Max Depth: {maxDepth}
              </label>
              <input
                type="range"
                min={1}
                max={10}
                value={maxDepth}
                onChange={(e) => setMaxDepth(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
                Max Pages: {maxPages}
              </label>
              <input
                type="range"
                min={10}
                max={2000}
                step={10}
                value={maxPages}
                onChange={(e) => setMaxPages(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
              Crawl Delay: {crawlDelayMs}ms
            </label>
            <input
              type="range"
              min={0}
              max={5000}
              step={100}
              value={crawlDelayMs}
              onChange={(e) => setCrawlDelayMs(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={respectRobotsTxt}
              onChange={(e) => setRespectRobotsTxt(e.target.checked)}
              className="rounded"
            />
            <span className="text-sm" style={{ color: "var(--ink)" }}>
              Respect robots.txt
            </span>
          </label>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-md border py-2 text-sm"
              style={{ borderColor: "var(--border)", color: "var(--fog)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createProject.isPending}
              className="flex-1 rounded-md py-2 text-sm font-medium disabled:opacity-50"
              style={{ background: "var(--gold)", color: "var(--ink)" }}
            >
              {createProject.isPending ? "Creating..." : "Create Project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
