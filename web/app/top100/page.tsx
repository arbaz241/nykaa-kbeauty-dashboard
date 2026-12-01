"use client";

import { useEffect, useMemo, useState } from "react";
import AuthGate from "@/components/AuthGate";
import { useOpenProduct, type ProductRef } from "@/components/ProductDrawer";
import Shell from "@/components/Shell";
import { Card, Loading, PageHead } from "@/components/ui";
import { ActionSection, SectionNav, ShowAll } from "@/components/Report";
import { Move, RankSpark, Thumb } from "@/components/RankHistory";
import { Missing, Points } from "@/components/Detail";
import { ORIGIN_LABEL, marketSet, norm } from "@/lib/brands";
import { useTiers } from "@/lib/tiers";
import { useNykaaShelf, useShelfDaily, useShelfProducts } from "@/lib/data";
import { rankIndex, rowHistory, trendOf, windowStart, type Trend } from "@/lib/rankHistory";
import { countsIn, nameHome } from "@/lib/market";
import { CATEGORIES, CATEGORY_LABEL, CATEGORY_URL, PER_SHEET, compact, inr, median, packMl, sheetCount, shortName } from "@/lib/format";
import type { ShelfRow } from "@/lib/types";
import { push } from "@/lib/group";
import { onePerRatingPool } from "@/lib/pools";
import { dayMonth, josa, tr } from "@/lib/i18n";
import { ChevronDown } from "lucide-react";
import { tx } from "@/lib/dict";
import PlacesGrid from "@/components/PlacesGrid";

type OriginKey = "all" | "kbeauty" | "local" | "global";
type Badge = "all" | "bestseller" | "new" | "paid";
const ORIGIN_CARDS = () => [
  { key: "kbeauty", title: tr("K-beauty brands", "K-뷰티 브랜드"), short: tr("K-beauty brands", "K-뷰티 브랜드"), tone: "#2c6e5a", chip: "bg-[#e4f0eb] text-[#1f5646]" },
  { key: "local", title: tr("Indian brands", "인도 브랜드"), short: tr("Indian brands", "인도 브랜드"), tone: "#e3b27c", chip: "bg-[#faefe2] text-[#8a5a22]" },
  { key: "global", title: tr("Global brands", "글로벌 브랜드"), short: tr("global brands", "글로벌 브랜드"), tone: "#a7b9cc", chip: "bg-[#e9eff5] text-[#3d5670]" },
] as const;
/** The tier tag's id (used in logic) and its wording. */
const TAG_WORD = (t: string) => tr(t, ({ Anchor: "기준", Focus: "주요", "Rival in its categories": "동일 카테고리 경쟁사", "Other K-beauty": "기타 K-뷰티" } as Record<string, string>)[t] ?? t);
const ORIGIN_CHIP: Record<string, string> = { kbeauty: "bg-[#e4f0eb] text-[#1f5646]", local: "bg-[#faefe2] text-[#8a5a22]", global: "bg-[#e9eff5] text-[#3d5670]", unknown: "bg-sunken text-muted" };
const spf = (name: string) => { const m = name.match(/SPF\s*(\d{2,3})/i); return m ? Number(m[1]) : null; };
const page = (rank: number) => Math.ceil(rank / 20);
/** MRP per 100 ml/g (per sheet for sheet masks), from the pack size, or from the name when Nykaa's listing leaves the
 *  size out (owner 20 Oct 2026: the sizes come from each product's own page from the 21 Oct run). */
const unit = (r: ShelfRow) => {
  const p = r.mrp ?? r.price; if (!p) return null;
  if (PER_SHEET.has(r.subcategory)) { const c = sheetCount(r.pack_size, r.name); return { v: p / c.n, per: tr("sheet", "장"), est: c.est }; }
  const ml = packMl(r.pack_size) ?? packMl(r.name); return ml ? { v: (p / ml) * 100, per: "100 ml/g", est: !packMl(r.pack_size) } : null;
};
const ref = (r: ShelfRow): ProductRef => ({ product_id: r.product_id, name: r.name, brand: r.brand, url: r.url, image: r.image_url, price: r.price, mrp: r.mrp, rating: r.rating, rating_count: r.rating_count, usp: r.usp_summary, phrases: r.review_key_phrases, splitup: r.review_splitup, madeIn: r.country_name, cat: r.subcategory });

function Stars({ v }: { v: number | null }) {
  if (v === null) return <Missing>{tr("no rating", "평점 없음")}</Missing>;
  return <span className="whitespace-nowrap tabular"><span className="text-[#d49a00]">★</span> {v.toFixed(1)}</span>;
}

/** Summary of one origin group within a category: the reference dashboard's three cards, in English and from our data. */
function originSummary(rs: ShelfRow[], total: number, isSunscreen: boolean) {
  if (!rs.length) return null;
  const prices = rs.map((r) => r.price ?? 0).filter((p) => p > 0).sort((a, b) => a - b);
  const q = (f: number) => prices[Math.min(prices.length - 1, Math.floor(f * (prices.length - 1)))];
  const byBrand = new Map<string, ShelfRow[]>(); rs.forEach((r) => push(byBrand, r.brand, r));
  const brands = [...byBrand.entries()].map(([b, g]) => ({ b, n: g.length, ratings: onePerRatingPool(g).reduce((a, r) => a + (r.rating_count ?? 0), 0), ranks: g.map((r) => r.rank).sort((x, y) => x - y) }));
  const mostReviewed = [...brands].sort((a, b) => b.ratings - a.ratings)[0];
  const mostListed = [...brands].sort((a, b) => b.n - a.n || a.ranks[0] - b.ranks[0])[0];
  const rated = rs.filter((r) => r.rating !== null);
  const spfs = isSunscreen ? rs.map((r) => spf(r.name)).filter((x): x is number => x !== null) : [];
  const spfMode = spfs.length ? [...new Set(spfs)].map((v) => ({ v, n: spfs.filter((x) => x === v).length })).sort((a, b) => b.n - a.n)[0] : null;
  const discounts = rs.map((r) => r.discount_pct ?? 0);
  return {
    n: rs.length, share: rs.length / Math.max(1, total), top20: rs.filter((r) => r.rank <= 20).length, best: Math.min(...rs.map((r) => r.rank)),
    band: prices.length ? [q(0.25), q(0.75)] as const : null, median: median(prices),
    mostReviewed, mostListed, avgRating: rated.length ? rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length : null,
    avgDiscount: discounts.reduce((a, b) => a + b, 0) / discounts.length, paid: rs.filter((r) => r.is_ad).length,
    spf: spfMode ? { ...spfMode, of: spfs.length } : null,
  };
}

/** Top 100 (owner 20 Oct 2026: "include the tab that contains the top 100 in every category… it was there before").
 *  The Round 1–4 "Top by category" page brought back as its own tab: each list exactly as the Nykaa app shows it,
 *  every one of its 100 places. Listings Nykaa files under another category stay in place, marked; one click hides them
 *  and renumbers, which is the ranking the Market tab's shares use. */
function TopPage() {
  const shelf = useNykaaShelf(); const open = useOpenProduct();
  const rows = useMemo(() => shelf.data ?? [], [shelf.data]);
  const set = useMemo(() => marketSet(rows), [rows]);
  const tiers = useTiers(useMemo(() => [...new Set(rows.map((r) => r.brand))], [rows]));
  // the shared tiering: anchor, focus brand, another tracked Korean brand, or a rival holding many places in the anchor's categories
  const tagOf = (b: string) => (tiers.isPinned(b) ? "Anchor" : tiers.isFocus(b) ? "Focus" : set.tier(b) === "rival" ? "Rival in its categories" : set.tier(b) ? "Other K-beauty" : null);
  const [cat, setCat] = useState<string>(() => { const c = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("cat"); return c && CATEGORIES.includes(c) ? c : CATEGORIES[0]; });
  useEffect(() => { window.history.replaceState(null, "", `?cat=${cat}`); }, [cat]);
  const [ownOnly, setOwnOnly] = useState(false);
  const [noAds, setNoAds] = useState(false);
  const [origin, setOrigin] = useState<OriginKey>("all");
  const [badge, setBadge] = useState<Badge>("all");
  const [concern, setConcern] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [inView, setInView] = useState(false);
  // benchmark (CoinMarketCap "Columns"): targets and pack size are one click away, so the table reads at a glance
  const [wide, setWide] = useState(false);
  // rank history (owner 16 Nov 2026): the daily rows load after the table is on screen and never hold it back
  const daily = useShelfDaily(); const names = useShelfProducts();
  const [span, setSpan] = useState<number | null>(30);
  const hist = useMemo(() => (daily.data ? rankIndex(daily.data).get(cat) ?? null : null), [daily.data, cat]);
  const trends = useMemo(() => { const m = new Map<string, Trend>(); if (hist) for (const pid of hist.rank.keys()) { const t = trendOf(hist, pid, span); if (t && t.listedDays) m.set(pid, t); } return m; }, [hist, span]);

  const catRows = useMemo(() => rows.filter((r) => r.subcategory === cat).sort((a, b) => a.rank - b.rank), [rows, cat]);
  // with ads hidden, positions are renumbered so they read as the order a shopper sees without sponsored slots
  const base = useMemo(() => {
    const list = catRows.filter((r) => (!noAds || !r.is_ad) && (!ownOnly || countsIn(r.subcategory, r.nykaa_l3, r.name)));
    return list.map((r, i) => ({ r, pos: noAds || ownOnly ? i + 1 : r.rank }));
  }, [catRows, noAds, ownOnly]);
  const elsewhere = catRows.filter((r) => !countsIn(r.subcategory, r.nykaa_l3, r.name)).length;
  const concerns = useMemo(() => {
    const c = new Map<string, number>(); catRows.forEach((r) => (r.concerns ?? []).forEach((x) => c.set(x, (c.get(x) ?? 0) + 1)));
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k]) => k);
  }, [catRows]);
  const shown = base.filter(({ r }) =>
    (origin === "all" || r.origin === origin) &&
    (badge === "all" || (badge === "bestseller" ? r.is_bestseller : badge === "new" ? r.is_new_tag : r.is_ad)) &&
    (!concern || (r.concerns ?? []).includes(concern)) &&
    (!inView || tiers.inSet(r.brand)) &&
    (!q || `${r.brand} ${r.name}`.toLowerCase().includes(q.toLowerCase())));
  const summaryRows = base.map((b) => b.r);
  const isSun = cat === "sunscreen";
  const anchorRows = catRows.filter((r) => norm(r.brand) === norm(set.anchor));

  const exportCsv = () => {
    const head = ["position", "nykaa_rank", "page", "origin", "brand", "product", "badges", "concerns", "mrp", "price", "discount_pct", "pack_size", "mrp_per_unit", "unit", "ratings", "rating", "url"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = shown.map(({ r, pos }) => [pos, r.rank, `P${page(r.rank)}`, ORIGIN_LABEL[r.origin], r.brand, r.name,
      [r.is_ad && "AD", r.is_bestseller && "BESTSELLER", r.is_new_tag && "NEW"].filter(Boolean).join(" "), (r.concerns ?? []).join("; "),
      r.mrp, r.price, r.discount_pct, r.pack_size, unit(r) ? Math.round(unit(r)!.v) : "", unit(r)?.per ?? "", r.rating_count, r.rating, r.url].map(esc).join(","));
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `nykaa-top100-${cat}-${rows[0]?.scrape_date ?? ""}.csv`; a.click();
  };

  const asOf = rows[0] ? dayMonth(rows[0].scrape_date) : undefined;
  const nav = useMemo(() => [{ id: "holds", label: tr("Who holds it", "누가 차지했나") }, { id: "moved", label: tr("What moved", "순위 변동") }, { id: "list", label: tr("All 100 places", "전체 100위") }], []);
  const since = hist ? hist.days[windowStart(hist, span)] : null;
  // climbers, fallers and new entries among today's organic places; products that left are named from the product list
  const movers = useMemo(() => {
    const now = catRows.filter((r) => !r.is_ad).flatMap((r) => { const t = trends.get(r.product_id); return t ? [{ r, t }] : []; });
    const here = new Set(catRows.map((r) => r.product_id)); const nameOf = new Map((names.data ?? []).map((p) => [p.product_id, p]));
    return {
      up: now.filter((x) => (x.t.gain ?? 0) >= 3).sort((a, b) => b.t.gain! - a.t.gain!),
      down: now.filter((x) => (x.t.gain ?? 0) <= -3).sort((a, b) => a.t.gain! - b.t.gain!),
      fresh: now.filter((x) => x.t.entered).sort((a, b) => a.r.rank - b.r.rank),
      gone: [...trends.entries()].filter(([pid, t]) => t.left && !here.has(pid)).sort((a, b) => a[1].from! - b[1].from!)
        .map(([pid, t]) => { const p = nameOf.get(pid); return { pid, from: t.from, brand: p?.brand ?? "", name: p ? shortName(p.name, p.brand) : tr(`product ${pid}`, `제품 ${pid}`) }; }),
    };
  }, [catRows, trends, names.data]);
  const spanChips = hist ? <Chips value={String(span) as "7" | "30" | "null"} onChange={(v) => setSpan(v === "null" ? null : Number(v))} options={[["7", tr("7 days", "7일")], ["30", tr("30 days", "30일")], ["null", tr(`All · since ${dayMonth(hist.days[0])}`, `전체 · ${dayMonth(hist.days[0])}부터`)]]} /> : null;
  return (
    <Shell active="Top 100" asOf={asOf}>
      <PageHead eyebrow={tr("Rankings · Top 100", "랭킹 · 상위 100위")} title={tr(`${CATEGORY_LABEL[cat]} top 100`, `${CATEGORY_LABEL[cat]} 상위 100위`)}
        sub={tr("In the order the Nykaa app shows it this morning, with who holds each place and how each product has moved. Who is winning on buying is on Market share.", "오늘 아침 Nykaa 앱 순서 그대로, 자리별 브랜드와 제품별 순위 변동. 판매 기준 승자는 시장 점유율 탭.")}
        right={<div className="flex flex-wrap items-end gap-3">
          {/* benchmark (Appfigures, Similarweb): one dropdown in place of a wall of category buttons */}
          <label className="flex flex-col gap-1 text-[12.5px] font-medium text-muted">{tr("List", "목록")}
            <span className="relative">
              <select value={cat} onChange={(e) => { setCat(e.target.value); setConcern(null); }}
                className="h-11 min-w-[230px] cursor-pointer appearance-none rounded-xl bg-surface pl-4 pr-10 text-[15px] font-semibold text-ink shadow-card ring-1 ring-line-2 transition hover:ring-brand-2">
                {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            </span>
          </label>
          <a href={CATEGORY_URL[cat]} target="_blank" rel="noreferrer" className="flex h-11 items-center rounded-xl px-3 text-[14px] font-medium text-ink-2 ring-1 ring-line hover:bg-sunken hover:text-ink">{tr("Open on Nykaa ↗", "Nykaa에서 보기 ↗")}</a>
        </div>} />
      {!shelf.data ? <Loading what={tr("the shelves", "랭킹 데이터")} /> : (
        <>
          <SectionNav items={nav} />

          <ActionSection id="holds" kicker={`${CATEGORY_LABEL[cat]} · ${tr("who holds the top 100", "상위 100위 점유")}${noAds ? tr(", sponsored slots removed", ", 광고 구좌 제외") : ""}${ownOnly ? tr(", other categories' listings removed", ", 다른 카테고리 제품 제외") : ""}`}
            title={(() => {
              const by = ORIGIN_CARDS().map((o) => ({ o, n: summaryRows.filter((r) => r.origin === o.key).length })).sort((a, b) => b.n - a.n);
              const best = summaryRows.find((r) => r.origin === "kbeauty");
              const fN = summaryRows.filter((r) => tiers.inSet(r.brand)).length;
              const bestPos = best ? base.find((b) => b.r === best)?.pos : null;
              const anchorPos = anchorRows.length ? base.find((b) => b.r === anchorRows[0])?.pos ?? anchorRows[0].rank : null;
              return tr(`${by[0].o.title} hold ${by[0].n} of the ${summaryRows.length} places (the ${tiers.focus.length + 1} focus brands hold ${fN})${best ? `; the top K-beauty product is ${best.brand} at #${bestPos}` : "; no K-beauty product ranks"}${anchorPos ? `, and ${set.anchor}'s best is #${anchorPos}` : `, and ${set.anchor} is not in this top 100`}.`,
                `상위 ${summaryRows.length}개 중 ${by[0].n}개가 ${by[0].o.title} (주요 브랜드 ${tiers.focus.length + 1}곳 ${fN}개)${best ? `. K-뷰티 최고 순위 제품은 ${best.brand} (#${bestPos})` : ". 순위에 든 K-뷰티 제품 없음"}${anchorPos ? `, ${set.anchor} 최고 순위는 #${anchorPos}` : `, ${josa(set.anchor, "은/는")} 이 상위 100위에 없음`}`);
            })()}>
          <PlacesGrid rows={base} anchor={set.anchor} onOpen={(r) => open(ref(r))} />
          <section className="mt-5 grid gap-4 lg:grid-cols-3">
            {ORIGIN_CARDS().map((o) => {
              const g = summaryRows.filter((r) => r.origin === o.key); const s = originSummary(g, summaryRows.length, isSun);
              const anchorHere = o.key === "kbeauty" ? anchorRows.filter((r) => !noAds || !r.is_ad) : [];
              return (
                <div key={o.key} className="rounded-[14px] bg-surface p-5 shadow-card ring-1 ring-line">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-display text-[16px] font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: o.tone }} />{o.title}</span>
                    {s && <span className="text-[12.5px] font-medium text-muted tabular">{tr(`${s.n} listings`, `${s.n}개`)} · <span className="text-ink">{Math.round(s.share * 100)}%</span></span>}
                  </div>
                  {/* v5: the origin's share of this top 100 as a thin bar in its colour, in place of the coloured top edge */}
                  {s && <div className="mt-3 h-1 rounded-full bg-sunken"><div className="h-1 rounded-full" style={{ width: `${Math.max(2, s.share * 100)}%`, background: o.tone }} /></div>}
                  {!s ? <p className="mt-3 text-[14px] text-muted">{tr(`No ${o.short} in this top 100.`, `이 상위 100위에 ${o.short} 없음.`)}</p> : (
                    <>
                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
                        <div><dt className="text-muted">{tr("Price band", "가격대")}</dt><dd className="font-display text-[17px] font-semibold tabular">{s.band ? `${inr(s.band[0])}–${inr(s.band[1])}` : <Missing>{tr("no prices", "가격 없음")}</Missing>}</dd><dd className="text-[12px] text-muted">{tr("middle half of listings", "제품 중간 50%")}</dd></div>
                        <div><dt className="text-muted">{tr("Placement", "순위")}</dt><dd className="font-display text-[17px] font-semibold tabular">{tr(`${s.top20} in top 20`, `상위 20위 ${s.top20}개`)}</dd><dd className="text-[12px] text-muted">{tr("best", "최고")} #{s.best}{s.paid ? tr(` · ${s.paid} paid slot${s.paid === 1 ? "" : "s"}`, ` · 광고 ${s.paid}자리`) : ""}</dd></div>
                        <div><dt className="text-muted">{tr("Most reviewed", "리뷰 최다")}</dt><dd className="font-display text-[16px] font-semibold">{s.mostReviewed.b}</dd><dd className="text-[12px] text-muted">{tr(`${compact(s.mostReviewed.ratings)} ratings across ${s.mostReviewed.n} (sizes counted once)`, `${s.mostReviewed.n}개 제품 평가 ${compact(s.mostReviewed.ratings)}건 (용량별 중복 제외)`)}</dd></div>
                        <div><dt className="text-muted">{tr("Most listings", "제품 수 최다")}</dt><dd className="font-display text-[16px] font-semibold">{s.mostListed.b}</dd><dd className="text-[12px] text-muted">{tr(`${s.mostListed.n} of ${s.n}`, `${s.n}개 중 ${s.mostListed.n}개`)} · {tr("ranks", "순위")} {s.mostListed.ranks.slice(0, 4).map((x) => `#${x}`).join(", ")}</dd></div>
                        <div><dt className="text-muted">{tr("Avg rating · discount", "평균 별점 · 할인율")}</dt><dd className="font-display text-[16px] font-semibold tabular">{s.avgRating ? `★ ${s.avgRating.toFixed(2)}` : tr("no rating", "평점 없음")} · {Math.round(s.avgDiscount)}%</dd></div>
                        {s.spf ? <div><dt className="text-muted">{tr("Usual SPF", "주된 SPF")}</dt><dd className="font-display text-[16px] font-semibold tabular">SPF {s.spf.v}</dd><dd className="text-[12px] text-muted">{tr(`${s.spf.n} of ${s.spf.of} that state one`, `SPF 표기 제품 ${s.spf.of}개 중 ${s.spf.n}개`)}</dd></div>
                          : <div><dt className="text-muted">{tr("Typical price", "보통 가격")}</dt><dd className="font-display text-[16px] font-semibold tabular">{inr(s.median)}</dd></div>}
                      </dl>
                      <Points className="mt-4 border-t border-line pt-3 text-[13.5px] text-ink-2" items={[
                        <><b className="text-ink">{s.mostReviewed.b}</b>: {tr(`most ratings (${compact(s.mostReviewed.ratings)}, ranks ${s.mostReviewed.ranks.slice(0, 3).map((x) => `#${x}`).join(", ")})`, `평가 최다 (${compact(s.mostReviewed.ratings)}건, 순위 ${s.mostReviewed.ranks.slice(0, 3).map((x) => `#${x}`).join(", ")})`)}</>,
                        ...(s.mostListed.b !== s.mostReviewed.b ? [<><b className="text-ink">{s.mostListed.b}</b>: {tr(`most listings (${s.mostListed.n})`, `제품 수 최다 (${s.mostListed.n}개)`)}</>] : []),
                        (() => { const fb = new Map<string, number[]>(); g.filter((r) => tiers.inSet(r.brand) && !tiers.isPinned(r.brand)).forEach((r) => push(fb, r.brand, r.rank));
                          const xs = [...fb.entries()].sort((a, b) => b[1].length - a[1].length || Math.min(...a[1]) - Math.min(...b[1]));
                          return <><b className="text-ink">{tr("Focus brands here", "이 그룹의 주요 브랜드")}</b>: {xs.length ? xs.slice(0, 4).map(([b, rk]) => tr(`${b} ${rk.length} (best #${Math.min(...rk)})`, `${b} ${rk.length}개 (최고 #${Math.min(...rk)})`)).join(" · ") : tr("none", "없음")}{xs.length > 4 ? tr(` · +${xs.length - 4} more`, ` · +${xs.length - 4}곳`) : ""}</>; })(),
                        ...(o.key === "kbeauty" ? [<><b className="text-ink">{set.anchor}</b>: {anchorHere.length ? tr(`${anchorHere.length} listing${anchorHere.length === 1 ? "" : "s"}, ${anchorHere.map((r) => `#${r.rank}`).join(", ")}`, `${anchorHere.length}개, ${anchorHere.map((r) => `#${r.rank}`).join(", ")}`) : tr("not in this top 100", "이 상위 100위에 없음")}</>] : []),
                      ]} />
                    </>
                  )}
                </div>
              );
            })}
          </section>
          </ActionSection>

          <ActionSection id="moved" kicker={`${CATEGORY_LABEL[cat]} · ${tr("rank moves", "순위 변동")}${since ? tr(` since ${dayMonth(since)}`, ` · ${dayMonth(since)} 이후`) : ""}`} right={spanChips}
            note={tr("Nykaa's own position on this list, collected every day. Nykaa's order jumps from day to day (the same product can sit at #74 one day and #7 the next), so a move is the middle position of the period's first week against the middle of its last week (first and last three days on the 7-day view), and a product listed on fewer than 3 days of either week gets no move. Products in a sponsored slot today are left out of the three lists. New = first listed after the period's opening days. Dropped out = listed in the opening days, on none of the closing days.", "매일 수집한 이 목록의 Nykaa 순위. Nykaa 순위는 날마다 크게 흔들림 (같은 제품이 하루는 #74, 다음 날 #7) → 변동 = 기간 첫 주 중앙값 대비 마지막 주 중앙값 (7일 보기는 첫 3일 대비 마지막 3일), 어느 한쪽 주에 3일 미만 노출된 제품은 변동 없음 처리. 오늘 광고 구좌 제품은 세 목록에서 제외. 신규 = 기간 초 이후 처음 노출. 이탈 = 기간 초에 있었으나 기간 말에 하루도 없음.")}
            title={!hist ? tr("Reading each product's rank history…", "제품별 순위 이력 불러오는 중…")
              : movers.up[0] ? tr(`${movers.up[0].r.brand} climbed the most (#${movers.up[0].t.from} to #${movers.up[0].t.to}); ${movers.fresh.length} product${movers.fresh.length === 1 ? " is" : "s are"} new to this top 100 and ${movers.gone.length} dropped out.`,
                `${movers.up[0].r.brand} 상승 폭 최대 (#${movers.up[0].t.from} → #${movers.up[0].t.to}). 신규 진입 ${movers.fresh.length}개, 이탈 ${movers.gone.length}개`)
              : tr(`No product moved three places or more; ${movers.fresh.length} new to this top 100 and ${movers.gone.length} dropped out.`, `3계단 이상 움직인 제품 없음. 신규 진입 ${movers.fresh.length}개, 이탈 ${movers.gone.length}개`)}>
            {!hist ? <div className="grid gap-4 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-64 rounded-xl" />)}</div> : (
              <>
                <div className="grid gap-4 lg:grid-cols-3">
                  {([["up", tr("Climbed the most", "상승 폭 상위"), "bg-good", "bg-good-soft", movers.up], ["down", tr("Fell the most", "하락 폭 상위"), "bg-bad", "bg-bad-soft", movers.down], ["new", tr("New in the top 100", "신규 진입"), "bg-accent-strong", "bg-accent-soft", movers.fresh]] as const).map(([k, title, dot, wash, list]) => (
                    <Card key={k} className="overflow-hidden p-5">
                      {/* benchmark (CoinGecko "Trending" / "Top gainers"): each box wears its meaning as a soft colour band */}
                      <div className={`-mx-5 -mt-5 mb-2 flex items-center gap-2 px-5 py-3 text-[15px] font-semibold ${wash}`}><span className={`h-2 w-2 rounded-full ${dot}`} />{title}<span className="ml-auto text-[12.5px] font-medium text-ink-2 tabular">{list.length}</span></div>
                      <ShowAll items={[...list]} n={5} empty={<p className="py-3 text-[14px] text-muted">{tr("None in this period.", "이 기간에 없음.")}</p>} render={({ r, t }) => (
                        <button key={r.product_id} onClick={() => open(ref(r))} className="flex w-full items-center gap-3 border-t border-line/70 py-2.5 text-left first:border-t-0 hover:bg-hero">
                          <Thumb src={r.image_url} size={40} />
                          <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{r.brand}</span><span className="block truncate text-[12.5px] text-ink-2">{shortName(r.name, r.brand)}</span></span>
                          <span className="shrink-0 text-right"><RankSpark t={t} width={72} height={26} /><span className="block text-[12.5px] tabular text-ink-2">{t.from !== null && t.to !== null ? <>#{t.from} → <b className="text-ink">#{t.to}</b></> : <b className="text-ink">#{r.rank}</b>}</span></span>
                          <span className="w-[62px] shrink-0 text-right"><Move t={t} /></span>
                        </button>
                      )} />
                    </Card>
                  ))}
                </div>
                {movers.gone.length > 0 && (
                  <details className="group mt-4 rounded-xl bg-hero px-5 py-3.5 ring-1 ring-line">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] [&::-webkit-details-marker]:hidden">
                      <span className="h-2 w-2 rounded-full bg-faint" /><b>{tr(`${movers.gone.length} dropped out of the top 100`, `상위 100위 이탈 ${movers.gone.length}개`)}</b>
                      <span className="text-muted">{tr(`listed in the period's opening days, on none of its closing days`, `기간 초에 있었으나 기간 말에 하루도 없음`)}</span><span className="ml-auto text-muted transition group-open:rotate-90">›</span>
                    </summary>
                    <ul className="mt-3 grid gap-x-8 gap-y-1.5 text-[13.5px] md:grid-cols-2">
                      {movers.gone.map((g) => <li key={g.pid} className="flex items-baseline gap-2 border-t border-line/70 pt-1.5"><span className="w-12 shrink-0 text-muted tabular">{tr("was", "이전")} #{g.from}</span><span className="min-w-0"><b>{g.brand}</b> <span className="text-ink-2">{g.name}</span></span></li>)}
                    </ul>
                  </details>
                )}
              </>
            )}
          </ActionSection>

          <ActionSection id="list" kicker={`${CATEGORY_LABEL[cat]} · ${tr("the full list", "전체 목록")}`} right={spanChips} title={tr(`All ${base.length} places as Nykaa shows them, with each product's rank trend`, `Nykaa 노출 순서 그대로 ${base.length}개, 제품별 순위 추이 포함`)}
            note={tr(`Nykaa app ranking, top 100, collected ${asOf}. Positions are Nykaa's own; with a "hide" switch on, the list is renumbered and Nykaa's position shows underneath. Trend: Nykaa's position on each collected day of the chosen period; a higher line is nearer #1, a break is a day outside the top 100 and a dot is a day listed on its own. Click a row for its full rank history, demand and reviews.`, `Nykaa 앱 순위 상위 100위, ${asOf} 수집. 순위는 Nykaa 기준, 숨기기를 켜면 다시 번호를 매기고 Nykaa 순위는 아래 표시. 추이 = 선택 기간의 일별 Nykaa 순위 (선이 높을수록 1위에 가깝고, 끊긴 구간 = 100위 밖, 점 = 하루만 노출). 행을 누르면 전체 순위 이력·수요·리뷰`)}>
          <Card>
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Search brand or product", "브랜드 또는 제품 검색")} className="w-64 rounded-xl border border-line bg-page px-3.5 py-2 text-[14px] outline-none focus:border-accent-strong" />
              <button onClick={() => setNoAds(!noAds)} className={`rounded-full px-3.5 py-1.5 text-[13.5px] ring-1 transition ${noAds ? "bg-[#fbecea] text-bad ring-bad/40" : "text-ink-2 ring-line hover:bg-sunken"}`}>⊘ {tr("Hide sponsored slots", "광고 구좌 숨기기")}</button>
              {elsewhere > 0 && <button onClick={() => setOwnOnly(!ownOnly)} title={tr("Nykaa files these products under another category (or, with no label, their name says so); the Market tab counts them there", "Nykaa가 다른 카테고리로 분류한 제품(분류 없으면 상품명 기준). 시장 탭은 그 카테고리에서 집계")} className={`rounded-full px-3.5 py-1.5 text-[13.5px] ring-1 transition ${ownOnly ? "bg-brand text-on-brand ring-brand" : "text-ink-2 ring-line hover:bg-sunken"}`}>{tr(`Hide ${elsewhere} filed under another category`, `다른 카테고리 ${elsewhere}개 숨기기`)}</button>}
              <Chips value={origin} onChange={setOrigin} options={[["all", tr("All origins", "전체 국적")], ["kbeauty", tr("K-beauty", "K-뷰티")], ["local", tr("Indian", "인도")], ["global", tr("Global", "글로벌")]]} />
              <Chips value={badge} onChange={setBadge} options={[["all", tr("All", "전체")], ["bestseller", tr("Bestseller", "베스트셀러")], ["new", tr("New", "신상품")], ["paid", tr("Sponsored", "광고")]]} />
              <button onClick={() => setInView(!inView)} className={`rounded-full px-3.5 py-1.5 text-[13.5px] ring-1 transition ${inView ? "bg-brand text-on-brand ring-brand" : "text-ink-2 ring-line hover:bg-sunken"}`}>{tr("Focus brands only", "주요 브랜드만")}</button>
              <span className="ml-auto text-[13.5px] text-muted tabular"><b className="text-ink">{shown.length}</b> / {base.length} {tr("shown", "표시")}</span>
              <button onClick={() => setWide(!wide)} aria-pressed={wide} className={`rounded-lg px-3 py-1.5 text-[13.5px] ring-1 transition ${wide ? "bg-brand-soft text-brand ring-brand/30" : "text-ink-2 ring-line hover:bg-sunken"}`}>{wide ? tr("Fewer columns", "열 줄이기") : tr("More columns: targets, size", "열 더 보기: 고민·용량")}</button>
              <button onClick={exportCsv} className="rounded-lg px-3 py-1.5 text-[13.5px] text-ink-2 ring-1 ring-line hover:bg-sunken">⇩ CSV</button>
            </div>
            {concerns.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2.5 text-[13px]">
                <span className="mr-1 text-muted">{tr("Targets:", "타깃 고민:")}</span>
                {concerns.map((c) => <button key={c} onClick={() => setConcern(concern === c ? null : c)} className={`rounded-full px-2.5 py-1 ring-1 transition ${concern === c ? "bg-brand text-on-brand ring-brand" : "text-ink-2 ring-line hover:bg-sunken"}`}>{tx(c)}</button>)}
                <span className="ml-2 text-[12px] text-muted">{tr("from Nykaa’s product pages; products without them never match", "Nykaa 상품 페이지 표기 기준. 표기 없는 제품은 해당 없음")}</span>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] text-[14px]">
                <thead><tr className="border-b border-line text-left text-[13px] font-medium text-muted [&>th]:whitespace-nowrap">
                  <th className="px-4 py-3 text-right">#</th>
                  <th className="px-3 py-3">{tr("Product", "제품")}</th>
                  <th className="px-2 py-3">{tr("Trend", "추이")}{since ? <span className="font-normal"> · {tr(`since ${dayMonth(since)}`, `${dayMonth(since)} 이후`)}</span> : null}</th>
                  {/* benchmark (Billboard): every row carries its own history */}
                  <th className="px-2 py-3 text-right" title={tr("Middle of the days it was listed in the last 7 collected days", "최근 수집 7일 중 노출일의 중앙값")}>{tr("Usual spot", "보통 순위")}<div className="font-normal">{tr("this week", "이번 주")}</div></th>
                  <th className="px-2 py-3 text-right">{tr("Last", "지난")}<div className="font-normal">{tr("week", "주")}</div></th>
                  <th className="px-2 py-3 text-right">{tr("Best", "최고")}</th>
                  <th className="px-2 py-3 text-right">{tr("Days in", "상위 100")}<div className="font-normal">{tr("top 100", "노출일")}</div></th>
                  <th className="px-2 py-3">{tr("Badge", "배지")}</th>{isSun && <th className="px-2 py-3 text-right">SPF</th>}{wide && <th className="px-3 py-3">{tr("Targets", "타깃 고민")}</th>}
                  <th className="px-2 py-3 text-right">{tr("MRP · sells at", "정가 · 판매가")}</th>
                  {wide && <th className="px-2 py-3 text-right">{tr("Size · MRP per unit", "용량 · 단위 정가")}</th>}<th className="px-4 py-3 text-right">{tr("Rating · ratings", "별점 · 평가 수")}</th>
                </tr></thead>
                <tbody>
                  {shown.map(({ r, pos }) => {
                    const tag = tagOf(r.brand); const anchor = tag === "Anchor"; const t = trends.get(r.product_id) ?? null; const u = unit(r); const rh = hist ? rowHistory(hist, r.product_id) : null;
                    // today's place far from its usual one this week: shaded, so a one-day jump is not read as a real climb
                    const odd = !!rh?.thisWeek && rh.thisDays >= 4 && Math.abs(rh.thisWeek - r.rank) >= Math.max(10, r.rank);
                    return (
                      <tr key={r.product_id} onClick={() => open(ref(r))} className={`cursor-pointer border-b border-line/70 align-top transition-colors hover:bg-hero ${anchor ? "bg-tea-soft/60" : ""}`}>
                        <td className="px-4 py-3 text-right tabular"><b className="text-[17px] leading-none">{pos}</b><div className="mt-0.5 whitespace-nowrap text-[11.5px] text-muted">{pos !== r.rank ? `Nykaa #${r.rank} · ` : ""}{tr("page", "페이지")} {page(r.rank)}</div></td>
                        <td className="px-3 py-3"><div className="flex items-start gap-3">
                          <Thumb src={r.image_url} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5"><span className="font-semibold">{r.brand}</span><span className={`whitespace-nowrap rounded-full px-2 py-px text-[11.5px] font-semibold ${ORIGIN_CHIP[r.origin]}`}>{ORIGIN_LABEL[r.origin]}</span>{tag && <span className={`text-[13px] font-medium ${tag === "Focus" || tag === "Anchor" ? "text-accent-strong" : "text-muted"}`}>{TAG_WORD(tag)}</span>}</div>
                            <div className="mt-0.5 max-w-[440px] leading-snug text-ink-2">{shortName(r.name, r.brand)}</div>
                            {!countsIn(r.subcategory, r.nykaa_l3, r.name) && <div className="text-[12px] text-muted">{r.nykaa_l3 ? tr(`Nykaa files it under ${r.nykaa_l3}`, `Nykaa 분류: ${r.nykaa_l3}`) : tr(`No Nykaa label; by its name: ${nameHome(r.name) === "other" ? "not one of our categories" : CATEGORY_LABEL[nameHome(r.name) ?? ""] ?? "elsewhere"}`, `Nykaa 분류 없음, 상품명 기준: ${nameHome(r.name) === "other" ? "추적 카테고리 외" : CATEGORY_LABEL[nameHome(r.name) ?? ""] ?? "다른 카테고리"}`)}</div>}
                          </div>
                        </div></td>
                        <td className="px-2 py-3">{!hist ? <div className="skeleton h-[30px] w-[112px] rounded-md" /> : <div className="flex items-center gap-2.5"><RankSpark t={t} /><Move t={t} /></div>}</td>
                        <td className="px-2 py-3 text-right tabular">{!hist ? null : rh?.thisWeek ? <><span className={`rounded-md px-1.5 py-0.5 font-semibold ${odd ? "bg-sun-soft text-warn" : ""}`}>#{rh.thisWeek}</span>{rh.thisDays < 7 && <div className="mt-0.5 text-[11.5px] text-muted">{tr(`${rh.thisDays} of 7 days`, `7일 중 ${rh.thisDays}일`)}</div>}</> : <span className="text-[12.5px] text-muted">{tr("not listed", "순위 밖")}</span>}</td>
                        <td className="px-2 py-3 text-right tabular text-ink-2">{!hist ? null : rh?.lastWeek ? `#${rh.lastWeek}` : <span className="text-[12.5px] text-muted">{tr("not listed", "순위 밖")}</span>}</td>
                        <td className="px-2 py-3 text-right tabular text-ink-2">{rh?.best ? `#${rh.best}` : null}</td>
                        <td className="whitespace-nowrap px-2 py-3 text-right tabular text-ink-2">{rh ? <>{rh.days}<span className="text-muted"> / {rh.of}</span></> : null}</td>
                        <td className="px-2 py-3"><div className="flex flex-col items-start gap-1">
                          {r.is_ad && <span className="rounded bg-[#fff4d6] px-1.5 text-[11.5px] font-semibold text-[#8a6100]">{tr("SPONSORED", "광고")}</span>}
                          {r.is_bestseller && <span className="rounded bg-[#fce8f1] px-1.5 text-[11.5px] font-semibold text-[#b03a72]">{tr("BESTSELLER", "베스트셀러")}</span>}
                          {r.is_new_tag && <span className="rounded bg-[#e6effb] px-1.5 text-[11.5px] font-semibold text-[#1f5fae]">{tr("NEW", "신상품")}</span>}
                          {!r.is_ad && !r.is_bestseller && !r.is_new_tag && <span className="text-[12px] text-muted">{tr("none", "없음")}</span>}
                        </div></td>
                        {isSun && <td className="px-2 py-3 text-right tabular">{spf(r.name) ?? <Missing>{tr("not stated", "표기 없음")}</Missing>}</td>}
                        {wide && <td className="px-3 py-3"><div className="flex max-w-[200px] flex-wrap gap-1">{(r.concerns ?? []).slice(0, 3).map((c) => <span key={c} className="rounded-full bg-sunken px-2 py-0.5 text-[12px] text-ink-2">{tx(c)}</span>)}{!r.concerns?.length && <Missing>{tr("not listed", "표기 없음")}</Missing>}</div></td>}
                        <td className="whitespace-nowrap px-2 py-3 text-right tabular"><div className="font-semibold">{r.mrp ? inr(r.mrp) : inr(r.price)}</div>
                          <div className="text-[12.5px] text-muted">{r.price && r.mrp && r.price < r.mrp ? <>{tr("sells at", "판매가")} <span className="text-ink-2">{inr(r.price)}</span>{r.discount_pct ? <> · <span className="font-medium text-good">{tr(`${Math.round(r.discount_pct)}% off`, `${Math.round(r.discount_pct)}% 할인`)}</span></> : null}</> : tr("sells at MRP, no discount", "정가 판매, 할인 없음")}</div></td>
                        {wide && <td className="whitespace-nowrap px-2 py-3 text-right tabular"><div className="text-ink-2">{r.pack_size ?? (packMl(r.name) ? <span title={tr("Read from the product name; Nykaa's listing leaves the size out", "상품명 기준 용량 (Nykaa 목록에 미표기)")}>{packMl(r.name)} ml/g*</span> : <Missing>{tr("not on Nykaa's list", "Nykaa 목록에 없음")}</Missing>)}</div>
                          <div className="text-[12.5px] text-muted">{u ? <>₹{Math.round(u.v).toLocaleString("en-IN")}/{u.per}{u.est ? "*" : ""}</> : <Missing>{tr("no size", "용량 없음")}</Missing>}</div></td>}
                        <td className="whitespace-nowrap px-4 py-3 text-right"><Stars v={r.rating} />
                          <div className="text-[12.5px] text-muted tabular">{r.rating_count ? tr(`${r.rating_count.toLocaleString("en-US")} ratings`, `평가 ${r.rating_count.toLocaleString("en-US")}건`) : <Missing>{tr("none yet", "아직 없음")}</Missing>}</div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!shown.length && <p className="px-5 py-6 text-[14px] text-muted">{tr("Nothing matches these filters.", "필터에 맞는 제품 없음")}</p>}
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-line px-4 py-3 text-[12.5px] text-muted">
              <span>{tr(`Usual spot = the middle of the days a product was listed in the last 7 collected days (last week: the 7 before); shaded when today's place is far from it. Best = its best place since collection began. Days in top 100 = days listed out of days collected. `, `보통 순위 = 최근 수집 7일 중 노출일의 중앙값 (지난주 = 그 이전 7일), 오늘 순위와 차이가 크면 음영. 최고 = 수집 시작 이후 최고 순위. 상위 100 노출일 = 수집일 중 노출일. `)}{tr(`Nykaa app ranking, top 100, collected ${asOf}. ▲▼ = places gained or lost over the chosen period (middle position of its first week against the middle of its last week; under three places reads as steady; "on N of M days" = listed too seldom to read a move). Click a row for its full rank history, demand and reviews.`, `Nykaa 앱 순위 상위 100위, ${asOf} 수집. ▲▼ = 선택 기간의 순위 상승·하락 (첫 주 중앙값 대비 마지막 주 중앙값, 3계단 미만은 유지, "M일 중 N일" = 노출 일수가 적어 변동 판단 불가). 행을 누르면 전체 순위 이력·수요·리뷰`)}</span>
              <span>{tr("Origin: brand classification · Badges: Nykaa’s own tags on the listing · * size read from the product name (Nykaa’s list leaves it out; from 21 Oct it comes from each product’s own page)", "국적: 브랜드 분류 · 배지: 상품에 붙은 Nykaa 태그 · * 상품명에서 읽은 용량 (Nykaa 목록에 없음, 10월 21일부터 상품 페이지에서 채움)")}</span>
            </div>
          </Card>
          </ActionSection>
        </>
      )}
    </Shell>
  );
}

function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex rounded-full bg-sunken p-0.5 ring-1 ring-line">
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} className={`rounded-full px-3 py-1 text-[13.5px] transition ${value === v ? "bg-surface font-medium text-ink shadow-card" : "text-ink-2 hover:text-ink"}`}>{l}</button>
      ))}
    </div>
  );
}

export default function Page() {
  return <AuthGate><TopPage /></AuthGate>;
}
