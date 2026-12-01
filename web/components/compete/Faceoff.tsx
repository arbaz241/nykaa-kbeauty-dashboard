"use client";

import { LinesChart } from "@/components/Lazy";
import { compact, pct, signed } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { monthsWindow } from "@/lib/metrics";
import type { BrandFacts } from "@/lib/competeData";

/** Brand to brand as a picture (v6, owner 1 Dec 2026: "something tangible and nice"): monthly written reviews for the
 *  compared brands as lines, and beside them each measure as a track with one dot per brand, so who leads and who
 *  trails shows at a glance. The same numbers as the scorecard under it. */
export default function Faceoff({ facts, anchor, colors, buy }: { facts: BrandFacts[]; anchor: string; colors: Record<string, string>; buy: { of: (b: string) => number | null; span: string } }) {
  const win = monthsWindow(12);
  const label = (m: string) => new Date(m).toLocaleDateString(tr("en-GB", "ko-KR"), { month: "short", year: "2-digit" });
  const series = facts.filter((f) => f.spark.some((v) => v)).map((f) => ({ key: f.brand, label: f.brand, color: colors[f.brand] ?? "#888", values: f.spark, bold: f.brand === anchor }));
  const tracks: { name: string; note: string; get: (f: BrandFacts) => number | null; show: (v: number) => string }[] = [
    { name: tr("Share of all top-100 buying", "상위 100위 전체 판매 점유율"), note: buy.span, get: (f) => buy.of(f.brand), show: (v) => pct(v, 1) },
    { name: tr("Products in the top 100s", "상위 100위 제품 수"), note: tr("today, every category", "오늘, 전 카테고리"), get: (f) => f.products, show: (v) => String(v) },
    { name: tr("Places in a top 20", "상위 20위 자리"), note: tr("today", "오늘"), get: (f) => f.top20, show: (v) => String(v) },
    { name: tr("Written reviews, last 3 months", "최근 3개월 리뷰"), note: tr("products we follow", "추적 제품"), get: (f) => f.last3, show: (v) => compact(v) },
    { name: tr("Review growth", "리뷰 성장률"), note: tr("same products, as in the scorecard", "동일 제품, 스코어카드 기준"), get: (f) => f.growth, show: (v) => signed(v) },
    { name: tr("Average discount", "평균 할인율"), note: tr("today's listings", "오늘 제품"), get: (f) => f.avgDiscount, show: (v) => `${Math.round(v)}%` },
  ];
  return (
    <section className="rise mt-6 overflow-hidden rounded-[20px] bg-surface shadow-lift ring-1 ring-line">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-5 py-4 sm:px-6">
        <h3 className="text-[15px] font-semibold">{tr("Face-off", "한눈에 비교")}</h3>
        {facts.map((f) => (
          <span key={f.brand} className="flex items-center gap-2 text-[13.5px]"><span className={`rounded-full ${f.brand === anchor ? "h-3 w-3" : "h-2.5 w-2.5"}`} style={{ background: colors[f.brand] }} /><span className={f.brand === anchor ? "font-semibold" : "text-ink-2"}>{f.brand}</span></span>
        ))}
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-[14px] font-semibold">{tr("Written reviews per month", "월별 리뷰 수")}</div>
            <div className="text-[12.5px] text-muted">{tr("last 12 complete months · products we follow", "최근 12개월 · 추적 제품")}</div>
          </div>
          <div className="mt-3"><LinesChart months={win.map(label)} series={series} height={290} fmt={(v) => compact(v)} /></div>
        </div>
        <div className="min-w-0 border-t border-line bg-hero/60 p-5 sm:p-6 xl:border-l xl:border-t-0">
          <ul className="space-y-[18px]">
            {tracks.map((t) => {
              const vs = facts.map((f) => ({ f, v: t.get(f) })).filter((x): x is { f: BrandFacts; v: number } => x.v !== null && Number.isFinite(x.v));
              if (!vs.length) return null;
              const lo = Math.min(0, ...vs.map((x) => x.v)); const hi = Math.max(...vs.map((x) => x.v), lo + 1e-9);
              const at = (v: number) => ((v - lo) / (hi - lo)) * 100;
              const best = [...vs].sort((a, b) => b.v - a.v)[0]; const me = vs.find((x) => x.f.brand === anchor);
              return (
                <li key={t.name}>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="font-medium text-ink">{t.name} <span className="font-normal text-muted">· {t.note}</span></span>
                    <span className="shrink-0 text-[12.5px] text-ink-2">{tr("top", "1위")} <b className="text-ink">{best.f.brand}</b> {t.show(best.v)}{me && me !== best ? <> · {anchor} <b className="text-ink">{t.show(me.v)}</b></> : null}</span>
                  </div>
                  <div className="relative mt-2.5 h-3">
                    <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-line" />
                    {lo < 0 && <div className="absolute top-0 h-3 w-px bg-line-2" style={{ left: `${at(0)}%` }} />}
                    {vs.map((x) => (
                      <span key={x.f.brand} title={`${x.f.brand} ${t.show(x.v)}`}
                        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface transition-[left] duration-700 ${x.f.brand === anchor ? "z-10 h-[15px] w-[15px]" : "h-[11px] w-[11px]"}`}
                        style={{ left: `${at(x.v)}%`, background: colors[x.f.brand] }} />
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-[12px] leading-snug text-muted">{tr("Each track runs from the lowest brand (or zero) to the highest; the bigger dot is", "각 막대는 최저(또는 0)부터 최고까지, 큰 점은")} {anchor}.</p>
        </div>
      </div>
    </section>
  );
}
