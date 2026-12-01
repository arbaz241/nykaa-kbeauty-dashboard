"use client";

import { useState } from "react";
import { ORIGIN_COLOR, ORIGIN_LABEL } from "@/lib/brands";
import { pct } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { CountUp } from "./Motion";

/** Graphics for the Market share page (v5, owner 30 Nov 2026: "more depth and graphics"). Plain SVG and flex, no
 *  chart library: a ring for a split, a 100% strip for concentration, both drawn in the owner's origin colours. */

export interface Part { key: string; label: string; value: number; color: string; note?: string }

/** A ring split into parts (share of buying by origin, say), the leading figure in its centre. */
export function Ring({ parts, size = 168, stroke = 22, center, centerLabel }: { parts: Part[]; size?: number; stroke?: number; center: string; centerLabel: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const tot = parts.reduce((a, p) => a + p.value, 0) || 1;
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r; const gap = parts.filter((p) => p.value > 0).length > 1 ? 2 : 0;
  const shown = parts.filter((p) => p.value > 0);
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((a, p) => a + (p.value / tot) * c, 0));
  const hp = parts.find((p) => p.key === hover);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={parts.map((p) => `${p.label} ${pct(p.value / tot)}`).join(", ")} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-sunken)" strokeWidth={stroke} />
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {shown.map((p, i) => {
          const len = (p.value / tot) * c;
          return (
            <circle key={p.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={hover === p.key ? stroke + 4 : stroke}
              strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-starts[i]} onPointerEnter={() => setHover(p.key)} onPointerLeave={() => setHover(null)}
              style={{ transition: "stroke-width 160ms" }}><title>{`${p.label} ${pct(p.value / tot, 1)}`}</title></circle>
          );
        })}
      </g>
      <text x="50%" y="47%" textAnchor="middle" className="display tabular" style={{ fontSize: size * 0.17, fill: "var(--color-ink)", letterSpacing: "-0.03em" }}>{hp ? pct(hp.value / tot, 1) : center}</text>
      <text x="50%" y="62%" textAnchor="middle" style={{ fontSize: 12, fill: "var(--color-muted)" }}>{hp ? hp.label : centerLabel}</text>
    </svg>
  );
}

/** Legend for a ring: each part with its colour, name and share, biggest first. */
export function RingLegend({ parts, fmt }: { parts: Part[]; fmt?: (v: number, tot: number) => string }) {
  const tot = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <ul className="space-y-2 text-[13.5px]">
      {parts.filter((p) => p.value > 0).map((p) => (
        <li key={p.key} className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
          <span className="min-w-0 flex-1 text-ink-2">{p.label}{p.note ? <span className="ml-1 text-[12px] text-muted">{p.note}</span> : null}</span>
          <b className="tabular font-semibold">{fmt ? fmt(p.value, tot) : pct(p.value / tot, 1)}</b>
        </li>
      ))}
    </ul>
  );
}

/** One 100% strip: each part a segment in its colour, labelled under the strip when it is wide enough to name. */
export function ShareStrip({ parts, rest, height = 34 }: { parts: Part[]; rest?: { label: string; value: number }; height?: number }) {
  const [hover, setHover] = useState<string | null>(null);
  const all = rest && rest.value > 0 ? [...parts, { key: "rest", label: rest.label, value: rest.value, color: "var(--color-sunken)" }] : parts;
  const tot = all.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <div>
      <div className="flex overflow-hidden rounded-[10px] ring-1 ring-black/5" style={{ height }}>
        {all.map((p) => {
          const w = (p.value / tot) * 100;
          return w > 0.3 ? (
            <div key={p.key} title={`${p.label} ${pct(p.value / tot, 1)}`} onPointerEnter={() => setHover(p.key)} onPointerLeave={() => setHover(null)}
              className="relative flex items-center justify-center overflow-hidden text-[12px] font-semibold transition-opacity" style={{ width: `${w}%`, background: p.color, opacity: hover && hover !== p.key ? 0.55 : 1, boxShadow: "inset -2px 0 0 #fff" }}>
              {w >= 7 && p.key !== "rest" ? <span className="truncate px-1 tabular" style={{ color: textOn(p.color) }}>{pct(p.value / tot)}</span> : null}
            </div>
          ) : null;
        })}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px]">
        {all.filter((p) => p.value > 0).map((p) => (
          <span key={p.key} className={`flex items-center gap-1.5 ${hover === p.key ? "text-ink" : "text-ink-2"}`} onPointerEnter={() => setHover(p.key)} onPointerLeave={() => setHover(null)}>
            <span className="h-2 w-2 rounded-sm ring-1 ring-black/5" style={{ background: p.color }} />{p.label} <b className="tabular text-ink">{pct(p.value / tot, 1)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Origin colours shaded by place: the 1st brand of an origin full strength, later ones lighter, so a strip of ten
 *  brands still reads by origin at a glance. */
export function shade(origin: string, nth: number): string {
  return tint((ORIGIN_COLOR[origin] ?? ORIGIN_COLOR.unknown).fill, nth);
}

/** A colour lightened step by step toward white (nth 0 = the colour itself). */
export function tint(base: string, nth: number): string {
  const t = Math.min(0.62, nth * 0.1);
  const ch = [1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * (1 - t) + 255 * t));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Dark or white text, whichever reads on the colour (plain hex only; anything else gets dark text). */
function textOn(color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return "#1d2a24";
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5 ? "#ffffff" : "#1d2a24";
}

/** The four origins as ring parts, from a map of origin → value. */
export function originParts(get: (o: string) => number): Part[] {
  return (["kbeauty", "local", "global", "unknown"] as const).map((o) => ({ key: o, label: ORIGIN_LABEL[o], value: get(o), color: ORIGIN_COLOR[o].fill }));
}

/** A labelled figure beside the hero graphic. */
export function HeroFigure({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[12.5px] text-muted">{label}</div>
      <div className="display mt-1 text-[26px] leading-none tracking-[-0.035em] tabular"><CountUp text={value} /></div>
      {sub && <div className="mt-1.5 text-[12.5px] leading-snug text-ink-2">{sub}</div>}
    </div>
  );
}

export const legendNote = () => tr("Point at a slice for its share", "조각을 가리키면 비중 표시");
