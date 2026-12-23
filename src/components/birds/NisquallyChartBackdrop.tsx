"use client";

import { useId } from "react";
import nisquallyMap from "@/data/nisqually-map.json";

interface NisquallyChartBackdropProps {
  variant: "hero" | "waterline" | "night-radar";
  className?: string;
}

const HERO_ISLANDS = new Set(["Anderson Island", "McNeil Island", "Ketron Island"]);

function islandSymbolId(name: string): string {
  return `nr-map-island-${name.toLowerCase().replace(/\s+island$/, "")}`;
}

export function NisquallyMapSpriteDefs() {
  const primaryIslands = nisquallyMap.islands.filter((isl) => HERO_ISLANDS.has(isl.name));
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      style={{
        position: "absolute",
        width: 0,
        height: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <defs>
        {/* Unioned water polygons (each rendered as its own evenodd path to avoid XOR holes) */}
        <g id="nr-map-water">
          {nisquallyMap.waterFillPaths.map((d, idx) => (
            <path key={idx} fillRule="evenodd" d={d} />
          ))}
        </g>

        {/* Interior shoreline stroke */}
        <path id="nr-map-shoreline" d={nisquallyMap.shorelineStrokePath} />

        {/* Individual primary islands for selective halos/highlights */}
        {primaryIslands.map((isl) => (
          <path key={isl.name} id={islandSymbolId(isl.name)} d={isl.d} />
        ))}

        {/* Grouped primary Nisqually Reach islands */}
        <g id="nr-map-islands">
          {primaryIslands.map((isl) => (
            <path key={isl.name} d={isl.d} />
          ))}
        </g>
      </defs>
    </svg>
  );
}

export function NisquallyChartBackdrop({
  variant,
  className = "",
}: NisquallyChartBackdropProps) {
  const uid = useId().replace(/:/g, "");
  const waterGradId = `nr-water-grad-${uid}`;
  const gridId = `nr-grid-${uid}`;
  const landColor =
    variant === "hero" ? "#132F39" : variant === "night-radar" ? "#061119" : "#F1F6F5";
  const primaryIslands = nisquallyMap.islands.filter((isl) => HERO_ISLANDS.has(isl.name));
  const parallaxFactor = variant === "hero" ? "0.14" : variant === "night-radar" ? "0.09" : "0.07";

  return (
    <div
      className={`pointer-events-none absolute -inset-y-14 inset-x-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox={nisquallyMap.viewBox}
        preserveAspectRatio="xMidYMid slice"
        data-parallax={parallaxFactor}
        className="map-parallax h-full w-full"
      >
        <defs>
          <pattern id={gridId} width="120" height="120" patternUnits="userSpaceOnUse">
            <path
              d="M 120 0 L 0 0 0 120"
              fill="none"
              stroke={variant === "waterline" ? "#4B8694" : "#7AB3BA"}
              strokeWidth="0.7"
              opacity={variant === "waterline" ? "0.14" : "0.18"}
            />
          </pattern>

          {variant === "hero" && (
            <linearGradient id={waterGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0C2E3C" />
              <stop offset="55%" stopColor="#144454" />
              <stop offset="100%" stopColor="#0D313F" />
            </linearGradient>
          )}
          {variant === "night-radar" && (
            <linearGradient id={waterGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#091B26" />
              <stop offset="50%" stopColor="#0E2736" />
              <stop offset="100%" stopColor="#081620" />
            </linearGradient>
          )}
        </defs>

        {/* Land base */}
        <rect width="1200" height="810" fill={landColor} />

        {/* Unioned water polygons via shared sprite */}
        <use
          href="#nr-map-water"
          fill={variant === "waterline" ? "#5A9AA6" : `url(#${waterGradId})`}
          opacity={variant === "waterline" ? 0.08 : 1}
        />

        {/* Explicit solid landmass fills for primary Nisqually Reach islands */}
        <use href="#nr-map-islands" fill={landColor} />

        {/* Lat/lon nautical grid */}
        <rect width="1200" height="810" fill={`url(#${gridId})`} />

        {variant === "hero" && (
          <>
            {/* Concentric bathymetric contour echoes around primary islands */}
            {primaryIslands.map((isl) => {
              const symHref = `#${islandSymbolId(isl.name)}`;
              return (
                <g key={`halo-${isl.name}`} fill="none" stroke="#7AB3BA" strokeLinejoin="round">
                  <use
                    href={symHref}
                    strokeWidth={isl.name === "Anderson Island" ? 20 : 14}
                    opacity={0.1}
                  />
                  <use href={symHref} strokeWidth={8} opacity={0.16} />
                </g>
              );
            })}

            {/* Interior shoreline stroke */}
            <use
              href="#nr-map-shoreline"
              fill="none"
              stroke="#7AB3BA"
              strokeWidth="1.6"
              opacity="0.62"
            />

            {/* Dashed Kelp-Brass rhumb lines radiating from Reach center */}
            <g stroke="#C78D3E" strokeWidth="0.95" strokeDasharray="5 7" opacity="0.28">
              <line x1="600" y1="592" x2="1140" y2="110" />
              <line x1="600" y1="592" x2="120" y2="170" />
              <line x1="600" y1="592" x2="1190" y2="620" />
              <line x1="600" y1="592" x2="20" y2="650" />
            </g>

            {/* Drifting brass compass rose */}
            <g className="nr-compass-drift" transform="translate(1030, 625)" opacity="0.72">
              <circle r="72" fill="none" stroke="#C78D3E" strokeWidth="1.3" />
              <circle r="54" fill="none" stroke="#7AB3BA" strokeWidth="0.9" strokeDasharray="3 4" />
              <path
                d="M0,-64 L7,-8 L64,0 L7,8 L0,64 L-7,8 L-64,0 L-7,-8 Z"
                fill="#C78D3E"
                fillOpacity="0.34"
                stroke="#C78D3E"
                strokeWidth="1.1"
              />
              <text
                x="0"
                y="-79"
                textAnchor="middle"
                fill="#EFF5F4"
                fontSize="14"
                fontWeight="700"
                className="birds-mono"
              >
                N
              </text>
            </g>

            {/* Public regional landmarks only (no home pin) */}
            <g className="birds-mono" fill="#D5ECEE" opacity="0.78">
              <text x="635" y="368" textAnchor="middle" fontSize="14" fontWeight="600" letterSpacing="2">
                ANDERSON IS.
              </text>
              <text x="726" y="102" textAnchor="middle" fontSize="14" fontWeight="600" letterSpacing="2">
                MCNEIL IS.
              </text>
              <text x="900" y="372" textAnchor="start" fontSize="12" letterSpacing="1.5">
                KETRON IS.
              </text>
              <text x="235" y="255" textAnchor="end" fontSize="12" letterSpacing="1.5">
                JOHNSON PT.
              </text>
              <text x="415" y="314" textAnchor="end" fontSize="12" letterSpacing="1">
                DEVILS HEAD
              </text>
              <text
                x="615"
                y="610"
                textAnchor="middle"
                fill="#C78D3E"
                fontSize="16"
                fontWeight="700"
                letterSpacing="3.5"
              >
                NISQUALLY REACH
              </text>
              <text
                x="645"
                y="744"
                textAnchor="middle"
                fill="#7AB3BA"
                fontSize="13"
                letterSpacing="2"
              >
                NISQUALLY DELTA
              </text>
            </g>

            {/* Coordinate ticks */}
            <g className="birds-mono" fill="#7AB3BA" fontSize="12" opacity="0.65">
              <text x="28" y="88">47°13′N · 122°53′W</text>
              <text x="1172" y="756" textAnchor="end">
                SOUTH PUGET SOUND · REF. NO. PUC-20014
              </text>
            </g>
          </>
        )}

        {variant === "waterline" && (
          <>
            <use
              href="#nr-map-islands"
              fill="none"
              stroke="#5A9AA6"
              strokeWidth="12"
              strokeLinejoin="round"
              opacity="0.08"
            />
            <use
              href="#nr-map-shoreline"
              fill="none"
              stroke="#4B8694"
              strokeWidth="1.25"
              opacity="0.22"
            />
            <g stroke="#C78D3E" strokeWidth="0.8" strokeDasharray="6 9" opacity="0.22">
              <line x1="600" y1="592" x2="1180" y2="140" />
              <line x1="600" y1="592" x2="60" y2="180" />
            </g>
          </>
        )}

        {variant === "night-radar" && (
          <>
            {/* Pulsing acoustic tide/radar rings centered over Nisqually Reach */}
            <g transform="translate(615, 565)">
              <circle className="nr-tide-ring" r="76" fill="none" stroke="#7AB3BA" strokeWidth="1.6" opacity="0.6" />
              <circle className="nr-tide-ring" r="76" fill="none" stroke="#C78D3E" strokeWidth="1.3" opacity="0.5" />
              <circle className="nr-tide-ring" r="76" fill="none" stroke="#3FA88C" strokeWidth="1.1" opacity="0.45" />
              <circle r="48" fill="none" stroke="#7AB3BA" strokeWidth="0.9" strokeDasharray="3 6" opacity="0.35" />
            </g>

            {primaryIslands.map((isl) => (
              <use
                key={`nr-${isl.name}`}
                href={`#${islandSymbolId(isl.name)}`}
                fill="none"
                stroke={isl.name === "Ketron Island" ? "#C78D3E" : "#7AB3BA"}
                strokeWidth="1.5"
                opacity="0.42"
              />
            ))}

            <use
              href="#nr-map-shoreline"
              fill="none"
              stroke="#7AB3BA"
              strokeWidth="1.1"
              opacity="0.30"
            />
          </>
        )}
      </svg>
    </div>
  );
}
