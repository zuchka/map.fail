"use client";
import { useState, useMemo } from "react";
import Fuse from "fuse.js";
import type { GraphNode } from "./simulation";

interface MapSearchProps {
  nodes: GraphNode[];
  onSelect: (node: GraphNode) => void;
}

export function MapSearch({ nodes, onSelect }: MapSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const fuse = useMemo(
    () =>
      new Fuse(nodes, {
        keys: ["url", "title"],
        threshold: 0.3,
      }),
    [nodes]
  );

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return fuse.search(query).slice(0, 8).map((r) => r.item);
  }, [query, fuse]);

  function handleSelect(node: GraphNode) {
    onSelect(node);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="absolute top-4 right-4 z-10 w-72">
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search pages…"
        className="w-full rounded-lg border px-3 py-2 text-sm shadow-md"
        style={{
          background: "var(--card)",
          borderColor: "var(--border)",
          color: "var(--ink)",
          fontFamily: "var(--font-mono)",
        }}
      />
      {open && results.length > 0 && (
        <div
          className="mt-1 rounded-lg border shadow-lg overflow-hidden"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          {results.map((node) => (
            <button
              key={node.id}
              onMouseDown={() => handleSelect(node)}
              className="w-full text-left px-3 py-2 text-xs hover:opacity-80 transition-opacity border-b last:border-b-0"
              style={{ borderColor: "var(--border)", color: "var(--ink)" }}
            >
              <div
                className="truncate"
                style={{ fontFamily: "var(--font-mono)", color: "var(--fog)" }}
              >
                {node.url}
              </div>
              {node.title && (
                <div className="truncate font-medium">{node.title}</div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
