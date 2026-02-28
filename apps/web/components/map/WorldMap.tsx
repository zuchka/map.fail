"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import * as d3 from "d3";
import { createSimulation, nodeRadius } from "./simulation";
import type { GraphNode, GraphEdge } from "./simulation";
import { drawFrame } from "./renderer";
import type { Transform } from "./renderer";
import { SvgOverlay } from "./SvgOverlay";
import { FilterPanel, createDefaultFilters, filterNodes } from "./FilterPanel";
import { MapSearch } from "./MapSearch";
import { MapLegend } from "./MapLegend";
import { useRunProgress } from "./useRunProgress";

interface WorldMapProps {
  runId: string;
  isRunning?: boolean;
  onNodeSelect: (node: GraphNode | null) => void;
  readOnly?: boolean;
}

export function WorldMap({ runId, isRunning = false, onNodeSelect, readOnly = false }: WorldMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<d3.Simulation<GraphNode, GraphEdge> | null>(null);
  const transformRef = useRef<Transform>({ x: 0, y: 0, k: 1 });
  const rafRef = useRef<number | null>(null);
  const nodesRef = useRef<GraphNode[]>([]);
  const edgesRef = useRef<GraphEdge[]>([]);

  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] } | null>(null);
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, k: 1 });
  const [filters, setFilters] = useState(createDefaultFilters(10));
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  const { isDone } = useRunProgress(runId, isRunning);

  // Load graph data
  useEffect(() => {
    fetch(`/api/runs/${runId}/graph`)
      .then((r) => r.json())
      .then((data) => setGraphData(data));
  }, [runId]);

  // Reload when crawl completes
  useEffect(() => {
    if (isDone) {
      fetch(`/api/runs/${runId}/graph`)
        .then((r) => r.json())
        .then((data) => {
          setGraphData(data);
          if (simRef.current) simRef.current.alpha(0.3).restart();
        });
    }
  }, [isDone, runId]);

  // Measure container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setDimensions({ width, height });
      const canvas = canvasRef.current;
      if (canvas) { canvas.width = width; canvas.height = height; }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Init D3 simulation
  useEffect(() => {
    if (!graphData) return;
    const nodes: GraphNode[] = graphData.nodes.map((n: any) => ({ ...n }));
    const edges: GraphEdge[] = graphData.edges.map((e: any) => ({
      ...e,
      source: e.fromUrl,
      target: e.toUrl,
    }));
    nodesRef.current = nodes;
    edgesRef.current = edges;

    // Fix source/target to use node ids
    const nodeById = new Map(nodes.map((n) => [n.url, n]));
    const linkedEdges = edges.map((e) => ({
      ...e,
      source: nodeById.get(e.fromUrl)?.id ?? e.fromUrl,
      target: nodeById.get(e.toUrl)?.id ?? e.toUrl,
    })) as GraphEdge[];

    // Center initial positions
    const cx = dimensions.width / 2;
    const cy = dimensions.height / 2;
    nodes.forEach((n) => {
      if (n.x === undefined) n.x = cx + (Math.random() - 0.5) * 200;
      if (n.y === undefined) n.y = cy + (Math.random() - 0.5) * 200;
    });

    simRef.current?.stop();
    const { sim } = createSimulation(nodes, linkedEdges);
    simRef.current = sim;

    // Set initial transform to center
    transformRef.current = { x: cx, y: cy, k: 1 };
    setTransform({ x: cx, y: cy, k: 1 });

    // Animation loop
    function tick() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const { filteredNodes, filteredEdges } = filterNodes(
        nodesRef.current,
        edgesRef.current,
        filters
      );
      drawFrame(ctx, filteredNodes, filteredEdges, transformRef.current, highlightId);
    }

    sim.on("tick", tick);

    return () => {
      sim.stop();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [graphData, dimensions]);

  // Zoom behavior
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const zoom = d3
      .zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.05, 12])
      .on("zoom", (event) => {
        const { x, y, k } = event.transform;
        transformRef.current = { x, y, k };
        setTransform({ x, y, k });
        // Immediate canvas redraw
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const { filteredNodes, filteredEdges } = filterNodes(
            nodesRef.current,
            edgesRef.current,
            filters
          );
          drawFrame(ctx, filteredNodes, filteredEdges, { x, y, k }, highlightId);
        }
      });
    d3.select(canvas).call(zoom);
    return () => { d3.select(canvas).on(".zoom", null); };
  }, [filters, highlightId]);

  // Canvas click for node selection
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    function handleClick(e: MouseEvent) {
      const t = transformRef.current;
      const wx = (e.offsetX - t.x) / t.k;
      const wy = (e.offsetY - t.y) / t.k;
      const hit = nodesRef.current.find(
        (n) => Math.hypot((n.x ?? 0) - wx, (n.y ?? 0) - wy) < nodeRadius(n) + 4
      );
      onNodeSelect(hit ?? null);
    }
    canvas.addEventListener("click", handleClick);
    return () => canvas.removeEventListener("click", handleClick);
  }, [onNodeSelect]);

  // Redraw on filter change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { filteredNodes, filteredEdges } = filterNodes(
      nodesRef.current,
      edgesRef.current,
      filters
    );
    drawFrame(ctx, filteredNodes, filteredEdges, transformRef.current, highlightId);
  }, [filters, highlightId]);

  function handleSearchSelect(node: GraphNode) {
    setHighlightId(node.id);
    // Pan to node
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cx = dimensions.width / 2;
    const cy = dimensions.height / 2;
    const newTransform = {
      x: cx - (node.x ?? 0) * transformRef.current.k,
      y: cy - (node.y ?? 0) * transformRef.current.k,
      k: transformRef.current.k,
    };
    transformRef.current = newTransform;
    setTransform(newTransform);
    onNodeSelect(node);
  }

  const maxDepth = Math.max(0, ...nodesRef.current.map((n) => n.depth));
  const { filteredNodes } = filterNodes(nodesRef.current, edgesRef.current, filters);

  return (
    <div ref={containerRef} className="relative w-full h-full map-bg">
      {/* Canvas layer — nodes + edges */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0"
        width={dimensions.width}
        height={dimensions.height}
        style={{ cursor: "grab" }}
      />
      {/* SVG layer — hulls + effects */}
      <SvgOverlay
        nodes={filteredNodes}
        transform={transform}
        width={dimensions.width}
        height={dimensions.height}
      />
      {/* UI overlays */}
      {!readOnly && (
        <FilterPanel
          filters={filters}
          onChange={setFilters}
          maxDepthAvailable={maxDepth}
        />
      )}
      {!readOnly && graphData && (
        <MapSearch nodes={graphData.nodes as GraphNode[]} onSelect={handleSearchSelect} />
      )}
      <MapLegend />
      {/* Loading state */}
      {!graphData && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 rounded-full border-4 border-t-transparent animate-spin mx-auto mb-4"
              style={{ borderColor: "var(--gold)", borderTopColor: "transparent" }}
            />
            <p style={{ color: "var(--fog)" }}>Loading map data…</p>
          </div>
        </div>
      )}
    </div>
  );
}
