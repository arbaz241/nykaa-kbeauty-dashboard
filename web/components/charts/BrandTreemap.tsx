"use client";

import { ResponsiveContainer, Tooltip, Treemap } from "recharts";

/** Brands as tiles sized by their part of a whole (v6, owner 1 Dec 2026: "more graphics"). The highlighted brand is in
 *  rose so it can be found at once; the rest step from deep to light forest by size. Loaded lazily (see Lazy.tsx). */

export type TreeDatum = { name: string; size: number; label: string; tip?: string; mark?: boolean; [k: string]: unknown };

const SHADES = ["#0f5a42", "#1d6b52", "#2c7a60", "#3f8a70", "#579b82", "#72ad96", "#8fbfab", "#acd0c0", "#c7e0d4"];

// Recharts hands each tile its box plus the datum's own fields
function Tile(p: { x?: number; y?: number; width?: number; height?: number; index?: number; depth?: number; name?: string; label?: string; mark?: boolean }) {
  const { x = 0, y = 0, width: w = 0, height: h = 0, index = 0, depth = 1, name = "", label = "", mark } = p;
  if (depth !== 1) return null;
  const fill = mark ? "#e0457f" : SHADES[Math.min(SHADES.length - 1, index)];
  const light = !mark && index >= 6;
  const fits = w > 64 && h > 34; const big = w > 120 && h > 60; const cw = big ? 8.6 : 7.4; // rough width of one letter
  return (
    <g>
      <rect x={x + 1.5} y={y + 1.5} width={Math.max(0, w - 3)} height={Math.max(0, h - 3)} rx={8} fill={fill} />
      {fits && <text x={x + 10} y={y + (big ? 24 : 20)} fill={light ? "#0b2a20" : "#fff"} fontSize={big ? 14 : 12} fontWeight={600}>{name.length * cw > w - 16 ? `${name.slice(0, Math.max(3, Math.floor((w - 22) / cw)))}…` : name}</text>}
      {fits && <text x={x + 10} y={y + (big ? 44 : 34)} fill={light ? "#0b2a20" : "#fff"} fillOpacity={0.8} fontSize={big ? 13 : 11}>{label}</text>}
    </g>
  );
}

export default function BrandTreemap({ data, height = 300 }: { data: TreeDatum[]; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <Treemap data={data} dataKey="size" nameKey="name" aspectRatio={1.6} isAnimationActive animationDuration={600} content={<Tile />}>
          <Tooltip content={({ active, payload }) => {
            const d = active && (payload?.[0]?.payload as TreeDatum | undefined);
            return d ? (
              <div className="rounded-lg bg-surface px-3 py-2 text-[12.5px] shadow-lift ring-1 ring-line">
                <div className="font-medium text-ink">{d.name}</div>
                <div className="tabular text-ink-2">{d.label}</div>
                {d.tip && <div className="mt-0.5 text-muted">{d.tip}</div>}
              </div>
            ) : null;
          }} />
        </Treemap>
      </ResponsiveContainer>
    </div>
  );
}
