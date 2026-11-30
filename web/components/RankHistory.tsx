"use client";

import { useMemo, useState } from "react";
import { useShelfDaily } from "@/lib/data";
import { CATEGORY_LABEL } from "@/lib/format";
import { rankIndex, recordOf, weeklyMiddle, type Trend } from "@/lib/rankHistory";
import { dayMonth, tr } from "@/lib/i18n";
import { type Marker } from "./LineChart";
import RankChart from "./RankChart";
import { smoothPath } from "./LineChart";

/* Rank history pieces (owner 16 Nov 2026): a product photo, the small trend line in a table row, and the full
 * day-by-day chart with the product's record on each list. */

const catName = (c: string) => CATEGORY_LABEL[c] ?? tr("Korean store", "K-뷰티 스토어");

/** Product photo from Nykaa's image server, asked for at thumbnail size (about 2 KB) and loaded only when scrolled to. */
export function Thumb({ src, size = 44 }: { src: string | null | undefined; size?: number }) {
  const small = src?.replace(/tr:[^/]+/, "tr:h-120,w-120,cm-pad_resize");
  return (
    <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white ring-1 ring-line">
      {/* eslint-disable-next-line @next/next/no-img-element -- images served by Nykaa's CDN */}
      {small ? <img src={small} alt="" loading="lazy" decoding="async" width={size} height={size} className="h-[88%] w-[88%] object-contain" /> : null}
    </span>
  );
}

/** Places gained or lost, as a coloured figure. Moves under three places read as steady. */
export function Move({ t }: { t: Trend | null }) {
  if (!t) return null;
  if (t.entered) return <span className="whitespace-nowrap rounded-full bg-accent-soft px-1.5 py-px text-[11.5px] font-semibold text-accent-strong">{tr(`new ${dayMonth(t.entered)}`, `${dayMonth(t.entered)} 진입`)}</span>;
  // listed on too few days at one end to read a move: say how often it was on the list instead
  if (t.gain === null) return <span className="whitespace-nowrap text-[12px] text-muted tabular">{tr(`on ${t.listedDays} of ${t.values.length} days`, `${t.values.length}일 중 ${t.listedDays}일`)}</span>;
  if (Math.abs(t.gain) < 3) return <span className="text-[12px] text-muted">{tr("steady", "유지")}</span>;
  return <span className={`whitespace-nowrap text-[13px] font-semibold tabular ${t.gain > 0 ? "text-good" : "text-bad"}`}>{t.gain > 0 ? "▲" : "▼"} {Math.abs(t.gain)}</span>;
}

/** Rank over time in a table row, v4 (owner 18 Nov 2026: the daily line zig-zagged and broke). The line is the middle
 *  of the past 7 days (Nykaa reshuffles its order day to day), on one scale for every row: #1 at the top, #100 at the
 *  bottom, logarithmic so the top 10 has room. A product listed on too few days for a line shows its days as dots. */
export function RankSpark({ t, width = 112, height = 32 }: { t: Trend | null; width?: number; height?: number }) {
  const vals = t?.values ?? [];
  if (!vals.some((v) => v !== null)) return null;
  const mid = weeklyMiddle(vals);
  const x = (i: number) => 3 + (i * (width - 6)) / Math.max(1, vals.length - 1);
  const y = (v: number) => 3 + (Math.log(Math.max(1, v)) / Math.log(100)) * (height - 6);
  const color = t!.entered ? "var(--color-accent-strong)" : (t!.gain ?? 0) >= 3 ? "var(--color-good)" : (t!.gain ?? 0) <= -3 ? "var(--color-bad)" : "#7f8b85";
  const runs: (readonly [number, number])[][] = []; let cur: (readonly [number, number])[] = [];
  mid.forEach((v, i) => { if (v === null) { if (cur.length) runs.push(cur); cur = []; } else cur.push([x(i), y(v)] as const); });
  if (cur.length) runs.push(cur);
  const drawn = runs.some((r) => r.length > 1);
  let last = mid.length - 1; while (last > 0 && mid[last] === null) last--;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="shrink-0">
      <line x1={0} x2={width} y1={y(10)} y2={y(10)} stroke="#e9eeeb" strokeDasharray="2 3" />
      {drawn ? runs.map((r, k) => (r.length > 1 ? <path key={k} d={smoothPath(r)} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /> : null))
        : vals.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={2.2} fill={color} />))}
      {drawn && mid[last] !== null && <circle cx={x(last)} cy={y(mid[last]!)} r={3} fill={color} stroke="#fff" strokeWidth={1.5} />}
    </svg>
  );
}

const SERIES = ["#0f5a42", "#2a5fd8", "#d0812b", "#c23a78"];

function Fact({ k, v, sub, tone }: { k: string; v: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return <div className="min-w-0"><div className="text-[12px] text-muted">{k}</div><div className={`display mt-0.5 text-[24px] leading-tight tabular ${tone ?? ""}`}>{v}</div>{sub && <div className="text-[12px] text-muted">{sub}</div>}</div>;
}

/** A product's day-by-day position on every list it has appeared in since collection began, with its record. */
export function RankHistoryBlock({ productId, cat }: { productId: string; cat?: string | null }) {
  const daily = useShelfDaily();
  const ix = useMemo(() => (daily.data ? rankIndex(daily.data) : null), [daily.data]);
  const cats = useMemo(() => (ix ? [...ix.entries()].filter(([, h]) => h.rank.has(productId)).map(([c]) => c)
    .sort((a, b) => (a === cat ? -1 : b === cat ? 1 : 0) || ix.get(b)!.rank.get(productId)!.filter((v) => v !== null).length - ix.get(a)!.rank.get(productId)!.filter((v) => v !== null).length) : []), [ix, productId, cat]);
  const [span, setSpan] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  if (!ix) return <div className="skeleton h-40 rounded-xl" />;
  if (!cats.length) return <p className="text-[14px] text-muted">{tr("Not in any tracked top 100 since collection began.", "수집 시작 이후 추적 상위 100위에 든 적 없음.")}</p>;
  const main = picked && cats.includes(picked) ? picked : cats[0];
  const h = ix.get(main)!; const rec = recordOf(h, productId)!;
  // one shared day axis: the longest-collected of its lists
  const axis = cats.map((c) => ix.get(c)!.days).sort((a, b) => b.length - a.length)[0];
  const from = span === null ? 0 : Math.max(0, axis.length - span);
  const days = axis.slice(from);
  const shown = cats.slice(0, 4);
  const series = shown.map((c, i) => {
    const hc = ix.get(c)!; const pos = new Map(hc.days.map((d, k) => [d, k])); const xs = hc.rank.get(productId)!;
    return { name: catName(c), color: SERIES[i], values: days.map((d) => { const k = pos.get(d); return k === undefined ? null : xs[k]; }) };
  });
  // runs of days in a sponsored slot on the main list
  const ads = h.ad.get(productId); const markers: Marker[] = [];
  if (ads) {
    const idx = days.map((d, k) => (ads.has(h.days.indexOf(d)) ? k : -1)).filter((k) => k >= 0);
    let a = -1; let b = -1;
    for (const k of idx) { if (a < 0) { a = b = k; } else if (k === b + 1) b = k; else { markers.push({ from: a, to: b, label: tr("Sponsored slot", "광고 구좌"), color: "#d99a1e" }); a = b = k; } }
    if (a >= 0) markers.push({ from: a, to: b, label: tr("Sponsored slot", "광고 구좌"), color: "#d99a1e" });
  }
  const out = rec.latest === null;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {cats.length > 1 && (
          <div className="inline-flex flex-wrap rounded-full bg-sunken p-0.5 ring-1 ring-line">
            {cats.map((c) => <button key={c} onClick={() => setPicked(c)} className={`rounded-full px-3 py-1 text-[13px] transition ${c === main ? "bg-surface font-medium text-ink shadow-card" : "text-ink-2 hover:text-ink"}`}>{catName(c)}</button>)}
          </div>
        )}
        <div className="ml-auto inline-flex rounded-full bg-sunken p-0.5 ring-1 ring-line">
          {([[7, tr("7 days", "7일")], [30, tr("30 days", "30일")], [null, tr(`All · since ${dayMonth(axis[0])}`, `전체 · ${dayMonth(axis[0])}부터`)]] as [number | null, string][]).map(([n, l]) => (
            <button key={String(n)} onClick={() => setSpan(n)} className={`rounded-full px-3 py-1 text-[13px] transition ${span === n ? "bg-surface font-medium text-ink shadow-card" : "text-ink-2 hover:text-ink"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-x-5 gap-y-3 rounded-xl bg-hero px-4 py-3.5 ring-1 ring-line sm:grid-cols-4">
        <Fact k={tr(`${catName(main)} · ${dayMonth(rec.latestDay)}`, `${catName(main)} · ${dayMonth(rec.latestDay)}`)} v={out ? tr("Outside", "100위 밖") : `#${rec.latest}`} sub={out ? tr(`last listed #${rec.lastListed.rank} on ${dayMonth(rec.lastListed.day)}`, `마지막 순위 #${rec.lastListed.rank} (${dayMonth(rec.lastListed.day)})`) : tr("Nykaa's position today", "오늘 Nykaa 순위")} />
        <Fact k={tr("Best", "최고")} v={`#${rec.best.rank}`} sub={dayMonth(rec.best.day)} tone="text-good" />
        <Fact k={tr("Lowest", "최저")} v={`#${rec.worst.rank}`} sub={dayMonth(rec.worst.day)} />
        <Fact k={tr("In the top 100", "상위 100위 진입일")} v={<>{rec.listed}<span className="text-[15px] font-medium text-muted">{tr(` of ${rec.since} days`, ` / ${rec.since}일`)}</span></>} sub={tr(`first seen ${dayMonth(rec.first)}`, `첫 진입 ${dayMonth(rec.first)}`) + (rec.sponsored ? tr(` · ${rec.sponsored} in a sponsored slot`, ` · 광고 구좌 ${rec.sponsored}일`) : "")} />
      </div>
      <RankChart labels={days.map((d) => dayMonth(d))} series={series} height={250} markers={markers} />
    </div>
  );
}
