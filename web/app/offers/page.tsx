"use client";

import MethodNotes from "@/components/MethodNotes";
import { Fragment, useMemo, useState } from "react";
import AuthGate from "@/components/AuthGate";
import Shell from "@/components/Shell";
import EventLog from "@/components/EventLog";
import LineChart from "@/components/LineChart";
import { Card, Loading, PageHead, Verdict } from "@/components/ui";
import { ActionSection, SectionNav, type NavItem } from "@/components/Report";
import { Basis } from "@/components/Tiered";
import { ORIGIN_COLOR, ORIGIN_LABEL } from "@/lib/brands";
import { useBrandOffers, useEvents, useHomepage } from "@/lib/data";
import { median, pct } from "@/lib/format";
import { norm } from "@/lib/brands";
import { classifyOffer, eventsBetween, homepageRuns, offerDepth, OFFER_KIND_LABEL, type OfferKind } from "@/lib/market";
import { spanLabel } from "@/lib/period";
import { useTiers } from "@/lib/tiers";
import { useMarket } from "@/lib/useMarket";
import { dayMonth, tr } from "@/lib/i18n";
import type { BrandOffer } from "@/lib/types";
import { ScopeLine } from "@/components/Scope";
import Hint from "@/components/Hint";
import OffersVisual from "@/components/OffersVisual";

const NAV = (): NavItem[] => [
  { id: "summary", label: tr("In one line", "요약") }, { id: "main", label: tr("Main brands", "주요 브랜드") }, { id: "discounts", label: tr("Who discounts most", "할인 폭") }, { id: "cuts", label: tr("Price cuts in the period", "기간 중 가격 인하") },
  { id: "calendar", label: tr("Sales calendar", "세일 캘린더") }, { id: "offers", label: tr("Brand offers", "브랜드 프로모션") },
  { id: "tags", label: tr("Offers on the shelf", "랭킹 내 프로모션") }, { id: "effect", label: tr("Do offers move rank?", "프로모션 효과") }, { id: "events", label: tr("Event log", "이벤트 기록") }, { id: "method", label: tr("How this page works", "계산 방법") },
];
const KIND_CHIP: Record<OfferKind, string> = { percent: "bg-[#e9eff5] text-[#3d5670]", bogo: "bg-[#e4f0eb] text-[#1f5646]", gift: "bg-[#faefe2] text-[#8a5a22]", members: "bg-sunken text-muted", other: "bg-sunken text-muted" };

function OffersPage() {
  const m = useMarket(); const offers = useBrandOffers(); const home = useHomepage(); const events = useEvents();
  const { win, ix, dims } = m;
  const tiers = useTiers(useMemo(() => [...new Set((offers.data ?? []).map((o) => o.brand))], [offers.data]));

  const offerDays = useMemo(() => [...new Set((offers.data ?? []).map((o) => o.scrape_date))].sort(), [offers.data]);
  const today = offerDays[offerDays.length - 1];
  const runs = useMemo(() => homepageRuns(home.data ?? []), [home.data]);

  // brand offers on the latest night, with how many nights in the period each brand ran one
  const brands = useMemo(() => {
    const by = new Map<string, BrandOffer[]>();
    for (const o of offers.data ?? []) { if (!by.has(o.brand)) by.set(o.brand, []); by.get(o.brand)!.push(o); }
    return [...by.entries()].map(([brand, os]) => {
      const now = os.filter((o) => o.scrape_date === today && o.offer_id !== "none");
      const checked = new Set(os.filter((o) => !win || o.scrape_date >= win.start).map((o) => o.scrape_date));
      const withOffer = new Set(os.filter((o) => o.offer_id !== "none" && (!win || o.scrape_date >= win.start)).map((o) => o.scrape_date));
      const cls = now.map((o) => ({ o, ...classifyOffer(o), depth: offerDepth(o) }));
      return { brand, origin: m.originOf(brand), tonight: os.some((o) => o.scrape_date === today), now: cls, own: cls.filter((c) => c.brandOwn), depth: Math.max(0, ...cls.filter((c) => c.brandOwn).map((c) => c.depth)), nights: withOffer.size, checked: checked.size };
    }).sort((a, b) => Number(tiers.inSet(b.brand)) - Number(tiers.inSet(a.brand)) || b.own.length - a.own.length || a.brand.localeCompare(b.brand));
  }, [offers.data, today, win, m, tiers]);

  // offer tags on the top-100 listings, by origin, day by day (collected since 13 Sep)
  const tagSeries = useMemo(() => {
    if (!win) return null;
    const out: Record<string, number[]> = { kbeauty: [], local: [], global: [] };
    for (const d of win.days) {
      const rs = [...(ix.byDay.get(d)?.values() ?? [])].filter((r) => r.subcategory !== "kbeauty_store");
      for (const o of Object.keys(out)) {
        const g = rs.filter((r) => (dims.get(r.product_id)?.origin ?? "unknown") === o);
        out[o].push(g.length ? (g.filter((r) => r.has_offer).length / g.length) * 100 : 0);
      }
    }
    return out;
  }, [ix, dims, win]);

  // does an offer tag lift rank? listings whose tag switched on, rank the day before vs three collected days later,
  // against every other listing over the same spans
  const effect = useMemo(() => {
    if (!win) return null;
    const flips: number[] = []; const others: number[] = [];
    for (const [, s] of ix.series) {
      const inWin = s.filter((r) => r.scrape_date >= win.start && r.subcategory !== "kbeauty_store");
      for (let i = 1; i + 3 < inWin.length; i++) {
        const before = inWin[i - 1]; const after = inWin[i + 3];
        const d = before.rank - after.rank; // positive = moved up
        if (!before.has_offer && inWin[i].has_offer) flips.push(d); else if (i % 4 === 1) others.push(d);
      }
    }
    const up = (xs: number[]) => (xs.length ? xs.filter((x) => x > 0).length / xs.length : null);
    return { n: flips.length, med: median(flips), up: up(flips), baseMed: median(others), baseUp: up(others), baseN: others.length };
  }, [ix, win]);

  // discount depth today: how far below the printed price each top-100 listing sells, by origin and by brand
  const disc = useMemo(() => {
    const rows = m.shelf.filter((r) => r.subcategory !== "kbeauty_store" && r.price && r.mrp);
    const d = (r: (typeof rows)[number]) => (r.mrp! > r.price! ? 1 - r.price! / r.mrp! : 0);
    const byOrigin = Object.fromEntries((["kbeauty", "local", "global"] as const).map((o) => { const xs = rows.filter((r) => r.origin === o).map(d); return [o, { med: median(xs) ?? 0, n: xs.length, none: xs.filter((x) => x < 0.01).length / (xs.length || 1) }]; }));
    const catMed = new Map<string, number>(); for (const c of new Set(rows.map((r) => r.subcategory))) catMed.set(c, median(rows.filter((r) => r.subcategory === c).map(d)) ?? 0);
    const by = new Map<string, { brand: string; origin: string; xs: number[]; rel: number[] }>();
    for (const r of rows) { const k = r.brand; const c = by.get(k) ?? { brand: k, origin: r.origin, xs: [], rel: [] }; c.xs.push(d(r)); c.rel.push(d(r) - (catMed.get(r.subcategory) ?? 0)); by.set(k, c); }
    const brands = [...by.values()].filter((b) => b.xs.length >= 3).map((b) => ({ ...b, med: median(b.xs) ?? 0, rel: median(b.rel) ?? 0 }));
    return { byOrigin, deepest: [...brands].sort((a, b) => b.med - a.med).slice(0, 8), shallowest: [...brands].sort((a, b) => a.med - b.med).slice(0, 8), all: brands };
  }, [m.shelf]);
  // price changes in the period: listings on the shelf at both ends with the same printed price
  const cuts = useMemo(() => {
    if (!win) return null;
    const by = new Map<string, { brand: string; origin: string; cut: number; raised: number; listings: number }>();
    const byO = new Map<string, { cut: number; raised: number; n: number }>();
    for (const [k, s] of ix.series) {
      if (k.startsWith("kbeauty_store|")) continue;
      const inW = s.filter((r) => r.scrape_date >= win.start && r.scrape_date <= win.end);
      const a = inW[0]; const b = inW[inW.length - 1];
      if (!a || !b || a === b || !a.price || !b.price || a.mrp !== b.mrp) continue;
      const dim = dims.get(b.product_id); const brand = dim?.brand ?? "?"; const origin = dim?.origin ?? "unknown";
      const ch = b.price / a.price - 1;
      const c = by.get(brand) ?? { brand, origin, cut: 0, raised: 0, listings: 0 }; c.listings++;
      const o = byO.get(origin) ?? { cut: 0, raised: 0, n: 0 }; o.n++;
      if (ch <= -0.05) { c.cut++; o.cut++; } else if (ch >= 0.05) { c.raised++; o.raised++; }
      by.set(brand, c); byO.set(origin, o);
    }
    return { brands: [...by.values()].filter((x) => x.cut + x.raised > 0).sort((a, b) => b.cut - a.cut || b.raised - a.raised), byO, of: (b: string) => by.get(b) ?? null };
  }, [ix, dims, win]);
  const [allCuts, setAllCuts] = useState(false); const [allOffers, setAllOffers] = useState(false);

  if (!m.ready || !win || !offers.data || !home.data) return <Shell active="Offers"><PageHead eyebrow={tr("Offers & events", "프로모션·이벤트")} title={tr("What Nykaa and the brands are running", "Nykaa·브랜드 프로모션")} sub="" /><Loading what={tr("offers and events", "프로모션·이벤트")} /></Shell>;

  // owner 20 Oct 2026: "a briefing… only the main brands… what offers are on and what discount each brand gives":
  // Innisfree and the main brands (Admin › Brand tiers) in one table, by origin, before the all-brand detail
  const mainList = [...new Set([tiers.pinned, ...tiers.focus])];
  const homeNow = runs.filter((r) => r.end === latestHomeOf(home.data ?? []));
  const main = mainList.map((b) => {
    const ls = m.shelf.filter((r) => r.subcategory !== "kbeauty_store" && norm(r.brand) === norm(b) && r.price && r.mrp);
    const ds = ls.map((r) => (r.mrp! > r.price! ? 1 - r.price! / r.mrp! : 0));
    const o = brands.find((x) => norm(x.brand) === norm(b)); const c = cuts?.of(o?.brand ?? b) ?? null;
    return { brand: b, group: tiers.group(b) ?? "other", n: ls.length, med: ds.length ? median(ds) ?? 0 : null, max: ds.length ? Math.max(...ds) : null, tagged: ls.filter((r) => r.has_offer).length, o, c,
      banner: homeNow.find((r) => r.kind === "brand" && r.brand && norm(r.brand) === norm(b)) ?? null };
  });
  const GROUPS = [["korean", tr("Korean brands", "K-뷰티 브랜드")], ["indian", tr("Indian brands", "인도 브랜드")], ["global", tr("Global brands", "글로벌 브랜드")]] as const;
  const mainRunning = main.filter((x) => x.o?.own.length);
  const mainDisc = main.filter((x) => x.med !== null && x.n >= 3).sort((a, b) => b.med! - a.med!);
  // plan v3: one table, no scope switch; the main brands and brands with their own offer first
  const shown = [...brands].sort((a, b) => Number(b.own.length > 0) - Number(a.own.length > 0) || Number(tiers.inSet(b.brand)) - Number(tiers.inSet(a.brand)) || a.brand.localeCompare(b.brand));
  const running = brands.filter((b) => b.own.length);
  const kRunning = running.filter((b) => b.origin === "kbeauty");
  const latestHome = latestHomeOf(home.data ?? []);
  const liveSales = runs.filter((r) => r.end === latestHome && (r.kind === "sale" || r.kind === "campaign"));
  const evs = eventsBetween(events.data ?? [], win.start, win.end);

  // the calendar: one row per event or homepage run, across the period's days
  const calRows = [
    ...evs.map((e) => ({ label: e.label, start: e.happened_on, end: e.ends_on ?? e.happened_on, color: "#b4532a", tag: e.status === "estimated" ? tr("estimated", "추정") : tr("logged", "기록") })),
    ...runs.filter((r) => r.end >= win.start && r.kind !== "brand").map((r) => ({ label: r.label, start: r.start, end: r.end, color: r.kind === "sale" ? "#b4532a" : "#2a78d6", tag: tr("homepage", "홈페이지") })),
    ...runs.filter((r) => r.end >= win.start && r.kind === "brand").map((r) => ({ label: r.label || tr("Unnamed brand", "브랜드명 미표기"), start: r.start, end: r.end, color: "#e87ba4", tag: tr("brand banner", "브랜드 배너") })),
  ];
  const dayIdx = (d: string) => Math.max(0, Math.min(win.days.length - 1, win.days.findIndex((x) => x >= d) === -1 ? win.days.length - 1 : win.days.findIndex((x) => x >= d)));

  return (
    <Shell active="Offers" asOf={m.latest ?? undefined}>
      <PageHead eyebrow={tr("Offers & events", "프로모션·이벤트")} title={tr("What Nykaa and the brands are running", "Nykaa·브랜드 진행 중 프로모션")}
        sub={tr("Nykaa's sales and homepage banners, read every night, and the offers each brand runs, so a move on the shelf can be read against them.", "매일 밤 수집한 Nykaa 세일·홈페이지 배너와 브랜드별 프로모션. 순위 변동 해석 시 참고.")} />
      <ScopeLine uses={["top100"]} measure={tr("Nykaa's homepage banners and each brand's offers, read nightly, set against moves in the top 100s.", "매일 밤 수집한 Nykaa 홈페이지 배너와 브랜드별 프로모션을 상위 100위 변동과 함께.")} />
      <SectionNav items={NAV()} />

      <OffersVisual anchor={tiers.pinned} live={[...liveSales].sort((a, b) => Number(b.kind === "sale") - Number(a.kind === "sale") || Number(/k-?beauty|korean/i.test(b.label)) - Number(/k-?beauty|korean/i.test(a.label))).map((r) => r.label)} byOrigin={disc.byOrigin}
        bars={main.map((x) => ({ brand: x.brand, group: x.group, n: x.n, med: x.med, max: x.max, own: !!x.o?.own.length, banner: !!x.banner }))} />

      <section id="summary" className="mt-8 scroll-mt-32">
        <Verdict eyebrow={tr(`In one line · ${spanLabel(m.period.days)}`, `요약 · ${spanLabel(m.period.days)}`)}
          points={[
            liveSales.length ? tr(<>On Nykaa&rsquo;s homepage now: <b>{liveSales.map((r) => r.label).join(", ")}</b>.</>, <>지금 Nykaa 홈페이지: <b>{liveSales.map((r) => r.label).join(", ")}</b>.</>) : null,
            tr(<>Main brands: <b>{mainRunning.length} of {main.length}</b> run an offer of their own tonight{mainRunning.length ? <> ({mainRunning.map((x) => x.brand).join(", ")})</> : null}{mainDisc.length ? <>; the deepest typical discount on their top-100 listings is {mainDisc[0].brand}&rsquo;s <b>{pct(mainDisc[0].med!)}</b>, the lightest {mainDisc[mainDisc.length - 1].brand}&rsquo;s <b>{pct(mainDisc[mainDisc.length - 1].med!)}</b></> : null}.</>,
              <>주요 브랜드: <b>{main.length}곳 중 {mainRunning.length}곳</b> 오늘 자체 프로모션{mainRunning.length ? <> ({mainRunning.map((x) => x.brand).join(", ")})</> : null}{mainDisc.length ? <>. 상위 100위 제품 보통 할인율 최대 {mainDisc[0].brand} <b>{pct(mainDisc[0].med!)}</b>, 최소 {mainDisc[mainDisc.length - 1].brand} <b>{pct(mainDisc[mainDisc.length - 1].med!)}</b></> : null}.</>),
            tr(<>Typical discount on today&rsquo;s top 100: Indian brands <b>{pct(disc.byOrigin.local.med)}</b> off the printed price, global <b>{pct(disc.byOrigin.global.med)}</b>, Korean <b>{pct(disc.byOrigin.kbeauty.med)}</b>.</>, <>오늘 상위 100위 보통 할인율: 인도 <b>{pct(disc.byOrigin.local.med)}</b>, 글로벌 <b>{pct(disc.byOrigin.global.med)}</b>, K-뷰티 <b>{pct(disc.byOrigin.kbeauty.med)}</b>.</>),
            cuts ? tr(<>Over the period, {cuts.byO.get("kbeauty")?.cut ?? 0} Korean, {cuts.byO.get("local")?.cut ?? 0} Indian and {cuts.byO.get("global")?.cut ?? 0} global listings were sold at least 5% cheaper by the end{cuts.brands[0] ? <>; {cuts.brands[0].brand} cut the most ({cuts.brands[0].cut})</> : null}.</>, <>기간 중 5% 이상 싸게 팔린 제품: K-뷰티 {cuts.byO.get("kbeauty")?.cut ?? 0}, 인도 {cuts.byO.get("local")?.cut ?? 0}, 글로벌 {cuts.byO.get("global")?.cut ?? 0}개{cuts.brands[0] ? <>. 가격을 가장 많이 내린 브랜드: {cuts.brands[0].brand} ({cuts.brands[0].cut})</> : null}.</>) : null,
            effect && effect.n ? tr(<>When an offer starts on a product it rises in {pct(effect.up)} of cases, against {pct(effect.baseUp)} for products without one.</>, <>프로모션 시작 시 {pct(effect.up)} 확률로 순위 상승 (없는 제품 {pct(effect.baseUp)}).</>) : null,
            tr(<>Brand offers and the homepage are read nightly since 17 Oct ({offerDays.length} night{offerDays.length === 1 ? "" : "s"} so far), so their trends appear after about two weeks. Prices and offer tags go back to 13 Sep.</>, <>브랜드 프로모션·홈페이지는 10월 17일부터 매일 수집(지금까지 {offerDays.length}일) → 추세는 약 2주 뒤부터. 가격·프로모션 표시는 9월 13일부터 있음.</>),
          ].filter(Boolean) as React.ReactNode[]}>
          {(() => { const os = (["kbeauty", "local", "global"] as const).map((o) => ({ o, v: disc.byOrigin[o].med })).sort((a, b) => a.v - b.v); const lo = os[0]; const hi = os[os.length - 1];
            const tie = os.filter((x) => Math.round(x.v * 100) === Math.round(lo.v * 100)).map((x) => ORIGIN_LABEL[x.o]).join(tr(" and ", "·"));
            return tr(<>{tie} brands discount least ({pct(lo.v)} off the printed price) and {ORIGIN_LABEL[hi.o]} brands most ({pct(hi.v)}); {running.length} of the {brands.filter((b) => b.tonight).length} brands checked on the latest night run an offer of their own ({kRunning.length} Korean).</>,
              <>{tie} 브랜드가 가장 적게({pct(lo.v)}), {ORIGIN_LABEL[hi.o]} 브랜드가 가장 많이({pct(hi.v)}) 할인. 최근 확인한 {brands.filter((b) => b.tonight).length}개 브랜드 중 {running.length}개가 자체 프로모션 진행 (K-뷰티 {kRunning.length}개).</>); })()}
        </Verdict>
      </section>

      <ActionSection id="main" kicker={tr("Main brands · offers and discounts tonight", "주요 브랜드 · 금일 프로모션·할인")} title={tr(`${mainRunning.length} of the ${main.length} main brands run an offer of their own tonight${homeNow.some((r) => r.kind === "brand") ? `; ${main.filter((x) => x.banner).length} have a banner on Nykaa's homepage` : ""}.`, `주요 브랜드 ${main.length}곳 중 ${mainRunning.length}곳 오늘 자체 프로모션${homeNow.some((r) => r.kind === "brand") ? `. Nykaa 홈페이지 배너 ${main.filter((x) => x.banner).length}곳` : ""}.`)}
        note={tr(<>Innisfree and the main brands (Admin › Brand tiers), by origin. Discount = how far the selling price is below the printed price (MRP) on the brand&rsquo;s top-100 listings tonight (typical = middle value; deepest = its largest). Own offer = from the brand&rsquo;s Nykaa product page tonight; Nykaa-wide = a category, members or new-customer offer that also shows there. Price moves = listings sold at least 5% cheaper or dearer over the {spanLabel(m.period.days)}, same printed price. Every brand on the top 100s is further down.</>,
          <>Innisfree와 주요 브랜드(관리 › 브랜드 등급), 국적별. 할인 = 오늘 상위 100위 제품의 정가(MRP) 대비 판매가 차이 (보통 = 중앙값, 최대 = 가장 큰 값). 자체 프로모션 = 오늘 브랜드 Nykaa 상품 페이지 기준. Nykaa 전체 = 카테고리·회원·신규 고객 행사. 가격 변동 = {spanLabel(m.period.days)} 동안 정가가 같고 판매가가 5% 이상 내리거나 오른 제품. 전체 브랜드는 아래에.</>)}>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-[14px]">
            <thead><tr className="border-b border-line text-left text-[13px] font-medium text-muted">
              <th className="px-4 py-2.5">{tr("Brand", "브랜드")}</th><th className="px-2 py-2.5">{tr("Typical discount", "보통 할인")}</th><th className="px-2 py-2.5">{tr("Deepest", "최대")}</th>
              <th className="px-2 py-2.5">{tr("Own offer tonight", "오늘 자체 프로모션")}</th><th className="px-2 py-2.5">{tr("Nykaa-wide on its page", "Nykaa 전체 프로모션")}</th>
              <th className="px-2 py-2.5">{tr("Price moves", "가격 변동")}</th><th className="px-2 py-2.5 pr-4">{tr("Nights with an offer", "프로모션 일수")}</th>
            </tr></thead>
            <tbody>{GROUPS.map(([g, label]) => { const xs = main.filter((x) => x.group === g); if (!xs.length) return null; return (
              <Fragment key={g}>
                <tr className="border-b border-line bg-page/60"><td colSpan={7} className="px-4 py-1.5 text-[13px] font-medium text-muted">{label}</td></tr>
                {xs.map((x) => (
                  <tr key={x.brand} className={`border-b border-line/60 align-top last:border-0 ${norm(x.brand) === norm(tiers.pinned) ? "bg-accent-soft/40" : ""}`}>
                    <td className="px-4 py-2.5 font-medium">{x.brand}{x.banner && <div><Hint text={x.banner.label}><span tabIndex={0} className="cursor-help rounded bg-[#fce8f1] px-1.5 py-px text-[12px] font-medium text-[#b03a72]">{tr("homepage banner", "홈페이지 배너")}</span></Hint></div>}</td>
                    <td className="px-2 py-2.5 tabular">{x.med === null ? <span className="text-[13px] text-muted">{tr("not in a top 100 tonight", "오늘 상위 100위 없음")}</span> : <><b>{pct(x.med)}</b><span className="block text-[12px] text-muted">{tr(`${x.n} listing${x.n === 1 ? "" : "s"}${x.tagged ? ` · ${x.tagged} with an offer tag` : ""}`, `제품 ${x.n}개${x.tagged ? ` · 프로모션 표시 ${x.tagged}개` : ""}`)}</span></>}</td>
                    <td className="px-2 py-2.5 tabular">{x.max === null ? "–" : pct(x.max)}</td>
                    <td className="px-2 py-2.5">{x.o?.own.length ? <ul className="space-y-1">{x.o.own.map((c) => <li key={c.o.offer_id}><span className={`mr-1.5 rounded px-1.5 py-px text-[12px] font-medium ${KIND_CHIP[c.kind]}`}>{OFFER_KIND_LABEL()[c.kind]}</span>{c.o.description || c.o.title}</li>)}</ul> : <span className="text-[13px] text-muted">{x.o?.tonight ? tr("none", "없음") : tr("not checked tonight", "오늘 미확인")}</span>}</td>
                    <td className="px-2 py-2.5 text-[13px] text-ink-2">{x.o ? x.o.now.filter((c) => !c.brandOwn).map((c) => c.o.title).filter((t, i, a) => a.indexOf(t) === i).join(" · ") || "–" : "–"}</td>
                    <td className="px-2 py-2.5 text-[13px] tabular">{x.c ? <>{x.c.cut ? <span className="text-good">{tr(`${x.c.cut} cheaper`, `${x.c.cut}개 인하`)}</span> : null}{x.c.cut && x.c.raised ? " · " : ""}{x.c.raised ? <span className="text-bad">{tr(`${x.c.raised} dearer`, `${x.c.raised}개 인상`)}</span> : null}{!x.c.cut && !x.c.raised ? <span className="text-muted">{tr("no change", "변동 없음")}</span> : null}<span className="block text-[12px] text-muted">{tr(`of ${x.c.listings} checked`, `${x.c.listings}개 중`)}</span></> : <span className="text-muted">–</span>}</td>
                    <td className="px-2 py-2.5 pr-4 tabular">{x.o ? `${x.o.nights} / ${x.o.checked}` : "–"}</td>
                  </tr>))}
              </Fragment>); })}</tbody>
          </table>
        </Card>
        <div className="mt-6 border-t border-line pt-3 text-[13px] font-medium text-muted">{tr("Every brand on the top 100s", "상위 100위 전체 브랜드")}</div>
      </ActionSection>

      <ActionSection id="discounts" kicker={tr("Who discounts most · every brand", "할인 폭 · 전체 브랜드")} title={tr(`${disc.deepest[0]?.brand ?? "–"} sells deepest below its printed price (${pct(disc.deepest[0]?.med ?? 0)} off, typical across its listings)`, `정가 대비 할인 폭이 가장 큰 브랜드: ${disc.deepest[0]?.brand ?? "–"} (보통 ${pct(disc.deepest[0]?.med ?? 0)})`)}
        note={tr("Discount = how far the selling price is below the printed price (MRP) on today's top-100 listings. Typical = the middle value of a brand's listings (3 or more). \"vs category\" compares each listing with the middle discount of its own category.", "할인 = 오늘 상위 100위 제품의 정가(MRP) 대비 판매가 차이. 보통 = 브랜드 제품(3개 이상)의 중앙값. \"카테고리 대비\" = 각 제품을 해당 카테고리 중앙값과 비교.")}>
        <div className="grid gap-3 md:grid-cols-3">
          {(["kbeauty", "local", "global"] as const).map((o) => (
            <Card key={o} className="px-5 py-4"><div className="text-[13.5px] text-muted">{ORIGIN_LABEL[o]}</div><div className="mt-1 font-display text-[28px] font-semibold tabular">{pct(disc.byOrigin[o].med)}</div>
              <Basis>{tr(`typical discount · ${pct(disc.byOrigin[o].none)} of ${disc.byOrigin[o].n} listings sell at the printed price`, `보통 할인율 · ${disc.byOrigin[o].n}개 중 ${pct(disc.byOrigin[o].none)} 정가 판매`)}</Basis></Card>))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {[{ t: tr("Deepest discounts", "할인 폭이 가장 큰 브랜드"), rows: disc.deepest }, { t: tr("Closest to the printed price", "정가에 가장 가까운 브랜드"), rows: disc.shallowest }].map((g) => (
            <Card key={g.t} className="px-5 py-4">
              <div className="text-[13px] font-medium text-muted">{g.t}</div>
              <ul className="mt-2 divide-y divide-line/60">{g.rows.map((b) => (
                <li key={b.brand} className="flex items-center justify-between gap-3 py-1.5 text-[14px]"><span><b className="font-medium">{b.brand}</b> <span className="rounded px-1.5 py-px text-[12px] font-medium" style={{ background: ORIGIN_COLOR[b.origin]?.soft, color: ORIGIN_COLOR[b.origin]?.ink }}>{ORIGIN_LABEL[b.origin]}</span></span>
                  <span className="tabular"><b>{pct(b.med)}</b> <span className="text-[12.5px] text-muted">{tr(`${b.rel >= 0 ? "+" : ""}${Math.round(b.rel * 100)} pts vs category · ${b.xs.length} listings`, `카테고리 대비 ${b.rel >= 0 ? "+" : ""}${Math.round(b.rel * 100)}%p · ${b.xs.length}개`)}</span></span></li>))}</ul>
            </Card>))}
        </div>
      </ActionSection>

      {cuts && <ActionSection id="cuts" kicker={tr("Price cuts in the period · main brands first", "기간 중 가격 인하 · 주요 브랜드 우선")} title={cuts.brands[0] ? tr(`Every brand: ${cuts.brands[0].brand} cut the price on the most listings (${cuts.brands[0].cut})`, `가격을 내린 제품이 가장 많은 브랜드: ${cuts.brands[0].brand} (${cuts.brands[0].cut}개)`) : tr("No price cuts of 5% or more in the period", "기간 중 5% 이상 가격 인하 없음")}
        note={tr(`Listings on the shelf at the start and end of the ${spanLabel(m.period.days)} with the same printed price, sold at least 5% cheaper (cut) or dearer (raised) by the end. A changed printed price means a new pack, so it is left out.`, `${spanLabel(m.period.days)} 시작·끝에 모두 있고 정가가 같은 제품 중 판매가가 5% 이상 내리거나(인하) 오른(인상) 제품. 정가가 바뀐 경우는 새 포장으로 보고 제외.`)}>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-[14px]">
            <thead><tr className="border-b border-line text-left text-[13px] text-muted"><th className="px-4 py-2.5">{tr("Brand", "브랜드")}</th><th className="px-2">{tr("Sold cheaper", "인하")}</th><th className="px-2">{tr("Sold dearer", "인상")}</th><th className="px-2 pr-4">{tr("Listings checked", "확인 제품")}</th></tr></thead>
            <tbody>{(allCuts ? cuts.brands : cuts.brands.filter((b) => tiers.inSet(b.brand))).map((b) => (
              <tr key={b.brand} className="border-b border-line/60 last:border-0"><td className="px-4 py-2 font-medium">{b.brand} <span className="rounded px-1.5 py-px text-[12px] font-medium" style={{ background: ORIGIN_COLOR[b.origin]?.soft, color: ORIGIN_COLOR[b.origin]?.ink }}>{ORIGIN_LABEL[b.origin]}</span></td><td className="px-2 py-2 tabular text-good">{b.cut || "–"}</td><td className="px-2 py-2 tabular text-bad">{b.raised || "–"}</td><td className="px-2 py-2 pr-4 tabular">{b.listings}</td></tr>))}</tbody>
          </table>
          <div className="border-t border-line px-4 py-2.5"><button onClick={() => setAllCuts(!allCuts)} className="text-[13.5px] font-medium text-accent-strong">{allCuts ? tr("Main brands only", "주요 브랜드만") : tr(`Show all ${cuts.brands.length} brands with a price move`, `가격 변동 브랜드 ${cuts.brands.length}개 모두 보기`)}</button></div>
        </Card>
      </ActionSection>}

      <ActionSection id="calendar" kicker={tr("Sales calendar", "세일 캘린더")} title={tr(`What ran in the ${spanLabel(m.period.days)}`, `${spanLabel(m.period.days)} 동안 진행된 것`)}
        note={tr("Sales and campaigns from Nykaa's homepage (read nightly), brand banners in its carousel, and the event log below. Past sales from deal-site calendars stay marked estimated until confirmed.", "Nykaa 홈페이지(매일 수집)의 세일·캠페인, 배너 속 브랜드, 아래 이벤트 기록. 딜 사이트 달력에서 가져온 과거 세일은 확인 전까지 '추정'으로 표시.")}>
        <Card className="overflow-x-auto px-4 py-4">
          <div className="min-w-[760px]">
            <div className="ml-[220px] flex justify-between text-[12px] text-muted"><span>{dayMonth(win.start)}</span><span>{dayMonth(win.days[Math.floor(win.days.length / 2)])}</span><span>{dayMonth(win.end)}</span></div>
            {calRows.length ? calRows.map((r, i) => {
              const a = dayIdx(r.start); const b = dayIdx(r.end); const n = Math.max(1, win.days.length - 1);
              return (
                <div key={i} className="mt-1.5 flex items-center gap-3 text-[13.5px]">
                  <Hint text={r.label}><div tabIndex={0} className="w-[208px] shrink-0 truncate">{r.label} <span className="text-[12px] text-muted">{r.tag}</span></div></Hint>
                  <div className="relative h-4 flex-1 rounded bg-sunken">
                    <div className="absolute top-0 h-4 rounded" style={{ left: `${(a / n) * 100}%`, width: `${Math.max(1.2, ((b - a) / n) * 100)}%`, background: r.color }} title={`${dayMonth(r.start)} – ${dayMonth(r.end)}`} />
                  </div>
                </div>
              );
            }) : <p className="text-[14px] text-muted">{tr("Nothing logged or seen on the homepage in this period.", "이 기간에 기록됐거나 홈페이지에 뜬 이벤트 없음.")}</p>}
          </div>
        </Card>
      </ActionSection>

      <ActionSection id="offers" kicker={tr("Brand offers · main brands first", "브랜드 프로모션 · 주요 브랜드 우선")} title={tr(`${running.length} brands are running their own offer`, `${running.length}개 브랜드 자체 프로모션 진행 중`)}
        note={tr(<>From each brand&rsquo;s Nykaa product page on {today ? dayMonth(today) : "–"}. <b>Brand offer</b> = run on that brand; <b>Nykaa-wide</b> = a category, Luxe, members or new-customer offer that also shows on its page. Nights with an offer count from 17 Oct.</>, <>{today ? dayMonth(today) : "–"} 각 브랜드 Nykaa 상품 페이지 기준. <b>브랜드 프로모션</b> = 해당 브랜드 단독 행사, <b>Nykaa 전체</b> = 카테고리·Luxe·회원·신규 고객 행사가 페이지에 함께 뜬 것. 프로모션 일수는 10월 17일부터 집계.</>)}
>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[14px]">
            <thead><tr className="border-b border-line text-left text-[13px] font-medium text-muted">
              <th className="px-4 py-2.5">{tr("Brand", "브랜드")}</th><th className="px-2 py-2.5">{tr("Brand offers tonight", "오늘 브랜드 프로모션")}</th><th className="px-2 py-2.5">{tr("Nykaa-wide", "Nykaa 전체")}</th>
              <th className="px-2 py-2.5">{tr("Deepest", "최대")}</th><th className="px-2 py-2.5">{tr("Nights with an offer", "프로모션 일수")}</th>
            </tr></thead>
            <tbody>{shown.filter((b) => b.own.length && (allOffers || tiers.inSet(b.brand))).map((b) => (
              <tr key={b.brand} className={`border-b border-line/60 align-top last:border-0 ${tiers.inSet(b.brand) ? "bg-accent-soft/30" : ""}`}>
                <td className="px-4 py-2.5 font-medium">{b.brand}<div><span className="rounded px-1.5 py-px text-[12px] font-medium" style={{ background: ORIGIN_COLOR[b.origin]?.soft, color: ORIGIN_COLOR[b.origin]?.ink }}>{ORIGIN_LABEL[b.origin]}</span></div></td>
                <td className="px-2 py-2.5">{b.own.length ? <ul className="space-y-1">{b.own.map((c) => <li key={c.o.offer_id}><span className={`mr-1.5 rounded px-1.5 py-px text-[12px] font-medium ${KIND_CHIP[c.kind]}`}>{OFFER_KIND_LABEL()[c.kind]}</span>{c.o.description || c.o.title}</li>)}</ul> : <span className="text-muted">{tr("none", "없음")}</span>}</td>
                <td className="px-2 py-2.5 text-[13px] text-ink-2">{b.now.filter((c) => !c.brandOwn).map((c) => c.o.title).filter((t, i, a) => a.indexOf(t) === i).join(" · ") || "–"}</td>
                <td className="px-2 py-2.5 tabular">{b.depth ? `${b.depth}%` : "–"}</td>
                <td className="px-2 py-2.5 tabular">{b.nights} / {b.checked}</td>
              </tr>))}</tbody>
          </table>
          <div className="border-t border-line px-4 py-2.5"><button onClick={() => setAllOffers(!allOffers)} className="text-[13.5px] font-medium text-accent-strong">{allOffers ? tr("Main brands only", "주요 브랜드만") : tr(`Show all ${running.length} brands with an offer`, `프로모션 브랜드 ${running.length}개 모두 보기`)}</button></div>
        </Card>
        {shown.some((b) => !b.own.length) && <Card className="mt-3 px-5 py-4">
          <div className="text-[13px] font-medium text-muted">{tr(`No offer of their own tonight · ${shown.filter((b) => !b.own.length && b.tonight).length} brands`, `오늘 자체 프로모션 없음 · ${shown.filter((b) => !b.own.length && b.tonight).length}개 브랜드`)}</div>
          <p className="mt-1 text-[13px] text-muted">{tr("Main brands first. Shown with any Nykaa-wide offer on their page tonight and the nights their page showed any offer.", "주요 브랜드 먼저. 오늘 페이지에 뜬 Nykaa 전체 프로모션과 프로모션이 있던 날 수 함께 표시.")}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">{shown.filter((b) => !b.own.length && b.tonight).map((b) => {
            const wide = b.now.filter((c) => !c.brandOwn).map((c) => c.o.title).filter((t, i, a) => a.indexOf(t) === i).join(" · ");
            return (
              <span key={b.brand} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] ring-1 ring-line ${tiers.inSet(b.brand) ? "bg-accent-soft/40" : "bg-surface"}`} title={wide ? tr(`Nykaa-wide: ${wide}`, `Nykaa 전체: ${wide}`) : undefined}>
                <span className="h-2 w-2 rounded-full" style={{ background: ORIGIN_COLOR[b.origin]?.ink }} aria-label={ORIGIN_LABEL[b.origin]} />
                <b className="font-medium">{b.brand}</b>
                {wide && <span className="text-ink-2">{wide.length > 34 ? wide.slice(0, 32) + "…" : wide}</span>}
                <span className="tabular text-muted">{b.nights}/{b.checked}</span>
              </span>);
          })}</div>
          {shown.some((b) => !b.tonight) && <p className="mt-2 text-[13px] text-ink-2">{tr(`Not checked on the latest night (seen on earlier nights only): ${shown.filter((b) => !b.tonight).map((b) => b.brand).join(", ")}.`, `최근 밤엔 확인 안 됨 (이전 밤에만 확인): ${shown.filter((b) => !b.tonight).map((b) => b.brand).join(", ")}.`)}</p>}
          <p className="mt-2 text-[12.5px] text-muted">{tr("Dot = origin (K-beauty, Indian, global, as in the table). n/m = nights its page showed any offer, of the nights checked since 17 Oct (same as the table's last column). Hover for the full Nykaa-wide offer.", "점 = 국적 (표와 같음). n/m = 10월 17일 이후 확인한 날 중 페이지에 프로모션이 있던 날 (표 마지막 열과 같음). 마우스를 올리면 Nykaa 전체 프로모션 전문.")}</p>
        </Card>}
      </ActionSection>

      {tagSeries && (
        <ActionSection id="tags" kicker={tr("Offers on the shelf", "랭킹 내 프로모션")} title={tr("Share of top-100 listings carrying an offer tag, by origin", "국적별 프로모션 표시 제품 비율 (상위 100위)")}
          note={tr("Nykaa's own offer tag on the listing (free gift, buy-one-get-one, extra % off), as shown on the category pages each morning.", "매일 아침 카테고리 페이지에 붙는 Nykaa 프로모션 표시(사은품, 1+1, 추가 할인).")}>
          <Card className="px-4 py-4">
            <LineChart labels={win.days.map((d) => dayMonth(d))} format={(v) => `${Math.round(v)}%`} yLabel={tr("% of listings", "제품 비율 %")}
              markers={calRows.filter((r) => r.color === "#b4532a").map((r) => ({ from: dayIdx(r.start), to: dayIdx(r.end), label: r.label, color: "#b4532a" }))}
              series={(["kbeauty", "local", "global"] as const).map((o) => ({ name: ORIGIN_LABEL[o], color: ORIGIN_COLOR[o].fill, values: tagSeries[o] }))} />
          </Card>
        </ActionSection>
      )}

      {effect && (
        <ActionSection id="effect" kicker={tr("Do offers move rank?", "프로모션과 순위의 관계")}
          title={effect.n ? tr(<>When an offer tag appears, the listing moves up in {pct(effect.up)} of cases, against {pct(effect.baseUp)} for listings without one</>, <>프로모션 표시가 붙으면 {pct(effect.up)} 확률로 순위 상승 (표시 없는 제품 {pct(effect.baseUp)})</>) : tr("Not enough offer switches in this period yet", "이 기간엔 프로모션 변화가 아직 적음")}
          note={tr(<>Rank the day before the tag appeared vs three collected days later, for {effect.n} switches in the {spanLabel(m.period.days)}; the comparison is every other listing over spans of the same length ({effect.baseN.toLocaleString("en-IN")}). It shows association, not proof.</>, <>{spanLabel(m.period.days)} 동안 프로모션 표시가 새로 생긴 {effect.n}건에 대해 전날 순위와 3일 뒤 순위를 비교. 비교군 = 같은 길이 구간의 다른 모든 제품({effect.baseN.toLocaleString("en-IN")}건). 연관성일 뿐 인과 증명은 아님.</>)}>
          <div className="grid gap-3 md:grid-cols-3">
            <Card className="px-5 py-4"><div className="text-[13.5px] text-muted">{tr("Median places gained, with a new offer", "새 프로모션 제품의 순위 상승 중앙값")}</div><div className="mt-1 font-display text-[28px] font-semibold tabular">{effect.med === null ? "–" : `${effect.med > 0 ? "+" : ""}${effect.med}`}</div><Basis>{tr(`${effect.n} offer switches`, `프로모션 변화 ${effect.n}건`)}</Basis></Card>
            <Card className="px-5 py-4"><div className="text-[13.5px] text-muted">{tr("Median places gained, all others", "기타 제품의 순위 상승 중앙값")}</div><div className="mt-1 font-display text-[28px] font-semibold tabular">{effect.baseMed === null ? "–" : `${effect.baseMed > 0 ? "+" : ""}${effect.baseMed}`}</div><Basis>{tr("same-length spans", "같은 길이 구간")}</Basis></Card>
            <Card className="px-5 py-4"><div className="text-[13.5px] text-muted">{tr("Moved up", "순위 상승 비율")}</div><div className="mt-1 font-display text-[28px] font-semibold tabular">{pct(effect.up)} <span className="text-[16px] text-muted">vs {pct(effect.baseUp)}</span></div><Basis>{tr("with a new offer vs all others", "새 프로모션 vs 기타")}</Basis></Card>
          </div>
        </ActionSection>
      )}

      <EventLog />
      <MethodNotes parts={{
        sources: [tr("Price and printed price (MRP) of every product in the top 100s, every night; offer tags on the lists; the offers on each tracked brand's product page (from 17 Oct); the banners on Nykaa's homepage (from 17 Oct); the event log (owner's entries, homepage sales, estimates marked as such).", "상위 100위 전 제품의 판매가·정가(MRP), 매일 밤 / 목록의 프로모션 표시 / 추적 브랜드 상품 페이지의 프로모션(10월 17일부터) / Nykaa 홈페이지 배너(10월 17일부터) / 이벤트 기록(직접 입력, 홈페이지 세일, 추정은 따로 표시).")],
        calc: [tr("Discount = 1 − price ÷ printed price. Median per brand and per origin, over today's top-100 products.", "할인율 = 1 − 판매가 ÷ 정가. 오늘 상위 100위 제품 기준, 브랜드별·국적별 중앙값."),
          tr("A price cut counts only when the printed price stayed the same at both ends of the period (otherwise it's a new pack, not a discount).", "가격 인하는 기간 처음과 끝의 정가가 같을 때만 집계 (정가가 바뀌면 할인이 아니라 새 포장)."),
          tr("Do offers move rank: products that gained an offer tag in the period against those that didn't, share that rose 5+ places.", "프로모션 효과: 기간 중 프로모션 표시가 새로 생긴 제품과 그렇지 않은 제품의 5계단 이상 상승 비율 비교.")],
        assume: [tr("The price shown in Nykaa's app is what shoppers pay before coupons and bank offers.", "Nykaa 앱 표시 가격 = 쿠폰·카드 할인 전 실제 가격으로 봄.")],
        limits: [tr("Brand offers and homepage banners have been read only since 17 Oct, so their trends need a few weeks. Sale dates before then are estimates and are marked so.", "브랜드 프로모션·홈페이지 배너는 10월 17일부터 수집해 추세를 보려면 몇 주 필요. 그 이전 세일 날짜는 추정이며 따로 표시.")],
      }} />
    </Shell>
  );
}

const latestHomeOf = (rows: { scrape_date: string }[]) => rows.reduce((a, x) => (x.scrape_date > a ? x.scrape_date : a), "");

export default function Page() { return <AuthGate><OffersPage /></AuthGate>; }
