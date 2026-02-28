"use client";
import { useMemo } from "react";
import * as d3 from "d3";
import type { GraphNode } from "./simulation";
import { getPathPrefix } from "./simulation";

interface SvgOverlayProps {
  nodes: GraphNode[];
  transform: { x: number; y: number; k: number };
  width: number;
  height: number;
}

const CONTINENT_COLORS = [
  "rgba(201,168,76,0.08)",
  "rgba(0,180,216,0.06)",
  "rgba(239,68,68,0.06)",
  "rgba(34,197,94,0.06)",
  "rgba(168,85,247,0.06)",
  "rgba(249,115,22,0.06)",
];

export function SvgOverlay({ nodes, transform, width, height }: SvgOverlayProps) {
  const continents = useMemo(() => {
    const groups = d3.group(nodes, (d) => getPathPrefix(d.url));
    const result: Array<{ prefix: string; hull: [number, number][] | null; color: string; colorIndex: number }> = [];
    let idx = 0;
    for (const [prefix, groupNodes] of groups) {
      if (groupNodes.length < 3) { idx++; continue; }
      const points: [number, number][] = groupNodes.map((n) => [n.x ?? 0, n.y ?? 0]);
      const hull = d3.polygonHull(points);
      result.push({ prefix, hull, color: CONTINENT_COLORS[idx % CONTINENT_COLORS.length], colorIndex: idx });
      idx++;
    }
    return result;
  }, [nodes]);

  const sinkholes = useMemo(
    () => nodes.filter((n) => n.statusCode === 404),
    [nodes]
  );

  const stormZones = useMemo(
    () => nodes.filter((n) => n.statusCode !== null && n.statusCode >= 500),
    [nodes]
  );

  function hullPath(hull: [number, number][] | null): string {
    if (!hull || hull.length < 3) return "";
    // Expand hull slightly
    const cx = hull.reduce((s, p) => s + p[0], 0) / hull.length;
    const cy = hull.reduce((s, p) => s + p[1], 0) / hull.length;
    const expanded = hull.map(([x, y]) => {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      return [x + (dx / dist) * 20, y + (dy / dist) * 20] as [number, number];
    });
    return `M ${expanded.map((p) => p.join(" ")).join(" L ")} Z`;
  }

  const txStr = `translate(${transform.x},${transform.y}) scale(${transform.k})`;

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none"
      width={width}
      height={height}
    >
      <g transform={txStr}>
        {/* Continent hulls */}
        {continents.map(({ prefix, hull, color }) => (
          <path
            key={prefix}
            d={hullPath(hull)}
            fill={color}
            stroke="rgba(26,18,8,0.15)"
            strokeWidth={1 / transform.k}
            strokeLinejoin="round"
          />
        ))}

        {/* Sinkhole pulse rings */}
        {sinkholes.map((node) => (
          <circle
            key={`sh-${node.id}`}
            cx={node.x ?? 0}
            cy={node.y ?? 0}
            r={14 / transform.k}
            fill="none"
            stroke="rgba(123,28,28,0.6)"
            strokeWidth={1.5 / transform.k}
            className="sinkhole-pulse"
          />
        ))}

        {/* Storm zone glows */}
        {stormZones.map((node) => (
          <circle
            key={`sz-${node.id}`}
            cx={node.x ?? 0}
            cy={node.y ?? 0}
            r={20 / transform.k}
            fill="rgba(239,68,68,0.15)"
            stroke="rgba(239,68,68,0.4)"
            strokeWidth={1 / transform.k}
            className="storm-glow"
          />
        ))}
      </g>
    </svg>
  );
}
