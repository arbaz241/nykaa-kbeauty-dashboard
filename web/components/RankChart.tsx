"use client";

import { useMemo, useRef, useState } from "react";
import { smoothPath, useWidth, type Marker, type Series } from "./LineChart";
import { weeklyMiddle } from "@/lib/rankHistory";
import { tr } from "@/lib/i18n";

const TICKS = [1, 2, 3, 5, 10, 20, 30, 50, 100];

/** Rank over time, v4 (owner 18 Nov 2026: "the graph is not very well made … broken somewhere and not very clean").
 *  Nykaa reshuffles its lists from one day to the next (a product can sit at #12, #1 and #12 on three days running),
 *  so a line through every day zig-zags and breaks on days outside the top 100. Here each day's position is a faint
 *  dot and the line is the middle of the past 7 days, drawn smooth. The scale is logarithmic: #1 to #10 gets as much
 *  room as #10 to #100, where the moves that matter happen. Hover shows the exact day. */
export default function RankChart({ labels, series, height = 260, markers = [] }: { labels: string[]; series: Series[]; height?: number; markers?: Marker[] }) {
  const ref = useRef<SVGSVGElement>(null); const [hover, setHover] = useState<number | null>(null);
  // drawn at the box's own width, so labels stay 12px in a narrow drawer as on a wide page (v4)
  const W = useWidth(ref);
  const H = height; const L = 44; const R = W < 640 ? 112 : 150; const T = 14; const B = 30;
  const n = labels.length;
  const mids = useMemo(() => series.map((s) => weeklyMiddle(s.values)), [series]);
  const worst = Math.max(3, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null)));
  const hi = TICKS.find((t) => t >= worst) ?? 100;
  const ticks = TICKS.filter((t) => t <= hi);
  const x = (i: number) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (Math.log(Math.max(1, v)) / Math.log(hi)) * (H - T - B);
  const step = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(W / 120))));

  const ends = series.map((s, k) => {
    let i = s.values.length - 1; while (i >= 0 && s.values[i] === null) i--;
    const v = i >= 0 ? mids[k][i] ?? s.values[i] : null;
    return v !== null && i >= 0 ? { s, i, v, today: s.values[s.values.length - 1], y: y(v) } : null;
  }).filter((e): e is NonNullable<typeof e> => !!e).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 30) ends[k].y = ends[k - 1].y + 30;

  function onMove(e: React.MouseEvent) {
    const r = ref.current!.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (n - 1)); setHover(i >= 0 && i < n ? i : null);
  }

  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img"
        aria-label={tr("Rank by day: dots are each day's position, the line is the middle of the past 7 days; #1 at the top", "일별 순위: 점 = 그날 순위, 선 = 지난 7일 중앙값, 위쪽이 1위")}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e9eeeb" strokeDasharray={t === 1 ? undefined : "3 5"} />
            <text x={L - 10} y={y(t) + 4} textAnchor="end" fontSize={12} fill="#7a857f" className="tabular">#{t}</text>
          </g>
        ))}
        {labels.map((l, i) => ((i % step === 0 && n - 1 - i >= step * 0.6) || i === n - 1) && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={12} fill="#7a857f">{l}</text>)}
        {markers.map((m, k) => {
          const x1 = x(Math.max(0, Math.min(m.from, n - 1))); const x2 = m.to === undefined ? x1 : x(Math.max(0, Math.min(m.to, n - 1)));
          return <g key={`mk-${k}`}>{x2 > x1 && <rect x={x1} y={T} width={x2 - x1} height={H - T - B} fill={m.color} fillOpacity={0.08} />}<line x1={x1} x2={x1} y1={T} y2={H - B} stroke={m.color} strokeDasharray="3 3" /><title>{m.label}</title></g>;
        })}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#0f5a42" strokeOpacity={0.3} strokeDasharray="2 3" />}
        {series.map((s, k) => {
          const runs: (readonly [number, number])[][] = []; let cur: (readonly [number, number])[] = [];
          mids[k].forEach((v, i) => { if (v === null) { if (cur.length) runs.push(cur); cur = []; } else cur.push([x(i), y(v)] as const); });
          if (cur.length) runs.push(cur);
          return (
            <g key={s.name}>
              {s.values.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={3} fill={s.color} fillOpacity={0.28} />))}
              {runs.map((r, j) => (r.length > 1 ? <path key={j} d={smoothPath(r)} fill="none" stroke={s.color} strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round" /> : null))}
              {hover !== null && s.values[hover] !== null && <circle cx={x(hover)} cy={y(s.values[hover]!)} r={5} fill={s.color} stroke="#fff" strokeWidth={2} />}
            </g>
          );
        })}
        {ends.map((e) => (
          <g key={e.s.name}>
            <circle cx={x(e.i)} cy={y(e.v)} r={4.5} fill={e.s.color} stroke="#fff" strokeWidth={2} />
            <text x={W - R + 14} y={e.y} fontSize={12.5} fill="#34433b" fontWeight={600}>{e.s.name.length > (W < 640 ? 13 : 17) ? e.s.name.slice(0, W < 640 ? 12 : 16) + "…" : e.s.name}</text>
            <text x={W - R + 14} y={e.y + 15} fontSize={12} fill="#5c6962" className="tabular">{tr(`usually #${Math.round(e.v)}`, `보통 #${Math.round(e.v)}`)}{e.today === null ? tr(" · out today", " · 오늘 순위 밖") : ""}</text>
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-2 z-10 min-w-[190px] rounded-xl bg-surface px-3 py-2.5 text-[13px] shadow-pop ring-1 ring-line"
          style={{ left: `calc(${(x(hover) / W) * 100}% + ${x(hover) / W > 0.6 ? "-210px" : "12px"})` }}>
          <div className="mb-1.5 font-semibold">{labels[hover]}</div>
          {markers.filter((m) => hover >= m.from && hover <= (m.to ?? m.from)).map((m) => (
            <div key={m.label} className="mb-1.5 flex items-center gap-1.5 text-[12.5px] text-ink-2"><span className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.label}</div>
          ))}
          {series.map((s, k) => (
            <div key={s.name} className="flex items-center justify-between gap-4 tabular">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</span>
              <span>{s.values[hover] !== null ? <b>#{s.values[hover]}</b> : <span className="text-muted">{tr("not listed", "순위 밖")}</span>}{mids[k][hover] !== null ? <span className="text-muted">{tr(` · usually #${Math.round(mids[k][hover]!)}`, ` · 보통 #${Math.round(mids[k][hover]!)}`)}</span> : null}</span>
            </div>
          ))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand/30" />{tr("Position on each day", "그날의 순위")}</span>
        <span className="flex items-center gap-1.5"><span className="h-[3px] w-4 rounded-full bg-brand" />{tr("Usual position: middle of the past 7 days", "보통 순위: 지난 7일 중앙값")}</span>
        <span>{tr("#1 at the top; no dot = outside the top 100 that day", "위쪽이 1위, 점 없음 = 그날 100위 밖")}</span>
      </div>
    </div>
  );
}
