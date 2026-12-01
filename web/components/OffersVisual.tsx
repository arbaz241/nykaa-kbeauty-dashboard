"use client";

import { ORIGIN_COLOR, ORIGIN_LABEL } from "@/lib/brands";
import { pct } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { CountUp } from "./Motion";

/** Offers at a glance (v6, owner 1 Dec 2026: "something tangible"): each main brand's discount below the printed price
 *  as a bar (solid = typical listing, pale run = its deepest), coloured by origin, with whether it runs its own offer
 *  or a homepage banner tonight; beside it the typical discount by origin as three gauges. Same numbers as the tables. */
export interface OfferBar { brand: string; group: string; n: number; med: number | null; max: number | null; own: boolean; banner: boolean }
const GROUP_ORIGIN: Record<string, string> = { korean: "kbeauty", indian: "local", global: "global" };

function Gauge({ v, color, label }: { v: number; color: string; label: string }) {
  const r = 34; const c = Math.PI * r; const len = Math.min(1, v / 0.6) * c; // the arc's full sweep is 60% off
  return (
    <div className="flex flex-col items-center">
      <svg width="96" height="56" viewBox="0 0 96 56" aria-label={`${label} ${pct(v)}`}>
        <path d="M 14 50 A 34 34 0 0 1 82 50" fill="none" stroke="var(--color-sunken)" strokeWidth="11" strokeLinecap="round" />
        <path d="M 14 50 A 34 34 0 0 1 82 50" fill="none" stroke={color} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${len} ${c}`} className="gauge-in" />
      </svg>
      <div className="display -mt-3 text-[24px] leading-none tracking-[-0.03em] tabular"><CountUp text={pct(v)} /></div>
      <div className="mt-1 text-[12.5px] text-ink-2">{label}</div>
    </div>
  );
}

export default function OffersVisual({ bars, byOrigin, live, anchor }: { bars: OfferBar[]; byOrigin: Record<string, { med: number }>; live: string[]; anchor: string }) {
  const rows = bars.filter((b) => b.med !== null && b.n >= 1).sort((a, b) => b.med! - a.med!);
  const top = Math.max(0.1, ...rows.map((b) => b.max ?? 0));
  const running = bars.filter((b) => b.own).length;
  return (
    <section className="rise mt-8 overflow-hidden rounded-[20px] bg-surface shadow-lift ring-1 ring-line">
      {live.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-rose-soft/60 px-5 py-3 text-[13.5px] sm:px-6">
          <span className="live-dot h-2 w-2 rounded-full bg-rose" />
          <span className="font-medium text-rose-strong">{tr("On Nykaa's homepage now", "지금 Nykaa 홈페이지")}</span>
          {live.slice(0, 7).map((l) => <span key={l} className="rounded-full bg-surface px-2.5 py-0.5 text-[12.5px] text-ink ring-1 ring-line">{l}</span>)}
          {live.length > 7 && <a href="#calendar" className="text-[12.5px] font-medium text-rose-strong hover:underline">{tr(`+${live.length - 7} more`, `+${live.length - 7}개`)}</a>}
        </div>
      )}
      <div className="grid xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[15px] font-semibold">{tr("How far below the printed price each main brand sells", "주요 브랜드별 정가 대비 할인 폭")}</h3>
            <span className="text-[12.5px] text-muted">{tr("top-100 listings tonight", "오늘 상위 100위 제품")}</span>
          </div>
          <ul className="mt-4 space-y-[9px]">
            {rows.map((b, i) => {
              const o = ORIGIN_COLOR[GROUP_ORIGIN[b.group] ?? "unknown"] ?? ORIGIN_COLOR.unknown; const me = b.brand === anchor;
              return (
                <li key={b.brand} className="grid grid-cols-[118px_minmax(0,1fr)_92px] items-center gap-3 text-[13px]">
                  <span className={`truncate ${me ? "font-semibold text-ink" : "text-ink-2"}`}>{b.brand}</span>
                  <span className="relative h-[16px]" title={tr(`typical ${pct(b.med)} · deepest ${pct(b.max)} · ${b.n} listings`, `보통 ${pct(b.med)} · 최대 ${pct(b.max)} · 제품 ${b.n}개`)}>
                    <span className="bar-grow absolute inset-y-[5px] left-0 rounded-full" style={{ width: `${((b.max ?? 0) / top) * 100}%`, background: o.soft, animationDelay: `${i * 30}ms` }} />
                    <span className={`bar-grow absolute inset-y-0 left-0 rounded-full ${me ? "ring-2 ring-ink ring-offset-1" : ""}`} style={{ width: `max(4px, ${((b.med ?? 0) / top) * 100}%)`, background: o.fill, animationDelay: `${i * 30}ms` }} />
                  </span>
                  <span className="flex items-center justify-end gap-1.5">
                    <b className="w-9 text-right font-semibold tabular">{pct(b.med)}</b>
                    <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${b.own ? "bg-good text-white" : "bg-sunken text-faint"}`} title={b.own ? tr("runs its own offer tonight", "오늘 자체 프로모션") : tr("no own offer tonight", "오늘 자체 프로모션 없음")}>%</span>
                    <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${b.banner ? "bg-rose text-white" : "bg-sunken text-faint"}`} title={b.banner ? tr("homepage banner tonight", "오늘 홈페이지 배너") : tr("no homepage banner", "홈페이지 배너 없음")}>B</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-ink-2">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-ink-2" />{tr("typical listing", "보통 제품")}</span>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-5 rounded-full bg-line-2" />{tr("deepest listing", "최대 할인 제품")}</span>
            <span className="flex items-center gap-1.5"><span className="grid h-4 w-4 place-items-center rounded-full bg-good text-[9px] font-bold text-white">%</span>{tr("own offer tonight", "오늘 자체 프로모션")}</span>
            <span className="flex items-center gap-1.5"><span className="grid h-4 w-4 place-items-center rounded-full bg-rose text-[9px] font-bold text-white">B</span>{tr("homepage banner", "홈페이지 배너")}</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-6 border-t border-line bg-hero/60 p-5 sm:p-6 xl:border-l xl:border-t-0">
          <div>
            <h3 className="text-[15px] font-semibold">{tr("Typical discount by brand origin", "브랜드 국적별 보통 할인율")}</h3>
            <p className="mt-1 text-[12.5px] text-muted">{tr("every listing in today's top 100s; the arc runs to 60% off", "오늘 상위 100위 전체 제품, 반원 끝 = 60% 할인")}</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {(["kbeauty", "local", "global"] as const).map((o) => <Gauge key={o} v={byOrigin[o]?.med ?? 0} color={ORIGIN_COLOR[o].fill} label={ORIGIN_LABEL[o]} />)}
            </div>
          </div>
          <div className="rounded-2xl bg-surface p-4 ring-1 ring-line">
            <div className="text-[12.5px] text-muted">{tr("Main brands running their own offer tonight", "오늘 자체 프로모션 진행 주요 브랜드")}</div>
            <div className="mt-2 flex items-end gap-3">
              <span className="display text-[34px] leading-none tracking-[-0.035em] tabular"><CountUp text={String(running)} /></span>
              <span className="pb-1 text-[14px] text-ink-2">{tr(`of ${bars.length}`, `/ ${bars.length}곳`)}</span>
            </div>
            <div className="mt-3 flex gap-[3px]">{bars.map((b) => <span key={b.brand} title={b.brand} className={`h-2 flex-1 rounded-full ${b.own ? "bg-good" : "bg-sunken"}`} />)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
