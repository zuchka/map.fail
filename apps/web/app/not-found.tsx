import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--parchment)" }}>
      <div className="text-center">
        <div className="text-8xl mb-4">🕳️</div>
        <h1 className="text-4xl font-bold mb-2" style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}>
          404 — Lost on the Map
        </h1>
        <p className="mb-6" style={{ color: "var(--fog)" }}>
          This territory has not been charted.
        </p>
        <Link
          href="/"
          className="px-6 py-2 rounded-md text-sm font-medium"
          style={{ background: "var(--gold)", color: "var(--ink)" }}
        >
          Return to safety
        </Link>
      </div>
    </div>
  );
}
