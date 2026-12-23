"use client";

import { useState } from "react";
import { ExternalLink, Users } from "lucide-react";
import type { SocialEdge, SocialNode, SpeciesRecord } from "@/types/birds";

interface SocialNetworkChartProps {
  nodes: SocialNode[];
  edges: SocialEdge[];
  totalBuckets: number;
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

export function SocialNetworkChart({
  nodes,
  edges,
  totalBuckets,
  speciesMap,
  onSelectSpecies,
}: SocialNetworkChartProps) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  // Deterministic circular layout arranged nicely by cluster
  const preferredOrder = [
    "Bald Eagle",
    "Red-tailed Hawk",
    "Chestnut-backed Chickadee",
    "Golden-crowned Kinglet",
    "Ruby-crowned Kinglet",
    "Black-capped Chickadee",
    "Bushtit",
    "Dark-eyed Junco",
    "Red-breasted Nuthatch",
    "Pine Siskin",
    "Pacific-slope Flycatcher",
    "Orange-crowned Warbler",
  ];

  const orderedNodes = [...nodes].sort((a, b) => {
    const ia = preferredOrder.indexOf(a.name);
    const ib = preferredOrder.indexOf(b.name);
    if (ia === -1 && ib === -1) return b.detections - a.detections;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const cx = 370;
  const cy = 230;
  const radius = 148;

  const posMap = new Map<string, { x: number; y: number; angle: number }>();
  orderedNodes.forEach((node, idx) => {
    const angle = (idx / Math.max(orderedNodes.length, 1)) * Math.PI * 2 - Math.PI / 2;
    posMap.set(node.name, {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      angle,
    });
  });

  const maxLift = Math.max(...edges.map((e) => e.lift), 1);

  const visibleEdges = selectedNode
    ? edges.filter((e) => e.source === selectedNode || e.target === selectedNode)
    : edges;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-start">
      {/* Interactive Network SVG */}
      <figure className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="birds-display text-2xl font-semibold text-[#0A222E]">
              Mixed-Flock Co-Occurrence Graph
            </h3>
            <p className="text-xs text-[#45606C]">
              Click any bird to highlight its companions (measured across {totalBuckets.toLocaleString()} high-confidence 5-minute windows).
            </p>
          </div>
          {selectedNode && (
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="rounded-full border border-[#C8DCDD] bg-[#E6F0F1] px-3 py-1 text-xs font-semibold text-[#0A222E] hover:bg-[#D5E6E8]"
            >
              Show all connections
            </button>
          )}
        </div>

        <svg
          viewBox="0 0 740 460"
          role="img"
          aria-label="Co-occurrence network graph showing Chestnut-backed Chickadee at the center of a mixed foraging flock connected to Bushtit, Black-capped Chickadee, Golden-crowned Kinglet, Ruby-crowned Kinglet, and Dark-eyed Junco, plus pairs like Orange-crowned Warbler with Pacific-slope Flycatcher and Pine Siskin with Red-breasted Nuthatch."
          className="h-auto w-full"
        >
          {/* Connection arcs */}
          {edges.map((e, eIdx) => {
            const p1 = posMap.get(e.source);
            const p2 = posMap.get(e.target);
            if (!p1 || !p2) return null;
            const isHighlighted =
              !selectedNode || e.source === selectedNode || e.target === selectedNode;
            const strokeW = 1.8 + (e.lift / maxLift) * 5.2;
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            const qx = mx + (cx - mx) * 0.28;
            const qy = my + (cy - my) * 0.28;
            const isSpring = e.tag.includes("Spring");
            // Stagger label position along Bezier curve so adjacent lift badges don't stack
            const t = eIdx % 2 === 0 ? 0.42 : 0.58;
            const omt = 1 - t;
            const lx = omt * omt * p1.x + 2 * omt * t * qx + t * t * p2.x;
            const ly = omt * omt * p1.y + 2 * omt * t * qy + t * t * p2.y;

            return (
              <g key={`${e.source}-${e.target}`}>
                <path
                  d={`M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`}
                  fill="none"
                  stroke={isSpring ? "#D4664A" : "#2A8C78"}
                  strokeWidth={strokeW}
                  strokeLinecap="round"
                  opacity={isHighlighted ? 0.75 : 0.12}
                />
                {isHighlighted && (
                  <text
                    x={lx.toFixed(1)}
                    y={ly.toFixed(1)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    paintOrder="stroke"
                    stroke="#FFFFFF"
                    strokeWidth={4.5}
                    strokeLinejoin="round"
                    className="birds-mono fill-[#0A222E] text-[10.5px] font-bold"
                  >
                    {e.lift}×
                  </text>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {orderedNodes.map((node) => {
            const pos = posMap.get(node.name);
            if (!pos) return null;
            const isSelected = selectedNode === node.name;
            const isConnected =
              !selectedNode ||
              isSelected ||
              edges.some(
                (e) =>
                  (e.source === selectedNode && e.target === node.name) ||
                  (e.target === selectedNode && e.source === node.name)
              );

            const cosA = Math.cos(pos.angle);
            const sinA = Math.sin(pos.angle);
            const isTopOrBottom = Math.abs(cosA) < 0.2;
            const labelX = pos.x + cosA * 28;
            const labelY = pos.y + sinA * (isTopOrBottom ? 30 : 24);

            return (
              <g
                key={node.name}
                className="cursor-pointer"
                onClick={() =>
                  setSelectedNode((prev) => (prev === node.name ? null : node.name))
                }
                opacity={isConnected ? 1 : 0.28}
              >
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 19 : 15.5}
                  fill={isSelected ? "#D4664A" : "#0F3545"}
                  stroke="#F1F6F5"
                  strokeWidth={2.5}
                />
                <text
                  x={pos.x}
                  y={pos.y + 3.5}
                  textAnchor="middle"
                  className="birds-mono fill-white text-[9.5px] font-bold"
                >
                  {node.name
                    .split(/[\s-]+/)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")}
                </text>
                <text
                  x={labelX}
                  y={labelY + 3.5}
                  textAnchor={isTopOrBottom ? "middle" : cosA >= 0 ? "start" : "end"}
                  className="fill-[#0A222E] text-[12px] font-semibold"
                >
                  {node.name}
                </text>
              </g>
            );
          })}
        </svg>

        <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#DFECEC] pt-3 text-xs text-[#45606C]">
          <span>Line thickness = co-occurrence lift (how many times more often than chance).</span>
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2A8C78]" aria-hidden="true" />
              Mixed Flocks
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D4664A]" aria-hidden="true" />
              Spring Chorus
            </span>
          </span>
        </figcaption>
      </figure>

      {/* Flock Partnership Cards */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F3545]">
          <Users className="h-4 w-4 text-[#C78D3E]" aria-hidden="true" />
          Strongest Shoreline Partnerships ({visibleEdges.length})
        </div>

        {visibleEdges.map((edge) => {
          const spA = speciesMap.get(edge.source);
          const spB = speciesMap.get(edge.target);
          return (
            <div
              key={`${edge.source}-${edge.target}`}
              className="rounded-xl border border-[#C8DCDD] bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {/* Overlapping pair avatars */}
                  <div className="flex -space-x-2">
                    {[spA, spB].map(
                      (sp) =>
                        sp && (
                          <button
                            key={sp.name}
                            type="button"
                            onClick={() => onSelectSpecies(sp.name)}
                            className="h-10 w-10 overflow-hidden rounded-full border-2 border-white bg-[#E6F0F1] shadow-sm"
                          >
                            <img
                              src={sp.thumbUrl || sp.imageUrl}
                              alt={sp.name}
                              loading="lazy"
                              width={40}
                              height={40}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        )
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0A222E]">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(edge.source)}
                        className="hover:text-[#D4664A] hover:underline"
                      >
                        {edge.source}
                      </button>{" "}
                      <span className="text-[#D4664A]">+</span>{" "}
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(edge.target)}
                        className="hover:text-[#D4664A] hover:underline"
                      >
                        {edge.target}
                      </button>
                    </div>
                    <div className="text-[11px] font-medium text-[#45606C]">
                      {edge.tag} · {edge.sharedWindows.toLocaleString()} shared 5-min windows
                    </div>
                  </div>
                </div>

                <span className="birds-mono shrink-0 rounded-full bg-[#E6F0F1] px-2.5 py-1 text-xs font-bold text-[#0F3545]">
                  {edge.lift}× chance
                </span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#36525E]">{edge.blurb}</p>

              <div className="mt-2.5 flex flex-wrap gap-3 text-[11px]">
                {spA?.ebirdUrl && (
                  <a
                    href={spA.ebirdUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-[#1C6573] hover:underline"
                  >
                    {spA.name} on eBird
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                )}
                {spB?.ebirdUrl && (
                  <a
                    href={spB.ebirdUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-[#1C6573] hover:underline"
                  >
                    {spB.name} on eBird
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
