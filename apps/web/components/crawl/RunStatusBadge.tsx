const statusConfig: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: "Pending", bg: "#e8d9b8", color: "#6b7280" },
  RUNNING: { label: "Running", bg: "#dbeafe", color: "#1d4ed8" },
  COMPLETE: { label: "Complete", bg: "#dcfce7", color: "#15803d" },
  FAILED: { label: "Failed", bg: "#fee2e2", color: "#7b1c1c" },
  CANCELLED: { label: "Cancelled", bg: "#f3f4f6", color: "#6b7280" },
};

export function RunStatusBadge({ status }: { status: string }) {
  const cfg = statusConfig[status] ?? statusConfig.PENDING;
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
      style={{ background: cfg.bg, color: cfg.color }}
    >
      {cfg.label}
    </span>
  );
}
