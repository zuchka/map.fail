"use client";
import { useEffect, useState } from "react";

export interface RunStats {
  pages?: number;
  broken?: number;
  redirects?: number;
  errors?: number;
}

export function useRunProgress(runId: string, isRunning: boolean) {
  const [stats, setStats] = useState<RunStats | null>(null);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    const es = new EventSource(`/api/runs/${runId}/progress`);
    es.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data);
        if (event.type === "progress") setStats(event.stats);
        if (event.type === "complete") {
          setIsDone(true);
          es.close();
        }
      } catch {}
    };
    es.onerror = () => es.close();
    return () => es.close();
  }, [runId, isRunning]);

  return { stats, isDone };
}
