"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import AuthGate from "@/components/AuthGate";
import Shell from "@/components/Shell";
import { Card, Loading, PageHead } from "@/components/ui";
import { BarsChart } from "@/components/Lazy";
import { CountUp } from "@/components/Motion";
import { HeroFigure, Ring, RingLegend, originParts } from "@/components/MarketVisuals";
import { ActionSection, SectionNav, type NavItem } from "@/components/Report";
import { Def } from "@/components/Tiered";
import { BrandQuick, DetailsButton, ProductQuick, useMoveContext } from "@/components/Quick";
import ExternalNewsList from "@/components/External";
import MethodNotes, { BUYING_METHOD } from "@/components/MethodNotes";
import { ScopePanel } from "@/components/Scope";
import { norm } from "@/lib/brands";
import { useCategoryBrands, useHomepage } from "@/lib/data";
import { CATEGORIES, CATEGORY_LABEL, pct, shortName, signed } from "@/lib/format";
import { catsOn, isCombo, MAKEUP, perDay, placesOn } from "@/lib/market";
import { listingMoves, runsFrom, type ListingMove } from "@/lib/profile";
import { cagr, DERMA_BRANDS, DOC, ECB_KRW_PER_INR, eok, HON_BRANDS, IR_PAGE, KRW_PER_INR, NYKAA_QUARTERS, NYKAA_YEARS } from "@/lib/reference";
import { spanLabel } from "@/lib/period";
import { useTiers } from "@/lib/tiers";
import { useMarket } from "@/lib/useMarket";
import { useScope } from "@/lib/scope";
import { dayMonth, tr } from "@/lib/i18n";

/** The Brief (plan v4, owner 18 Oct 2026: "this can be the tab that shows the accuracy and soundness of our data with
 *  the facts available from outside sources, primarily Nykaa"). Nykaa's own size by year and quarter, what Nykaa says
 *  backing what its shelf shows (owner 18 Oct: verdicts and data checks are for the owner, not the page), then
 *  what changed: Innisfree first, then Korean
 *  brands, then the whole market, each with outside headlines where there are any. */

const NAV = (): NavItem[] => [
  { id: "scope", label: tr("What we track", "추적 범위") }, 
  { id: "results", label: tr("Nykaa's official figures", "Nykaa 공식 실적") }, { id: "findings", label: tr("What the shelf shows", "랭킹 데이터") },
  { id: "changed", label: tr("What changed", "달라진 점") }, { id: "method", label: tr("How this page works", "계산 방법") },
];
const catName = (c: string) => CATEGORY_LABEL[c] ?? c;
const PdfLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="whitespace-nowrap text-accent-strong underline decoration-line-2 underline-offset-2 hover:decoration-ink">{children} ↗</a>
);

function BriefPage() {
  const m = useMarket(); const cb = useCategoryBrands(); const home = useHomepage();
  const ctx = useMoveContext();
  const runs = useMemo(() => runsFrom(home.data ?? []), [home.data]);
  const tiers = useTiers(useMemo(() => [...new Set(m.shelf.map((r) => r.brand))], [m.shelf]));
  const moves = useMemo(() => (ctx ? listingMoves(ctx, null) : []), [ctx]);
  const scope = useScope();
  const [open, setOpen] = useState<string | null>(null);
  const latestBrandDay = useMemo(() => (cb.data ?? []).reduce((a, b) => (b.last_seen > a ? b.last_seen : a), ""), [cb.data]);

  if (!m.ready || !m.win || !ctx) return <Shell active="Overview"><PageHead eyebrow={tr("Brief", "브리핑")} title={tr("What you need to know", "핵심 요약")} sub="" /><Loading what={tr("the brief", "브리핑")} /></Shell>;
  const win = m.win; const span = m.flowSpan!;
  const quarters = NYKAA_QUARTERS(); const years = NYKAA_YEARS();
  const lastQ = [...quarters].reverse().find((q) => q.value !== null)!;
  const fy0 = years[0]; const fyN = years[years.length - 1];
  const threeYear = cagr(fy0.gmv, fyN.gmv, years.length - 1);
  const last4 = quarters.filter((q) => q.gmv !== null).slice(-4);
  const ttm = last4.reduce((a, q) => a + (q.gmv ?? 0), 0);

  /* ---------------- buying, per category and per day (lists started on different days) */
  const flow = m.flow.filter((r) => r.value > 0);
  const cats = CATEGORIES.filter((c) => flow.some((r) => r.subcategory === c));
  const days = new Map(cats.map((c) => [c, perDay(m.ix, c, span.start, span.end)]));
  const daily = (f: (r: (typeof flow)[number]) => boolean) => flow.filter(f).reduce((a, r) => a + r.value / Math.max(1, days.get(r.subcategory) ?? 1), 0);
  const allDaily = daily(() => true) || 1;
  const skinDaily = daily((r) => !MAKEUP.has(r.subcategory)) || 1;
  const isHon = (b: string) => HON_BRANDS.some((x) => norm(x) === norm(b)); const isDerma = (b: string) => DERMA_BRANDS.some((x) => norm(x) === norm(b));
  const hon = daily((r) => isHon(r.brand)) / allDaily;
  const derma = daily((r) => !MAKEUP.has(r.subcategory) && isDerma(r.brand)) / skinDaily;
  const brandsIn = (cat: string) => {
    const by = new Map<string, { b: string; v: number; o: string }>(); let tot = 0;
    for (const r of flow) if (r.subcategory === cat) { const k = norm(r.brand); const e = by.get(k) ?? { b: r.brand, v: 0, o: r.origin }; e.v += r.value; by.set(k, e); tot += r.value; }
    return { ranked: [...by.values()].sort((a, b) => b.v - a.v), tot: tot || 1 };
  };
  const brandRank = (cat: string, b: string) => {
    const { ranked, tot } = brandsIn(cat); const i = ranked.findIndex((x) => norm(x.b) === norm(b));
    return i < 0 ? null : { place: i + 1, share: ranked[i].v / tot, leader: ranked[0].b };
  };
  const korLead = cats.filter((c) => brandsIn(c).ranked[0]?.o === "kbeauty");
  const korTop3 = cats.filter((c) => !korLead.includes(c) && brandsIn(c).ranked.slice(0, 3).some((x) => x.o === "kbeauty"));
  const latestBrands = (cb.data ?? []).filter((b) => b.last_seen === latestBrandDay);
  const listBrands = latestBrands.filter((b) => b.subcategory !== "kbeauty_store" && CATEGORIES.includes(b.subcategory));
  const allBrands = new Set(listBrands.map((b) => norm(b.brand))).size;
  const storeBrands = new Set(latestBrands.filter((b) => b.subcategory === "kbeauty_store").map((b) => norm(b.brand))).size;
  const koreanInLists = new Set(listBrands.filter((b) => b.origin === "kbeauty").map((b) => norm(b.brand))).size;
  const listCount = CATEGORIES.filter((c) => m.ix.catStart.has(c)).length;


  /* ---------------- what our data shows, each backed by Nykaa's own documents (owner 18 Oct: "the important
     information people would be curious about, with supporting figures around it"; no verdicts on the page) */
  const kProducts = m.shelf.filter((r) => r.origin === "kbeauty").length / Math.max(1, m.shelf.length);
  const dkS = brandRank("sunscreen", "Dot & Key"); const dkM = brandRank("face_moisturizer", "Dot & Key"); const dkW = brandRank("face_wash", "Dot & Key");
  const kayF = brandRank("foundation", "Kay Beauty"); const nyL = brandRank("lipstick", "Nykaa Cosmetics");
  const ceW = brandRank("face_wash", "Cetaphil");
  const homeDay0 = (home.data ?? []).reduce((a, x) => (x.scrape_date > a ? x.scrape_date : a), "");
  const salesNow = runs.filter((r) => r.end === homeDay0 && r.kind === "sale").map((r) => r.label);
  const list = (cs: string[]) => cs.map((x) => catName(x).toLowerCase()).join(", ");
  type Finding = { key: string; topic: string; big: string; ours: React.ReactNode; nykaa: React.ReactNode; doc: string; url: string };
  const findings: Finding[] = [
    { key: "korean", topic: tr("Korean beauty", "K-뷰티"), big: tr(`${korLead.length} of ${cats.length}`, `${cats.length}개 중 ${korLead.length}개`),
      ours: tr(<>Korean brands lead {korLead.length} of the {cats.length} categories with buying data{korLead.length ? ` (${list(korLead)})` : ""}{korTop3.length ? `, and are in the top 3 of ${korTop3.length} more (${list(korTop3)})` : ""}.{cats.length < listCount ? ` The other ${listCount - cats.length} categories, added on 18 Oct, have no buying data yet: Nykaa froze rating counts on 10 Oct.` : ""} They hold {pct(kProducts, 0)} of the top-100 products; Nykaa&rsquo;s Korean Beauty store lists {storeBrands} brands.</>,
        <>K-뷰티 브랜드는 판매 데이터가 있는 {cats.length}개 카테고리 중 {korLead.length}곳에서 1위{korLead.length ? `(${korLead.map(catName).join(", ")})` : ""}{korTop3.length ? `, ${korTop3.length}곳에서 3위 안(${korTop3.map(catName).join(", ")})` : ""}.{cats.length < listCount ? ` 10월 18일 추가한 나머지 ${listCount - cats.length}개 카테고리는 아직 판매 데이터 없음(Nykaa 평가 수 10월 10일부터 정지).` : ""} 상위 100위 제품의 {pct(kProducts, 0)}, Nykaa K-뷰티 스토어 브랜드 {storeBrands}개.</>),
      nykaa: tr(<>&ldquo;Korean brands grew <b>58%</b> on Nykaa in FY26&rdquo; (Apr 2025–Mar 2026), across 70+ Korean brands, with 27 Korean launches that year including Aestura, Arencia, Anua and Mise en Scène. In Jul–Sep 2026, <b>34%</b> of Nykaa&rsquo;s Korean beauty business came through its Global Store (23% a year earlier), and Mamonde launched there exclusively (<PdfLink href={DOC.q2fy27}>Investor presentation Q2 FY27</PdfLink>).</>,
        <>&ldquo;Nykaa의 K-뷰티 브랜드 FY26 <b>58%</b> 성장&rdquo;(2025년 4월–2026년 3월). 브랜드 70개 이상, 그해 Aestura·Arencia·Anua·Mise en Scène 등 27개 신규 입점. 2026년 7–9월 Nykaa K-뷰티 매출의 <b>34%</b>가 Global Store 경유(전년 23%), Mamonde는 Global Store 단독 입점 (<PdfLink href={DOC.q2fy27}>투자자 자료 FY27 2분기</PdfLink>).</>),
      doc: tr("Investor presentation Q4 FY26", "투자자 자료 FY26 4분기"), url: DOC.q4fy26 },
    { key: "dotkey", topic: "Dot & Key", big: dkS ? `#${dkS.place}` : "–",
      ours: tr(<>On Nykaa&rsquo;s shelf Dot &amp; Key is {dkS ? <><b>#{dkS.place} in sunscreen</b> ({pct(dkS.share, 0)} of sunscreen buying)</> : "not ranked in sunscreen"}{dkM ? `, #${dkM.place} in moisturiser` : ""}{dkW ? ` and #${dkW.place} in face wash` : ""}.</>,
        <>Nykaa 랭킹에서 Dot &amp; Key: {dkS ? <><b>선크림 {dkS.place}위</b>(선크림 판매의 {pct(dkS.share, 0)})</> : "선크림 순위 없음"}{dkM ? `, 보습 ${dkM.place}위` : ""}{dkW ? `, 클렌저 ${dkW.place}위` : ""}.</>),
      nykaa: tr(<>&ldquo;Dot &amp; Key is <b>#1 in sunscreen</b>, #2 in moisturiser and #3 in face wash&rdquo; across Nykaa, Amazon, Flipkart and Blinkit (FY26).</>, <>&ldquo;Dot &amp; Key <b>선크림 1위</b>, 보습 2위, 클렌저 3위&rdquo; (Nykaa·Amazon·Flipkart·Blinkit 합산, FY26).</>),
      doc: tr("Investor presentation Q4 FY26", "투자자 자료 FY26 4분기"), url: DOC.q4fy26 },
    { key: "hon", topic: tr("Nykaa's own brands", "Nykaa 자체 브랜드"), big: pct(hon, 0),
      ours: tr(<>Nykaa&rsquo;s own brands take <b>{pct(hon, 0)}</b> of daily buying in the categories we track.{kayF?.place === 1 ? ` Kay Beauty leads foundation (${pct(kayF.share, 0)}).` : ""}{nyL?.place === 1 ? ` Nykaa Cosmetics leads lipstick (${pct(nyL.share, 0)}).` : ""}</>,
        <>Nykaa 자체 브랜드 = 추적 카테고리 일 판매의 <b>{pct(hon, 0)}</b>.{kayF?.place === 1 ? ` Kay Beauty 파운데이션 1위(${pct(kayF.share, 0)}).` : ""}{nyL?.place === 1 ? ` Nykaa Cosmetics 립스틱 1위(${pct(nyL.share, 0)}).` : ""}</>),
      nykaa: tr(<>House of Nykaa (beauty and fashion) passed <b>₹4,000 cr</b> of yearly GMV in Jul–Sep 2026 (run rate), up 40%; its beauty brands&rsquo; sales grew about 40%. In FY26 House of Nykaa beauty was ₹2,788 cr GMV, up 64%.</>, <>House of Nykaa(뷰티+패션) 2026년 7–9월 연환산 GMV <b>₹4,000 cr (6,400억원) 이상</b>, 40% 성장. 뷰티 브랜드 매출 약 40% 성장. FY26 House of Nykaa 뷰티 GMV ₹2,788 cr, 64% 성장.</>),
      doc: tr("Investor presentation Q2 FY27", "투자자 자료 FY27 2분기"), url: DOC.q2fy27 },
    { key: "derma", topic: tr("Derma brands", "더마 브랜드"), big: ceW ? `#${ceW.place}` : pct(derma, 0),
      ours: tr(<>{ceW ? <>Cetaphil is <b>#{ceW.place} in face wash</b> ({pct(ceW.share, 0)} of face-wash buying). </> : null}The global derma houses (Cetaphil, CeraVe, Bioderma, La Roche-Posay and others) take {pct(derma, 0)} of daily skincare buying in our categories.</>,
        <>{ceW ? <>Cetaphil: <b>클렌저 {ceW.place}위</b>(클렌저 판매의 {pct(ceW.share, 0)}). </> : null}글로벌 더마 브랜드(Cetaphil, CeraVe, Bioderma, La Roche-Posay 등) = 추적 카테고리 일 스킨케어 판매의 {pct(derma, 0)}.</>),
      nykaa: tr(<>&ldquo;Derma brands grew <b>40%</b> in FY26 and are 20% of skincare&rdquo; (Nykaa&rsquo;s own grouping, which also counts Indian derma brands).</>, <>&ldquo;더마 브랜드 FY26 <b>40%</b> 성장, 스킨케어의 20%&rdquo; (Nykaa 자체 분류, 인도 더마 브랜드 포함).</>),
      doc: tr("Investor presentation Q4 FY26", "투자자 자료 FY26 4분기"), url: DOC.q4fy26 },
    { key: "brands", topic: tr("Brands in our categories", "추적 카테고리 브랜드"), big: allBrands.toLocaleString("en-IN"),
      ours: tr(<><b>{allBrands}</b> brands sell in the {listCount} categories we track (Nykaa&rsquo;s own brand filter for each), {koreanInLists} of them Korean.</>, <>추적 {listCount}개 카테고리에서 <b>{allBrands}</b>개 브랜드 판매(카테고리별 Nykaa 브랜드 필터), 그중 K-뷰티 브랜드 {koreanInLists}개.</>),
      nykaa: tr(<>Nykaa launched <b>200+ new beauty brands</b> in FY26, 27 of them Korean. (The 6,000+ brands and 1,280 launches in the same presentation are Nykaa Fashion&rsquo;s.)</>, <>Nykaa FY26 신규 뷰티 브랜드 <b>200개 이상</b>, 그중 K-뷰티 27개. (같은 자료의 6,000개 이상·신규 1,280개는 Nykaa Fashion 수치.)</>),
      doc: tr("Investor presentation Q4 FY26", "투자자 자료 FY26 4분기"), url: DOC.q4fy26 },
    { key: "sales", topic: tr("Sales", "세일"), big: "",
      ours: tr(<>{homeDay0 ? <>Nykaa&rsquo;s homepage on {dayMonth(homeDay0)}: {salesNow.length ? <b>{salesNow.slice(0, 3).join(", ")}</b> : "no sale running"}.</> : "Homepage read nightly from 17 Oct."} The sale calendar is on Offers &amp; events.</>,
        <>{homeDay0 ? <>{dayMonth(homeDay0)} Nykaa 홈페이지: {salesNow.length ? <b>{salesNow.slice(0, 3).join(", ")}</b> : "진행 중인 세일 없음"}.</> : "홈페이지는 10월 17일부터 매일 수집."} 세일 일정은 Offers &amp; events 탭에서.</>),
      nykaa: tr(<>The Pink Summer Sale (May 2026) and the Birthday Sale drove Apr–Jun 2026; Pink Summer Sale GMV was about <b>40%</b> higher than a year earlier.</>, <>핑크 서머 세일(2026년 5월)·생일 세일이 2026년 4–6월 실적 견인. 핑크 서머 세일 GMV 약 <b>40%</b> 증가 (전년 대비).</>),
      doc: tr("Investor presentation Q1 FY27", "투자자 자료 FY27 1분기"), url: DOC.q1fy27 },
  ];

  /* ---------------- what changed: Innisfree, then Korean brands, then the market */
  const c0 = catsOn(m.ix, win.start); const c1 = catsOn(m.ix, win.end); const both = new Set([...c1].filter((c) => c0.has(c)));
  const p0 = placesOn(m.ix, m.dims, win.start, both); const p1 = placesOn(m.ix, m.dims, win.end, both);
  const placeMove = (b: string) => { const k1 = [...p1.keys()].find((x) => norm(x) === norm(b)); const k0 = [...p0.keys()].find((x) => norm(x) === norm(b)); return (k1 ? p1.get(k1)! : 0) - (k0 ? p0.get(k0)! : 0); };
  // today's count on the same basis as the change: the categories tracked on both days (audit 19 Oct: "8 today, as
  // many as on 19 Sep" compared all 15 lists today with 7 lists then)
  const nowIn = (b: string) => { const k = [...p1.keys()].find((x) => norm(x) === norm(b)); return k ? p1.get(k)! : 0; };
  const paidMove = (x: ListingMove) => x.why.some((r) => r.kind === "paid");
  const score = (x: ListingMove) => Math.abs(x.gain) / Math.sqrt(Math.max(1, Math.min(x.from ?? 100, x.to ?? 100)));
  const singles = moves.filter((x) => !isCombo(x.name) && x.from !== null && x.to !== null && !x.entered && !x.left);
  const anchor = tiers.pinned ?? "Innisfree";
  const seller = (b: string) => m.flow.filter((r) => norm(r.brand) === norm(b) && r.value > 0).sort((a, c) => c.value - a.value)[0] ?? null;
  const why = (x: ListingMove) => (x.why[0] ? tr(`; at the same time: ${x.why[0].text}`, `; 같은 시기: ${x.why[0].text}`) : tr("; nothing we track changed at the same time", "; 같은 시기 추적 항목 변화 없음"));
  const moveLine = (x: ListingMove) => tr(<><b>{x.brand}</b> {shortName(x.name, x.brand)} {x.gain > 0 ? "climbed" : "fell"} from #{x.from} to #{x.to} among {catName(x.subcategory).toLowerCase()}{why(x)}.</>,
    <><b>{x.brand}</b> {shortName(x.name, x.brand)}, {catName(x.subcategory)} #{x.from} → #{x.to} {x.gain > 0 ? "상승" : "하락"}{why(x)}.</>);

  // a headline sits next to a move only when it is about India and dated from two weeks before the period to its end
  const newsWindow = { from: new Date(+new Date(win.start) - 14 * 864e5).toISOString().slice(0, 10), to: win.end };
  type Item = { key: string; text: React.ReactNode; detail: React.ReactNode; news?: string; go?: { href: string; label: string } };
  const groups: { title: string; items: Item[] }[] = [];
  // 1. Innisfree
  const aSeller = seller(anchor); const aShare = aSeller ? brandRank(aSeller.subcategory, anchor) : null;
  const aMove = singles.filter((x) => norm(x.brand) === norm(anchor) && Math.abs(x.gain) >= 5).sort((a, b) => score(b) - score(a))[0];
  const aItems: Item[] = [{ key: "a1", text: tr(<><b>{anchor}</b> has {m.shelf.filter((r) => norm(r.brand) === norm(anchor)).length} products in today&rsquo;s top 100s across all {listCount} categories. In the {both.size} categories tracked since {dayMonth(win.start)}: {nowIn(anchor)}, {placeMove(anchor) === 0 ? "as many as" : `${Math.abs(placeMove(anchor))} ${placeMove(anchor) > 0 ? "more than" : "fewer than"}`} then.{aSeller && aShare ? <> Its best seller, {shortName(aSeller.name, anchor)}, gives it <b>{pct(aShare.share, 1)}</b> of all {catName(aSeller.subcategory).toLowerCase()} buying (#{aShare.place} brand there).</> : null}</>,
    <><b>{anchor}</b>: 오늘 전체 {listCount}개 카테고리 상위 100위 제품 {m.shelf.filter((r) => norm(r.brand) === norm(anchor)).length}개. {dayMonth(win.start)}부터 추적한 카테고리 {both.size}개 기준 {nowIn(anchor)}개 ({dayMonth(win.start)} 대비 {placeMove(anchor) === 0 ? "변화 없음" : `${placeMove(anchor) > 0 ? "+" : ""}${placeMove(anchor)}`}).{aSeller && aShare ? <> 베스트셀러 {shortName(aSeller.name, anchor)}로 {catName(aSeller.subcategory)} 판매 전체의 <b>{pct(aShare.share, 1)}</b>(브랜드 {aShare.place}위).</> : null}</>),
    detail: <BrandQuick brand={anchor} />, news: anchor, go: { href: "/analysis/", label: tr("K-beauty tab", "K-뷰티 탭") } }];
  if (aMove) aItems.push({ key: "a2", text: moveLine(aMove), detail: <ProductQuick pid={aMove.product_id} cat={aMove.subcategory} /> });
  groups.push({ title: anchor, items: aItems });
  // 2. Korean brands
  const korean = [...new Set(m.shelf.filter((r) => r.origin === "kbeauty").map((r) => r.brand))].filter((b) => norm(b) !== norm(anchor));
  const kMoves = korean.map((b) => ({ b, d: placeMove(b) })).sort((a, b) => b.d - a.d);
  const kUp = kMoves[0]?.d > 0 ? kMoves[0] : null; const kDown = kMoves[kMoves.length - 1]?.d < 0 ? kMoves[kMoves.length - 1] : null;
  const kClimb = singles.filter((x) => m.originOf(x.brand) === "kbeauty" && norm(x.brand) !== norm(anchor) && x.gain >= 5 && !paidMove(x)).sort((a, b) => score(b) - score(a))[0];
  const kItems: Item[] = [];
  if (kUp || kDown) kItems.push({ key: "k1", text: tr(<>{kUp ? <><b>{kUp.b}</b> gained the most products in those top 100s among Korean brands (+{kUp.d}, now {nowIn(kUp.b)})</> : null}{kUp && kDown ? "; " : ""}{kDown ? <><b>{kDown.b}</b> lost the most ({kDown.d}, now {nowIn(kDown.b)})</> : null}.</>,
    <>{kUp ? <>K-뷰티 브랜드 중 <b>{kUp.b}</b>: 상위 100위 제품 최다 증가(+{kUp.d}, 현재 {nowIn(kUp.b)})</> : null}{kUp && kDown ? "; " : ""}{kDown ? <><b>{kDown.b}</b> 최다 감소({kDown.d}, 현재 {nowIn(kDown.b)})</> : null}.</>), detail: <BrandQuick brand={(kUp ?? kDown)!.b} />, news: (kUp ?? kDown)!.b });
  if (kClimb) kItems.push({ key: "k2", text: moveLine(kClimb), detail: <ProductQuick pid={kClimb.product_id} cat={kClimb.subcategory} />, news: kClimb.brand });
  if (kItems.length) groups.push({ title: tr("Korean brands", "K-뷰티 브랜드"), items: kItems });
  // 3. the market
  // the market's biggest climb and fall leave out bought placements (a sponsored spot, a Nykaa pin): audit 19 Oct found
  // the "biggest climb" was a product Nykaa had pinned at #1
  const shown = new Set([aMove?.key, kClimb?.key].filter(Boolean));
  const climber = singles.filter((x) => x.gain >= 5 && !paidMove(x) && !shown.has(x.key)).sort((a, b) => score(b) - score(a))[0];
  const faller = singles.filter((x) => x.gain <= -5 && !paidMove(x) && !shown.has(x.key)).sort((a, b) => score(b) - score(a))[0];
  const homeDay = (home.data ?? []).reduce((a, x) => (x.scrape_date > a ? x.scrape_date : a), "");
  const liveSales = runs.filter((r) => r.end === homeDay && (r.kind === "sale" || r.kind === "campaign")).sort((a, b) => (a.kind === "sale" ? 0 : 1) - (b.kind === "sale" ? 0 : 1));
  const mItems: Item[] = [];
  if (climber) mItems.push({ key: "m1", text: <>{tr("Biggest climb not bought with a sponsored spot or a pin: ", "광고·고정 배치 제외 최대 상승: ")}{moveLine(climber)}</>, detail: <ProductQuick pid={climber.product_id} cat={climber.subcategory} />, news: climber.brand });
  if (faller) mItems.push({ key: "m2", text: <>{tr("Biggest fall not caused by a sponsored spot ending: ", "광고 종료 제외 최대 하락: ")}{moveLine(faller)}</>, detail: <ProductQuick pid={faller.product_id} cat={faller.subcategory} />, news: faller.brand });
  if (homeDay) mItems.push({ key: "m3", text: tr(<>Nykaa&rsquo;s homepage on {dayMonth(homeDay)}: {liveSales.length ? <b>{liveSales.map((r) => r.label).slice(0, 3).join(", ")}</b> : "no sale banner"}.</>, <>{dayMonth(homeDay)} Nykaa 홈페이지: {liveSales.length ? <b>{liveSales.map((r) => r.label).slice(0, 3).join(", ")}</b> : "세일 배너 없음"}.</>),
    detail: null, go: { href: "/offers/", label: tr("Offers & events", "프로모션·이벤트") } });
  if (mItems.length) groups.push({ title: tr("The whole market", "시장 전체"), items: mItems });

  const growthBar = (v: number | null) => v !== null && <span className="ml-2 inline-block h-1.5 rounded-full bg-[#c29a5b] align-middle" style={{ width: `${(v / 0.3) * 56}px` }} />;

  return (
    <Shell active="Overview" asOf={m.latest ?? undefined}>
      <PageHead eyebrow={tr("Brief · start here", "브리핑 · 여기서 시작")} title={tr("What you need to know", "핵심 요약")}
        sub={tr("What we track, Nykaa's own results, what the shelf shows backed by Nykaa's own statements, then what changed: Innisfree first, then K-beauty brands, then the whole market.", "추적 범위, Nykaa 공식 실적, 랭킹 데이터와 이를 뒷받침하는 Nykaa 발표, 그리고 달라진 점(Innisfree → K-뷰티 브랜드 → 시장 전체).")} />
      <SectionNav items={NAV()} />

      {/* v6 (owner 30 Nov 2026: "more graphics and depth"): the page's three headline facts as pictures first */}
      <section className="rise mt-8 grid gap-6 rounded-[20px] bg-surface p-5 shadow-lift ring-1 ring-line md:p-7 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-[13px] font-medium text-muted">{tr("Nykaa beauty GMV by year (Apr–Mar)", "Nykaa 뷰티 GMV, 연도별 (4월–3월)")}</div>
            <div className="text-[12.5px] text-muted">{tr(`${pct(threeYear, 0)} a year since FY23`, `FY23 이후 연 ${pct(threeYear, 0)}`)}</div>
          </div>
          <div className="mt-3">
            <BarsChart height={230} fmt={(v) => `₹${v.toLocaleString("en-IN")} cr`}
              data={years.map((y) => ({ key: y.fy, label: y.fy, value: y.gmv, top: `₹${(y.gmv / 1000).toFixed(1)}k cr`, tip: y.value !== null ? tr(`${signed(y.value)} on the year before · ${eok(y.gmv)}`, `전년 대비 ${signed(y.value)} · ${eok(y.gmv)}`) : eok(y.gmv) }))} />
          </div>
          <div className="mt-2 text-[12px] text-muted">{tr("Nykaa's investor presentations; latest quarter ", "Nykaa 투자자 자료; 최근 분기 ")}{lastQ.label} {signed(lastQ.value)}</div>
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:border-l xl:border-line xl:pl-7">
          <div>
            <div className="text-[13px] font-medium text-muted">{tr(`Who leads each of the ${cats.length} categories, by brand origin`, `${cats.length}개 카테고리 1위 브랜드의 출신`)}</div>
            <div className="mt-4 flex flex-wrap items-center gap-6">
              <Ring size={150} stroke={20} parts={originParts((o) => cats.filter((c) => brandsIn(c).ranked[0]?.o === o).length)} center={`${korLead.length}/${cats.length}`} centerLabel={tr("led by K-beauty", "K-뷰티 1위")} />
              <div className="min-w-[150px] flex-1"><RingLegend parts={originParts((o) => cats.filter((c) => brandsIn(c).ranked[0]?.o === o).length)} fmt={(v) => tr(`${v} ${v === 1 ? "category" : "categories"}`, `${v}개`)} /></div>
            </div>
          </div>
          <div className="grid gap-5 border-t border-line pt-5 sm:grid-cols-3">
            <HeroFigure label={tr("Korean share of top-100 products", "상위 100위 중 K-뷰티 제품")} value={pct(kProducts, 0)} sub={tr("all lists, today", "전체 목록, 오늘")} />
            <HeroFigure label={tr("Nykaa's own brands", "Nykaa 자체 브랜드")} value={pct(hon, 0)} sub={tr("of daily buying", "일 판매 비중")} />
            <HeroFigure label={tr("Brands selling", "판매 브랜드")} value={allBrands.toLocaleString("en-IN")} sub={tr(`${koreanInLists} Korean`, `K-뷰티 ${koreanInLists}개`)} />
          </div>
        </div>
      </section>

      <ActionSection id="scope" kicker={tr("What we track", "추적 범위")}
        title={scope ? tr(`Inside ${scope.lists} Nykaa categories: ${scope.selling.brands.toLocaleString("en-IN")} brands sell, ${scope.top100.brands} reach a top 100 today, ${scope.followed.brands} are followed month by month`, `Nykaa 카테고리 ${scope.lists}개 안: 판매 브랜드 ${scope.selling.brands.toLocaleString("en-IN")}개, 오늘 상위 100위 안 ${scope.top100.brands}개, 월별 추적 ${scope.followed.brands}개`) : tr("What we track", "추적 범위")}
        note={tr(<>We count two things, brands and products, in three groups. Every number on every tab comes from one of these groups, and each tab says which at the top. Read nightly since 13 Sep 2026{scope?.day ? `; latest ${dayMonth(scope.day)}` : ""}.</>,
          <>브랜드와 제품 두 가지를 세 그룹으로 집계. 모든 탭의 숫자는 이 중 한 단계에서 나오고, 각 탭 상단에 어느 단계인지 표시. 2026년 9월 13일부터 매일 밤 수집{scope?.day ? `, 최근 ${dayMonth(scope.day)}` : ""}.</>)}>
        <ScopePanel />
      </ActionSection>

      <ActionSection id="results" kicker={tr("Nykaa's official figures", "Nykaa 공식 실적")} title={tr(`Beauty GMV ₹${fyN.gmv.toLocaleString("en-IN")} cr (${eok(fyN.gmv)}) in FY26, growing ${pct(threeYear, 0)} a year since FY23; ${signed(lastQ.value)} in ${lastQ.label}`, `FY26 뷰티 GMV ₹${fyN.gmv.toLocaleString("en-IN")} cr (${eok(fyN.gmv)}), FY23 이후 연 ${pct(threeYear, 0)} 성장; ${lastQ.label} ${signed(lastQ.value)}`)}
        note={<>{tr("From FSN E-Commerce Ventures' investor documents; each row links to its PDF. ", "FSN E-Commerce Ventures 투자자 자료 기준, 행마다 원본 PDF 링크. ")}<PdfLink href={IR_PAGE}>{tr("All documents", "전체 자료")}</PdfLink>{tr(` Won at the planning rate ₹1 = ₩${KRW_PER_INR} (market rate on ${dayMonth(ECB_KRW_PER_INR.date)}: ₩${ECB_KRW_PER_INR.rate}, ECB).`, ` 원화는 기획 환율 ₹1 = ₩${KRW_PER_INR} 적용 (${dayMonth(ECB_KRW_PER_INR.date)} 시장 환율 ₩${ECB_KRW_PER_INR.rate}, ECB).`)}</>}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-[14px]">
              <thead><tr className="border-b border-line text-left text-[13px] text-muted"><th className="px-4 py-2.5">{tr("Year (Apr–Mar)", "연도 (4월–3월)")}</th><th className="px-2 text-right">{tr("Beauty GMV", "뷰티 GMV")}</th><th className="px-2 text-right">{tr("In won", "원화")}</th><th className="px-2">{tr("Growth", "성장률")}</th><th className="px-2 pr-4" /></tr></thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.fy} className="border-b border-line/60">
                    <td className="px-4 py-2 font-medium">{y.fy} <span className="text-[12px] font-normal text-muted">{y.label}</span></td>
                    <td className="px-2 py-2 text-right tabular">₹{y.gmv.toLocaleString("en-IN")} cr</td>
                    <td className="whitespace-nowrap px-2 py-2 text-right tabular text-ink-2">{eok(y.gmv)}</td>
                    <td className="whitespace-nowrap px-2 py-2 font-semibold tabular">{y.value !== null ? signed(y.value) : "–"}{growthBar(y.value)}</td>
                    <td className="px-2 py-2 pr-4 text-right text-[13px]"><PdfLink href={quarters.find((q) => q.fy === "Q4 FY26")!.url}>PDF</PdfLink></td>
                  </tr>))}
                <tr className="border-b border-line/60 bg-sunken/50"><td className="px-4 py-2 font-semibold">{tr("3-year growth rate", "3년 연평균 성장률")}</td><td colSpan={3} className="px-2 py-2 text-right font-semibold tabular">{tr(`${pct(threeYear, 1)} a year (FY23 → FY26, ×${(fyN.gmv / fy0.gmv).toFixed(1)})`, `연 ${pct(threeYear, 1)} (FY23 → FY26, ${(fyN.gmv / fy0.gmv).toFixed(1)}배)`)}</td><td className="px-2 pr-4 text-right text-[12px] text-muted">{tr("calculated", "계산")}</td></tr>
                <tr><td className="px-4 py-2 font-semibold">{tr("Latest 12 months", "최근 12개월")} <span className="text-[12px] font-normal text-muted">{last4[0]?.label} – {last4[last4.length - 1]?.label}</span></td><td className="px-2 py-2 text-right font-semibold tabular">₹{ttm.toLocaleString("en-IN")} cr</td><td className="whitespace-nowrap px-2 py-2 text-right tabular text-ink-2">{eok(ttm)}</td><td className="px-2 py-2 text-muted">–</td><td className="px-2 pr-4 text-right text-[12px] text-muted">{tr("4 quarters", "4개 분기 합")}</td></tr>
              </tbody>
            </table>
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-[14px]">
              <thead><tr className="border-b border-line text-left text-[13px] text-muted"><th className="px-4 py-2.5">{tr("Quarter", "분기")}</th><th className="px-2 text-right">{tr("Beauty GMV", "뷰티 GMV")}</th><th className="px-2 text-right">{tr("In won", "원화")}</th><th className="px-2">{tr("Nykaa vs a year earlier", "Nykaa 전년 대비")}</th><th className="px-2 pr-4" /></tr></thead>
              <tbody>{quarters.map((q) => (
                <Fragment key={q.fy}>
                  <tr className={`${q.note ? "" : "border-b border-line/60"}`}>
                    <td className="px-4 py-2 font-medium">{q.label} <span className="text-[12px] font-normal text-muted">{q.fy}</span></td>
                    <td className="px-2 py-2 text-right tabular">{q.gmv ? `₹${q.gmv.toLocaleString("en-IN")} cr` : "–"}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-right tabular text-ink-2">{q.gmv ? eok(q.gmv) : "–"}</td>
                    <td className="whitespace-nowrap px-2 py-2 font-semibold tabular">{q.value !== null ? signed(q.value) : <span className="font-normal text-muted">{tr("provisional", "잠정")}</span>}{growthBar(q.value)}</td>
                    <td className="px-2 py-2 pr-4 text-right text-[13px]"><PdfLink href={q.url}>PDF</PdfLink></td>
                  </tr>
                  {q.note && <tr><td colSpan={5} className="px-4 pb-2.5 text-[13px] text-ink-2">{q.note}</td></tr>}
                </Fragment>))}</tbody>
            </table>
          </Card>
        </div>
      </ActionSection>

      <ActionSection id="findings" kicker={tr("What the shelf shows, and what Nykaa says", "랭킹 데이터와 Nykaa의 발표")} title={tr(`Korean brands lead ${korLead.length} of ${cats.length} categories on Nykaa; Nykaa reports Korean brands grew 58% last year`, `K-뷰티 브랜드는 Nykaa ${cats.length}개 카테고리 중 ${korLead.length}곳에서 1위; Nykaa 발표 K-뷰티 브랜드 지난해 58% 성장`)}
        note={tr(<>Each card: what our data shows on Nykaa&rsquo;s shelf (<Def k="ratingFlow">share of buying</Def>, {dayMonth(span.start)}–{dayMonth(span.end)}), and what Nykaa itself reports in its investor documents, with the link.</>,
          <>각 카드: Nykaa 랭킹에서 당사 데이터가 보여주는 것(<Def k="ratingFlow">판매 점유율</Def>, {dayMonth(span.start)}–{dayMonth(span.end)}) + 이를 뒷받침하는 Nykaa 투자자 자료(링크 포함).</>)}>
        <div className="grid gap-3 md:grid-cols-2">
          {findings.map((f) => (
            <Card key={f.key} className="flex flex-col px-5 py-4">
              <div className="text-[13px] font-medium text-brand-2">{f.topic}</div>
              <div className="mt-1 flex items-start gap-4">
                {f.big && <div className="shrink-0 font-display text-[30px] font-semibold leading-none tabular"><CountUp text={f.big} /></div>}
                <p className="text-[14.5px] leading-relaxed text-ink">{f.ours}</p>
              </div>
              <div className="mt-3 rounded-xl bg-sunken px-4 py-3 text-[14px] leading-relaxed text-ink-2">
                <div className="mb-1 text-[13px] font-medium text-muted">{tr("Nykaa's documents", "Nykaa 공식 자료")}</div>
                {f.nykaa} <PdfLink href={f.url}>{f.doc}</PdfLink>
              </div>
            </Card>
          ))}
        </div>
      </ActionSection>

      <ActionSection id="changed" kicker={tr(`What changed · ${spanLabel(m.period.days)}`, `달라진 점 · ${spanLabel(m.period.days)}`)} title={tr(`${anchor} first, then Korean brands, then the whole market`, `${anchor} → K-뷰티 브랜드 → 시장 전체`)}
        note={tr(`Daily top 100s, ${dayMonth(win.start)}–${dayMonth(win.end)}. Products in the top 100 count only the ${both.size} categories tracked for the whole period. Moves use the middle of the first and last three days. Lines marked External are headlines about the brand in India from the same weeks, read nightly: context, not proof; none is shown when nothing related was found.`, `일별 상위 100위, ${dayMonth(win.start)}–${dayMonth(win.end)}. 상위 100위 제품 수는 기간 내내 추적한 ${both.size}개 카테고리 기준. 변화 = 처음·마지막 3일 중앙값. "외부" = 같은 시기 인도 관련 헤드라인. 참고일 뿐 증거 아님, 관련 소식이 없으면 표시 안 함.`)}>
        <div className="grid gap-5">
          {groups.map((g, gi) => (
            <div key={g.title}>
              <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-muted"><span className="grid h-5 w-5 place-items-center rounded-full bg-brand text-[12px] text-on-brand">{gi + 1}</span>{g.title}</div>
              <ol className="grid gap-2">
                {g.items.map((s) => (
                  <li key={s.key} className="rounded-xl bg-surface px-5 py-3.5 shadow-card ring-1 ring-line">
                    <div className="flex items-start gap-4">
                      <span className="min-w-0 flex-1 text-[15.5px] leading-relaxed">{s.text}</span>
                      {s.detail && <DetailsButton open={open === s.key} onClick={() => setOpen(open === s.key ? null : s.key)} />}
                      {s.go && <Link href={s.go.href} className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] text-ink-2 ring-1 ring-line hover:bg-sunken">{s.go.label} →</Link>}
                    </div>
                    {s.news && <ExternalNewsList brand={s.news} max={1} compact window={newsWindow} />}
                    {open === s.key && s.detail}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </ActionSection>

      <MethodNotes full parts={{
        sources: [
          tr(<>Nykaa&rsquo;s figures: FSN E-Commerce Ventures&rsquo; investor presentations, call transcripts and quarterly updates, linked on each row. Nothing from news is used for Nykaa&rsquo;s own figures.</>, <>Nykaa 수치: FSN E-Commerce Ventures 투자자 자료, 컨퍼런스콜 녹취록, 분기 업데이트(행마다 링크). Nykaa 자체 수치에 뉴스는 쓰지 않음.</>),
          tr(`Our data: Nykaa's top 100 in ${listCount} lists every night, Nykaa's brand filter for each list, Nykaa's homepage and brand offers (from 17 Oct).`, `당사 데이터: 매일 밤 Nykaa ${listCount}개 목록 상위 100위, 목록별 Nykaa 브랜드 필터, Nykaa 홈페이지와 브랜드 프로모션(10월 17일부터).`),
          tr("External headlines: Google News' search feed, read nightly for the main brands and the day's movers; a headline is shown only when it names the brand, is about India (India, an Indian city or Nykaa) and dates from two weeks before the period to its end.", "외부 헤드라인: Google News 검색 피드, 주요 브랜드와 당일 급변 브랜드를 매일 밤 수집. 브랜드 이름이 들어가고 인도 관련(인도·인도 도시·Nykaa)이며, 기간 2주 전부터 기간 끝까지의 헤드라인만 표시."),
        ],
        calc: [
          tr(`Won: ₹ crore × ${KRW_PER_INR} ÷ 10 = 억원 (planning rate ₹1 = ₩${KRW_PER_INR}). 3-year growth rate: (FY26 ÷ FY23)^(1/3) − 1. Latest 12 months: the last four reported quarters added.`, `원화: ₹ crore × ${KRW_PER_INR} ÷ 10 = 억원 (기획 환율 ₹1 = ₩${KRW_PER_INR}). 3년 연평균 성장률: (FY26 ÷ FY23)^(1/3) − 1. 최근 12개월: 최근 발표 4개 분기 합.`),
          ...BUYING_METHOD(m.flowSpan).calc,
          tr("Across categories (e.g. Nykaa's own brands' share): each category's buying is divided by its number of rating days, then added.", "카테고리 합계(예: Nykaa 자체 브랜드 비중): 카테고리별 판매를 평가 일수로 나눈 뒤 합산."),
        ],
        assume: [...BUYING_METHOD(m.flowSpan).assume, tr("Nykaa's claims are taken as stated; where Nykaa doesn't define a group (derma brands), we use our own list and say so.", "Nykaa 발표는 그대로 인용. Nykaa가 정의하지 않은 그룹(더마 브랜드)은 자체 목록을 쓰고 그렇게 명시.")],
        limits: [...BUYING_METHOD(m.flowSpan).limits, tr(`Our ${listCount} lists are about 1 in 8 of Nykaa's brands, so Nykaa-wide shares (derma, Nykaa's own brands) can differ from ours for that reason alone.`, `추적 ${listCount}개 목록은 Nykaa 브랜드의 약 8분의 1 → Nykaa 전체 비중(더마, 자체 브랜드)과는 이 이유만으로도 다를 수 있음.`)],
      }} />
    </Shell>
  );
}

export default function Page() { return <AuthGate><BriefPage /></AuthGate>; }
