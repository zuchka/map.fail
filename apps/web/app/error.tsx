"use client";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--parchment)" }}>
      <div className="text-center">
        <div className="text-6xl mb-4">⚡</div>
        <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}>
          Storm Zone
        </h2>
        <p className="mb-2" style={{ color: "var(--fog)" }}>
          Something went wrong on this page.
        </p>
        {process.env.NODE_ENV === "development" && (
          <p className="text-xs mb-4 font-mono" style={{ color: "var(--sinkhole)" }}>
            {error.message}
          </p>
        )}
        <button
          onClick={reset}
          className="px-6 py-2 rounded-md text-sm font-medium"
          style={{ background: "var(--gold)", color: "var(--ink)" }}
        >
          Try again
        </button>
      </div>
    </div>
  );
}
