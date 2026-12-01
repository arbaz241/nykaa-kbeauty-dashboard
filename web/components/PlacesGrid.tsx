"use client";

import { useState } from "react";
import { Thumb } from "@/components/RankHistory";
import { ORIGIN_COLOR, ORIGIN_LABEL, norm } from "@/lib/brands";
import { compact, inr, shortName } from "@/lib/format";
import { tr } from "@/lib/i18n";
import type { ShelfRow } from "@/lib/types";

/** The top 100 as a 10 × 10 board (v6, owner 1 Dec 2026: "more graphics"): one square per place in the order the app
 *  shows it, coloured by the brand's origin. The anchor brand's places carry a dark ring, paid slots a small "Ad" mark.
 *  Pointing at (or tabbing to) a square shows that product beside the board; clicking opens it. */
export default function PlacesGrid({ rows, anchor, onOpen }: { rows: { r: ShelfRow; pos: number }[]; anchor: string; onOpen: (r: ShelfRow) => void }) {
  const [at, setAt] = useState(0);
  const cur = rows[at]?.r; const pos = rows[at]?.pos;
  const isAnchor = (r: ShelfRow) => norm(r.brand) === norm(anchor);
  const bands = [10, 20, 50, rows.length].filter((n, i, a) => n <= rows.length && a.indexOf(n) === i);
  const by = new Map<string, { b: string; n: number; o: string; best: number }>();
  for (const { r, pos: p } of rows) { const k = norm(r.brand); const c = by.get(k); if (c) c.n++; else by.set(k, { b: r.brand, n: 1, o: r.origin ?? "unknown", best: p }); }
  const brands = [...by.values()].sort((a, b) => b.n - a.n || a.best - b.best);
  const count = (o: string, n: number) => rows.slice(0, n).filter(({ r }) => (r.origin ?? "unknown") === o).length;
  return (
    <div className="grid gap-6 rounded-[20px] bg-surface p-5 shadow-lift ring-1 ring-line sm:p-6 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div className="grid grid-cols-10 gap-[5px]" role="list" aria-label={tr("Top 100 places by brand origin", "상위 100위 자리별 브랜드 국적")}>
          {rows.map(({ r, pos: p }, i) => {
            const o = ORIGIN_COLOR[r.origin ?? "unknown"] ?? ORIGIN_COLOR.unknown; const on = i === at; const mine = isAnchor(r);
            return (
              <button key={`${r.product_id}-${i}`} role="listitem" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => onOpen(r)}
                aria-label={`#${p} ${r.brand}`}
                style={{ background: o.fill, color: o.text, animationDelay: `${Math.min(i, 99) * 6}ms` }}
                className={`cell-in relative aspect-square min-w-0 rounded-[7px] text-[11px] font-semibold tabular transition-transform duration-150 ${on ? "z-10 scale-[1.14] shadow-lift" : "hover:scale-105"} ${mine ? "ring-[2.5px] ring-ink ring-offset-[1.5px]" : ""}`}>
                <span className="absolute left-1 top-0.5 text-[9.5px] opacity-80 sm:text-[11px]">{p}</span>
                {r.is_ad && <><span className="absolute bottom-0.5 right-1 hidden text-[9px] font-medium opacity-80 sm:block">Ad</span><span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-current opacity-70 sm:hidden" /></>}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-2">
          {(["kbeauty", "local", "global", "unknown"] as const).filter((o) => count(o, rows.length)).map((o) => (
            <span key={o} className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px]" style={{ background: ORIGIN_COLOR[o].fill }} />{ORIGIN_LABEL[o]} <b className="tabular text-ink">{count(o, rows.length)}</b></span>
          ))}
          <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px] ring-2 ring-ink ring-offset-1" />{anchor}</span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        {cur && (
          <button onClick={() => onOpen(cur)} className="press flex gap-3.5 rounded-2xl bg-sunken/70 p-3.5 text-left ring-1 ring-line hover:ring-line-2">
            <Thumb src={cur.image_url} size={72} />
            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <span className="display text-[22px] leading-none tracking-[-0.03em] tabular">#{pos}</span>
                <span className="rounded px-1.5 py-px text-[11.5px] font-medium" style={{ background: (ORIGIN_COLOR[cur.origin ?? "unknown"] ?? ORIGIN_COLOR.unknown).soft, color: (ORIGIN_COLOR[cur.origin ?? "unknown"] ?? ORIGIN_COLOR.unknown).ink }}>{ORIGIN_LABEL[cur.origin ?? "unknown"]}</span>
                {cur.is_ad && <span className="text-[11.5px] text-muted">{tr("sponsored", "광고")}</span>}
              </span>
              <span className="mt-1.5 block text-[14px] font-semibold leading-tight">{cur.brand}</span>
              <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-ink-2">{shortName(cur.name, cur.brand)}</span>
              <span className="mt-1 block text-[12.5px] text-muted tabular">{cur.price ? inr(cur.price) : ""}{cur.rating ? ` · ★ ${cur.rating.toFixed(1)}` : ""}{cur.rating_count ? ` · ${compact(cur.rating_count)} ${tr("ratings", "평가")}` : ""}</span>
            </span>
          </button>
        )}
        <div>
          <div className="text-[12.5px] text-muted">{tr("Places held, by how high up", "순위 구간별 자리 수")}</div>
          <div className="mt-2.5 space-y-2.5">
            {bands.map((n) => (
              <div key={n}>
                <div className="mb-1 flex justify-between text-[12.5px] text-ink-2"><span>{n === rows.length ? tr(`All ${n}`, `전체 ${n}`) : tr(`Top ${n}`, `상위 ${n}`)}</span><span className="tabular text-muted">K-beauty {count("kbeauty", n)}</span></div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-sunken">
                  {(["kbeauty", "local", "global", "unknown"] as const).map((o) => { const c = count(o, n); return c ? <span key={o} className="h-full" style={{ width: `${(c / n) * 100}%`, background: ORIGIN_COLOR[o].fill }} title={`${ORIGIN_LABEL[o]} ${c}`} /> : null; })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="text-[12.5px] text-muted">{tr("Brands with the most places", "자리 최다 브랜드")}</div>
          <ul className="mt-2 space-y-1.5">
            {brands.slice(0, 6).map((x) => (
              <li key={x.b} className="flex items-center gap-2.5 text-[13.5px]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: (ORIGIN_COLOR[x.o] ?? ORIGIN_COLOR.unknown).fill }} />
                <span className="min-w-0 flex-1 truncate">{x.b}</span>
                <span className="flex gap-[3px]">{Array.from({ length: Math.min(x.n, 12) }, (_, i) => <span key={i} className="h-2.5 w-1.5 rounded-[2px]" style={{ background: (ORIGIN_COLOR[x.o] ?? ORIGIN_COLOR.unknown).fill }} />)}</span>
                <b className="w-5 text-right tabular font-semibold">{x.n}</b>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[12px] leading-snug text-muted">{tr("Point at a square for the product; click to open it. \"Ad\" (a dot on phones) marks a paid slot. Places in the order the Nykaa app shows them this morning.", "칸을 가리키면 제품 표시, 클릭 시 열기. \"Ad\"(휴대폰은 점) = 광고 구좌. 오늘 아침 Nykaa 앱 순서 기준.")}</p>
      </div>
    </div>
  );
}
