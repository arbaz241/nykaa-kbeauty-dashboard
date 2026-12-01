"use client";

import { BubbleChart } from "./Lazy";
import { ORIGIN_COLOR, ORIGIN_LABEL, norm } from "@/lib/brands";
import { compact, signed } from "@/lib/format";
import { tr } from "@/lib/i18n";

/** Demand & search at a glance (v6, owner 1 Dec 2026: "something tangible"): the main brands placed by size (written
 *  reviews) and growth, and beside it who holds the unpaid top-10 search places across the keywords we read. Same
 *  numbers as the tables below. */
export interface DemandBrand { brand: string; last3: number | null; growth: number | null; origin: string }
export interface SearchBrand { brand: string; origin: string; top10: number; top5: number }

export default function DemandVisual({ brands, avg, search, places, keywords, anchor, focus }: { brands: DemandBrand[]; avg: number | null; search: SearchBrand[]; places: number; keywords: number; anchor: string; focus: (b: string) => boolean }) {
  const mark = (b: string) => norm(b) === norm(anchor);
  const pts = brands.filter((b) => b.last3 && b.last3 > 0 && b.growth !== null);
  // one runaway brand (e.g. +500%) would flatten everyone else: draw anything above 1.3× the next-highest at the top edge
  const ys = pts.map((b) => b.growth!).sort((a, b) => b - a);
  const top = ys.length > 1 && ys[0] > Math.max(0.5, ys[1] * 1.3) ? Math.max(0.5, ys[1] * 1.3) : Math.max(0.2, ys[0] ?? 0.2);
  // label the anchor, the biggest four and the fastest and slowest growers; the rest keep their tooltip
  const big = new Set([...pts].sort((a, b) => b.last3! - a.last3!).slice(0, 4).map((b) => b.brand));
  const ends = new Set([...pts].sort((a, b) => b.growth! - a.growth!).filter((_, i, a) => i < 2 || i === a.length - 1).map((b) => b.brand));
  const bubbles = pts.map((b) => {
    const over = b.growth! > top;
    return { name: b.brand, x: b.last3!, y: over ? top : b.growth!, real: b.growth!, mark: mark(b.brand),
      lab: mark(b.brand) || big.has(b.brand) || ends.has(b.brand) ? `${b.brand}${over ? ` ↑ ${signed(b.growth)}` : ""}` : "",
      color: mark(b.brand) ? "#e0457f" : (ORIGIN_COLOR[b.origin] ?? ORIGIN_COLOR.unknown).fill, tip: ORIGIN_LABEL[b.origin] ?? "" };
  });
  const shown = search.filter((s) => s.top10 > 0 && (focus(s.brand) || mark(s.brand))).sort((a, b) => b.top10 - a.top10).slice(0, 12);
  const max = Math.max(1, ...shown.map((s) => s.top10));
  const me = search.find((s) => mark(s.brand));
  return (
    <section data-glance className="rise mt-8 overflow-hidden rounded-[20px] bg-surface shadow-lift ring-1 ring-line">
      <div className="grid xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[15px] font-semibold">{tr("Size and growth of the main brands", "주요 브랜드 규모와 성장")}</h3>
            <span className="text-[12.5px] text-muted">{tr("written reviews; growth on the same products, a year apart", "리뷰 수, 동일 제품 전년 대비 성장")}</span>
          </div>
          <div className="mt-2"><BubbleChart data={bubbles} avg={avg} top={top} height={340} fmtX={(v) => compact(v)} fmtY={(v) => signed(v)} /></div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
            {(["kbeauty", "local", "global"] as const).map((o) => <span key={o} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: ORIGIN_COLOR[o].fill }} />{ORIGIN_LABEL[o]}</span>)}
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose" />{anchor}</span>
            <span className="text-muted">{tr("higher = growing faster; further right = more reviews; point at a dot for its numbers", "위쪽 = 빠른 성장, 오른쪽 = 리뷰 많음, 점을 가리키면 수치")}</span>
          </div>
        </div>
        <div className="min-w-0 border-t border-line bg-hero/60 p-5 sm:p-6 xl:border-l xl:border-t-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[15px] font-semibold">{tr("Who shoppers find in search", "검색에서 보이는 브랜드")}</h3>
            <span className="text-[12.5px] text-muted">{tr(`unpaid top-10 places, ${keywords} keywords today`, `오늘 키워드 ${keywords}개 자연 검색 상위 10위`)}</span>
          </div>
          <ul className="mt-4 space-y-[8px]">
            {shown.map((s, i) => (
              <li key={s.brand} className="grid grid-cols-[110px_minmax(0,1fr)_34px] items-center gap-3 text-[13px]">
                <span className={`truncate ${mark(s.brand) ? "font-semibold text-ink" : "text-ink-2"}`}>{s.brand}</span>
                <span className="relative h-[14px] rounded-full bg-sunken">
                  <span className="bar-grow absolute inset-y-0 left-0 rounded-full" style={{ width: `${(s.top10 / max) * 100}%`, background: mark(s.brand) ? "#e0457f" : (ORIGIN_COLOR[s.origin] ?? ORIGIN_COLOR.unknown).fill, animationDelay: `${i * 35}ms` }} />
                </span>
                <b className="text-right font-semibold tabular">{s.top10}</b>
              </li>
            ))}
          </ul>
          {me && !shown.includes(me) && <p className="mt-3 text-[13px] text-ink-2">{anchor}: <b className="text-ink">{me.top10}</b> {tr("places", "자리")}</p>}
          {!me && <p className="mt-3 text-[13px] text-ink-2">{tr(`${anchor} holds no unpaid top-10 place today.`, `${anchor}: 오늘 자연 검색 상위 10위 없음.`)}</p>}
          <p className="mt-4 text-[12px] text-muted">{tr(`${places} unpaid top-10 places in all today; main brands shown.`, `오늘 자연 검색 상위 10위 총 ${places}자리, 주요 브랜드만 표시.`)}</p>
        </div>
      </div>
    </section>
  );
}
