import type { GraphNode, GraphEdge } from "./simulation";
import { nodeRadius } from "./simulation";

export interface Transform {
  x: number;
  y: number;
  k: number;
}

function getNodeColor(statusCode: number | null): string {
  if (!statusCode) return "#9ca3af"; // grey - uncrawled
  if (statusCode >= 500) return "#ef4444"; // storm red
  if (statusCode === 404) return "#7b1c1c"; // sinkhole dark red
  if (statusCode >= 400) return "#f97316"; // other 4xx orange
  if (statusCode >= 300) return "#00b4d8"; // wormhole cyan
  return "#c9a84c"; // 2xx gold
}

function getEdgeColor(edge: GraphEdge): string {
  return edge.isExternal ? "rgba(107,114,128,0.3)" : "rgba(201,168,76,0.3)";
}

function drawNode(ctx: CanvasRenderingContext2D, node: GraphNode, zoom: number) {
  const r = nodeRadius(node);
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  const code = node.statusCode;

  ctx.save();
  ctx.translate(x, y);

  if (!code) {
    // Dashed circle - uncrawled
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (code >= 500) {
    // Burst/star - 5xx storm zone
    ctx.beginPath();
    const spikes = 6;
    const outerR = r;
    const innerR = r * 0.5;
    for (let i = 0; i < spikes * 2; i++) {
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const radius = i % 2 === 0 ? outerR : innerR;
      if (i === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = "#ef4444";
    ctx.fill();
    // Red glow
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (code === 404) {
    // X mark - sinkhole
    ctx.strokeStyle = "#7b1c1c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.7);
    ctx.lineTo(r * 0.7, r * 0.7);
    ctx.moveTo(r * 0.7, -r * 0.7);
    ctx.lineTo(-r * 0.7, r * 0.7);
    ctx.stroke();
    // Dark pulsing circle
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(123,28,28,0.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (code >= 400) {
    // Orange circle - other 4xx
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#f97316";
    ctx.fill();
  } else if (code >= 300) {
    // Diamond - wormhole 3xx
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fillStyle = "#00b4d8";
    ctx.fill();
  } else {
    // Circle - 2xx town
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#c9a84c";
    ctx.fill();
    ctx.strokeStyle = "rgba(26,18,8,0.3)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }

  // Label at sufficient zoom
  if (zoom > 0.5) {
    const label = node.title ?? new URL(node.url).pathname.split("/").pop() ?? node.url;
    const displayLabel = label.length > 24 ? label.slice(0, 22) + "…" : label;
    ctx.font = `${Math.min(10, 8 / zoom + 4)}px var(--font-serif, serif)`;
    ctx.fillStyle = "#1a1208";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(displayLabel, 0, r + 2);
  }

  ctx.restore();
}

function drawEdge(ctx: CanvasRenderingContext2D, edge: GraphEdge) {
  const source = edge.source as GraphNode;
  const target = edge.target as GraphNode;
  if (!source?.x || !target?.x) return;

  ctx.beginPath();
  ctx.moveTo(source.x, source.y ?? 0);
  ctx.lineTo(target.x ?? 0, target.y ?? 0);
  ctx.strokeStyle = getEdgeColor(edge);
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  nodes: GraphNode[],
  edges: GraphEdge[],
  transform: Transform,
  highlightId?: string | null
) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.translate(transform.x, transform.y);
  ctx.scale(transform.k, transform.k);

  // Draw edges first (behind nodes)
  for (const edge of edges) {
    drawEdge(ctx, edge);
  }

  // Draw nodes
  for (const node of nodes) {
    drawNode(ctx, node, transform.k);
  }

  // Highlight ring for selected/searched node
  if (highlightId) {
    const node = nodes.find((n) => n.id === highlightId);
    if (node) {
      const r = nodeRadius(node);
      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, r + 4, 0, Math.PI * 2);
      ctx.strokeStyle = "#c9a84c";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  ctx.restore();
}
