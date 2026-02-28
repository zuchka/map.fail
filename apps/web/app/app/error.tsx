"use client";
import { useEffect } from "react";
import Link from "next/link";

export default function AppErrorPage({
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
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="text-center">
        <div className="text-5xl mb-4">🌪️</div>
        <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}>
          Something went wrong
        </h2>
        <p className="mb-4" style={{ color: "var(--fog)" }}>
          {error.message || "An unexpected error occurred."}
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={reset}
            className="px-4 py-2 rounded-md text-sm font-medium"
            style={{ background: "var(--gold)", color: "var(--ink)" }}
          >
            Try again
          </button>
          <Link
            href="/app/dashboard"
            className="px-4 py-2 rounded-md text-sm border"
            style={{ borderColor: "var(--border)", color: "var(--fog)" }}
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
