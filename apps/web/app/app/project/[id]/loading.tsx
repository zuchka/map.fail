export default function ProjectLoading() {
  return (
    <div className="p-8">
      <div className="h-8 w-64 rounded-md animate-pulse mb-2" style={{ background: "var(--muted)" }} />
      <div className="h-4 w-48 rounded animate-pulse mb-8" style={{ background: "var(--muted)" }} />
      <div className="rounded-lg border p-6 animate-pulse mb-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <div className="h-5 w-32 rounded mb-4" style={{ background: "var(--muted)" }} />
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-4 rounded" style={{ background: "var(--muted)", width: `${60 + i * 10}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
