"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Several brands over the same months (v6, owner 1 Dec 2026: "more graphics"): one line per brand in its slot colour,
 *  the anchor drawn thicker; a shared tooltip lists every brand for the month pointed at. Loaded lazily (Lazy.tsx). */

export interface LineSeries { key: string; label: string; color: string; values: (number | null)[]; bold?: boolean }

export default function LinesChart({ months, series, height = 260, fmt }: { months: string[]; series: LineSeries[]; height?: number; fmt: (v: number) => string }) {
  const data = months.map((m, i) => Object.fromEntries([["m", m], ...series.map((s) => [s.key, s.values[i] ?? null])]));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: "var(--color-muted)" }} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tickLine={false} axisLine={false} width={44} tick={{ fontSize: 11.5, fill: "var(--color-muted)" }} tickFormatter={(v: number) => fmt(v)} />
          <Tooltip cursor={{ stroke: "var(--color-line-2)" }} content={({ active, payload, label }) => active && payload?.length ? (
            <div className="rounded-lg bg-surface px-3 py-2 text-[12.5px] shadow-lift ring-1 ring-line">
              <div className="mb-1 font-medium text-ink">{label}</div>
              {[...payload].sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0)).map((p) => (
                <div key={String(p.dataKey)} className="flex items-center gap-2 tabular text-ink-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                  <span className="min-w-0 flex-1">{series.find((s) => s.key === p.dataKey)?.label}</span>
                  <b className="font-semibold text-ink">{p.value == null ? "–" : fmt(Number(p.value))}</b>
                </div>
              ))}
            </div>
          ) : null} />
          {series.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={s.bold ? 3.2 : 1.8} dot={false}
              activeDot={{ r: s.bold ? 5 : 4, strokeWidth: 0 }} connectNulls animationDuration={800} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
