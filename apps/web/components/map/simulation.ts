import * as d3 from "d3";

export interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  url: string;
  statusCode: number | null;
  title: string | null;
  depth: number;
  contentType: string | null;
  redirectTo: string | null;
  responseMs: number | null;
  inboundCount?: number;
}

export interface GraphEdge extends d3.SimulationLinkDatum<GraphNode> {
  id: string;
  fromUrl: string;
  toUrl: string;
  anchorText: string | null;
  isExternal: boolean;
}

export function nodeRadius(node: GraphNode): number {
  const base = 4;
  const scale = Math.sqrt(node.inboundCount ?? 1);
  return Math.min(base + scale * 2, 24);
}

export function getPathPrefix(url: string): string {
  try {
    const u = new URL(url);
    const segments = u.pathname.split("/").filter(Boolean);
    return segments[0] ?? "root";
  } catch {
    return "root";
  }
}

export function createSimulation(nodes: GraphNode[], edges: GraphEdge[]) {
  // Compute inbound counts
  const inboundMap = new Map<string, number>();
  for (const edge of edges) {
    const toId = typeof edge.target === "object" ? (edge.target as GraphNode).id : String(edge.target);
    inboundMap.set(toId, (inboundMap.get(toId) ?? 0) + 1);
  }
  for (const node of nodes) {
    node.inboundCount = inboundMap.get(node.id) ?? 0;
  }

  // Cluster centroids by path prefix
  const prefixGroups = d3.group(nodes, (d) => getPathPrefix(d.url));
  const prefixList = Array.from(prefixGroups.keys());
  const clusterAngle = (i: number) => (2 * Math.PI * i) / prefixList.length;
  const clusterRadius = 200;
  const clusterCentroids = new Map<string, { x: number; y: number }>();
  prefixList.forEach((prefix, i) => {
    clusterCentroids.set(prefix, {
      x: Math.cos(clusterAngle(i)) * clusterRadius,
      y: Math.sin(clusterAngle(i)) * clusterRadius,
    });
  });

  const sim = d3
    .forceSimulation<GraphNode>(nodes)
    .force(
      "link",
      d3
        .forceLink<GraphNode, GraphEdge>(edges)
        .id((d) => d.id)
        .distance(60)
        .strength(0.5)
    )
    .force("charge", d3.forceManyBody<GraphNode>().strength(-120))
    .force("center", d3.forceCenter(0, 0))
    .force(
      "collision",
      d3.forceCollide<GraphNode>().radius((d) => nodeRadius(d) + 4)
    )
    .force("cluster", () => {
      for (const node of nodes) {
        const prefix = getPathPrefix(node.url);
        const centroid = clusterCentroids.get(prefix);
        if (centroid) {
          node.vx = (node.vx ?? 0) + (centroid.x - (node.x ?? 0)) * 0.01;
          node.vy = (node.vy ?? 0) + (centroid.y - (node.y ?? 0)) * 0.01;
        }
      }
    })
    .alphaDecay(0.02);

  return { sim, clusterCentroids };
}
