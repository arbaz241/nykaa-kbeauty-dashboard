"use client";

import { tr } from "@/lib/i18n";
import { CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";

/** Size against growth (v6, owner 1 Dec 2026: "more graphics"): one bubble per brand, across = how many written
 *  reviews it gets (log scale, so small and big brands both show), up = how fast they grow; the dashed line is the
 *  average for everything we follow. Loaded lazily (Lazy.tsx). */

/** y is the drawn height (an outlier is drawn at the top edge), real the true growth shown in the tooltip; lab the label
 *  drawn beside the bubble (blank for crowded ones, which keep their tooltip). */
export interface Bubble { name: string; x: number; y: number; real: number; lab: string; color: string; mark?: boolean; tip?: string }

export default function BubbleChart({ data, avg, top, height = 320, fmtX, fmtY }: { data: Bubble[]; avg: number | null; top: number; height?: number; fmtX: (v: number) => string; fmtY: (v: number) => string }) {
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2].find((x) => (top - Math.min(0, ...data.map((d) => d.y))) / x <= 6) ?? 5;
  const lo = Math.floor(Math.min(0, ...data.map((d) => d.y)) / step) * step; const hi = Math.ceil(top / step) * step;
  const yTicks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => +(lo + i * step).toFixed(2));
  const plain = data.filter((d) => !d.mark); const marked = data.filter((d) => d.mark);
  const shape = (p: { cx?: number; cy?: number; payload?: Bubble }) => (
    <circle cx={p.cx} cy={p.cy} r={p.payload?.mark ? 9 : 6.5} fill={p.payload?.color} fillOpacity={p.payload?.mark ? 1 : 0.85} stroke="#fff" strokeWidth={2} />
  );
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 14, right: 20, bottom: 18, left: 0 }}>
          <CartesianGrid stroke="var(--color-line)" />
          <XAxis type="number" dataKey="x" scale="log" domain={["dataMin", "dataMax"]} padding={{ left: 16, right: 60 }} ticks={[100, 300, 1000, 3000, 10000].filter((t) => t >= Math.min(...data.map((d) => d.x)) * 0.8 && t <= Math.max(...data.map((d) => d.x)) * 1.2)} tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: "var(--color-muted)" }} tickFormatter={fmtX}
            label={{ value: tr("reviews, last 3 months →", "최근 3개월 리뷰 →"), position: "insideBottomRight", offset: -12, fontSize: 11.5, fill: "var(--color-muted)" }} />
          <YAxis type="number" dataKey="y" domain={[lo, hi]} ticks={yTicks} allowDataOverflow tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11.5, fill: "var(--color-muted)" }} tickFormatter={fmtY} />
          <ZAxis range={[60, 60]} />
          <ReferenceLine y={0} stroke="var(--color-line-2)" />
          {avg !== null && <ReferenceLine y={avg} stroke="#0f5a42" strokeDasharray="4 4" label={{ value: tr(`all tracked ${fmtY(avg)}`, `추적 제품 전체 ${fmtY(avg)}`), position: "insideTopLeft", fontSize: 11, fill: "#0f5a42" }} />}
          <Tooltip cursor={false} content={({ active, payload }) => {
            const d = active && (payload?.[0]?.payload as Bubble | undefined);
            return d ? (
              <div className="rounded-lg bg-surface px-3 py-2 text-[12.5px] shadow-lift ring-1 ring-line">
                <div className="font-medium text-ink">{d.name}</div>
                <div className="tabular text-ink-2">{tr(`${fmtX(d.x)} reviews`, `리뷰 ${fmtX(d.x)}건`)} · {fmtY(d.real)}</div>
                {d.tip && <div className="mt-0.5 text-muted">{d.tip}</div>}
              </div>
            ) : null;
          }} />
          <Scatter data={plain} shape={shape} isAnimationActive animationDuration={700}>
            <LabelList dataKey="lab" position="right" offset={8} style={{ fontSize: 11, fill: "var(--color-ink-2)" }} />
          </Scatter>
          <Scatter data={marked} shape={shape} isAnimationActive animationDuration={700}>
            <LabelList dataKey="lab" position="right" offset={11} style={{ fontSize: 12.5, fontWeight: 700, fill: "#b8245d" }} />
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
