"use client";

const LEGEND_ITEMS = [
  { shape: "circle", color: "#c9a84c", label: "2xx — Town" },
  { shape: "diamond", color: "#00b4d8", label: "3xx — Wormhole" },
  { shape: "x", color: "#7b1c1c", label: "404 — Sinkhole" },
  { shape: "star", color: "#ef4444", label: "5xx — Storm Zone" },
  { shape: "dash", color: "#9ca3af", label: "Uncrawled" },
];

export function MapLegend() {
  return (
    <div
      className="absolute bottom-4 left-4 z-10 rounded-lg border p-3 shadow-md"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}
    >
      <h3
        className="text-xs font-semibold uppercase mb-2"
        style={{ color: "var(--fog)", letterSpacing: "0.05em" }}
      >
        Legend
      </h3>
      <div className="space-y-1.5">
        {LEGEND_ITEMS.map(({ shape, color, label }) => (
          <div key={label} className="flex items-center gap-2">
            <LegendIcon shape={shape} color={color} />
            <span className="text-xs" style={{ color: "var(--ink)" }}>
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LegendIcon({ shape, color }: { shape: string; color: string }) {
  return (
    <svg width="16" height="16" viewBox="-8 -8 16 16">
      {shape === "circle" && <circle r="5" fill={color} />}
      {shape === "diamond" && (
        <polygon points="0,-6 6,0 0,6 -6,0" fill={color} />
      )}
      {shape === "x" && (
        <g stroke={color} strokeWidth="2.5">
          <line x1="-4" y1="-4" x2="4" y2="4" />
          <line x1="4" y1="-4" x2="-4" y2="4" />
        </g>
      )}
      {shape === "star" && (
        <polygon
          points="0,-6 1.5,-2 5,-2 2.5,1 3.5,5 0,2.5 -3.5,5 -2.5,1 -5,-2 -1.5,-2"
          fill={color}
        />
      )}
      {shape === "dash" && (
        <circle r="5" fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="3 2" />
      )}
    </svg>
  );
}
