export default function DashboardLoading() {
  return (
    <div className="p-8">
      <div className="h-8 w-48 rounded-md animate-pulse mb-6" style={{ background: "var(--muted)" }} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-lg border p-6 animate-pulse" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <div className="h-5 w-32 rounded mb-3" style={{ background: "var(--muted)" }} />
            <div className="h-4 w-48 rounded mb-2" style={{ background: "var(--muted)" }} />
            <div className="h-4 w-24 rounded" style={{ background: "var(--muted)" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
