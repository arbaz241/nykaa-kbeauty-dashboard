"use client";

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Recharts bar chart in the site's look (v6, owner 30 Nov 2026: "more graphics and depth"): one series, the last bar
 *  in full forest and earlier ones lighter, value labels on top, a quiet tooltip. Loaded lazily (see Lazy.tsx) so pages
 *  without charts never download Recharts. */

export interface BarDatum { key: string; label: string; value: number; top?: string; tip?: string }

export default function BarsChart({ data, height = 200, color = "#0f5a42", fmt }: { data: BarDatum[]; height?: number; color?: string; fmt: (v: number) => string }) {
  const last = data.length - 1;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 26, right: 4, bottom: 0, left: 4 }} barCategoryGap="22%">
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--color-line-2)" }} tick={{ fontSize: 12, fill: "var(--color-muted)" }} interval={0} />
          <YAxis hide domain={[0, "dataMax"]} />
          <Tooltip cursor={{ fill: "rgba(15,90,66,0.06)" }} content={({ active, payload }) => {
            const d = active && payload?.[0]?.payload as BarDatum | undefined;
            return d ? (
              <div className="rounded-lg bg-surface px-3 py-2 text-[12.5px] shadow-lift ring-1 ring-line">
                <div className="font-medium text-ink">{d.label}</div>
                <div className="tabular text-ink-2">{fmt(d.value)}</div>
                {d.tip && <div className="mt-0.5 text-muted">{d.tip}</div>}
              </div>
            ) : null;
          }} />
          <Bar dataKey="value" radius={[6, 6, 2, 2]} animationDuration={700} animationEasing="ease-out">
            {data.map((d, i) => <Cell key={d.key} fill={color} fillOpacity={i === last ? 1 : 0.32 + (0.4 * i) / Math.max(1, last)} />)}
            <LabelList dataKey="value" position="top" offset={8} formatter={(v: unknown) => data.find((d) => d.value === v)?.top ?? ""} style={{ fontSize: 12, fontWeight: 600, fill: "#0b1310" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
