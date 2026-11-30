"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { clearCached } from "@/lib/persist";
import { DefinitionsButton } from "./Tiered";
import { useIsAdmin, useSession } from "./AuthGate";
import LangToggle from "./LangToggle";
import CommandMenu from "./CommandMenu";
import { ArrowLeftRight, BookOpen, ChartPie, House, ListOrdered, Menu, Settings, Sparkles, Tag, TrendingUp, X } from "lucide-react";
import { brandHref } from "./Links";
import { dayMonth, tr } from "@/lib/i18n";
import { noteSection, parseTrail, startTrail, subscribeTrail, trailText } from "@/lib/trail";

/** `label` is the page's id (pages pass it as `active`); `text` is what the reader sees; `group` is the side-menu
 *  heading it sits under. v4 (owner 18 Nov 2026, "the way you have grouped them doesn't really make sense"): grouped by
 *  the question the reader is asking, as Appfigures does (benchmark), with icons that say what the page holds. */
const NAV = () => [
  // the Brief is home; brand and product pages open from any name or from the search box
  { label: "Overview", text: tr("Brief", "브리핑"), href: "/overview/", icon: House, group: "" },
  { label: "Top 100", text: tr("Top 100", "상위 100위"), href: "/top100/", icon: ListOrdered, group: tr("Rankings", "랭킹") },
  { label: "Top by category", text: tr("Market share", "시장 점유율"), href: "/categories/", icon: ChartPie, group: tr("Rankings", "랭킹") },
  { label: "Analysis", text: tr("K-beauty brands", "K-뷰티 브랜드"), href: "/analysis/", icon: Sparkles, group: tr("Brands", "브랜드") },
  { label: "Competitive Analysis", text: tr("Compare brands", "브랜드 비교"), href: "/compare/", icon: ArrowLeftRight, group: tr("Brands", "브랜드") },
  { label: "Demand", text: tr("Demand & search", "수요·검색"), href: "/demand/", icon: TrendingUp, group: tr("Shoppers", "소비자") },
  { label: "Offers", text: tr("Offers & events", "프로모션·이벤트"), href: "/offers/", icon: Tag, group: tr("Shoppers", "소비자") },
];

/** The "N" tile (same mark as app/icon.svg). */
export function LogoMark({ size = 28, onDark }: { size?: number; onDark?: boolean }) {
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.52 }}
      className={`grid shrink-0 place-items-center rounded-[8px] font-semibold leading-none tracking-[-0.04em] ${onDark ? "bg-tea text-brand" : "bg-brand text-white"} display`}>N</span>
  );
}

/** Closes a popover on outside click or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", click); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open, close]);
  return ref;
}

function UserMenu() {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const email = session?.user.email ?? "";
  const guest = !!session?.user.is_anonymous;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={tr("Account menu", "계정 메뉴")} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}
        className="press grid h-9 w-9 place-items-center rounded-full bg-brand text-[13px] font-semibold text-on-brand hover:bg-brand-2">{guest ? "G" : email[0]?.toUpperCase() ?? "·"}</button>
      {open && (
        <div role="menu" className="rise absolute right-0 top-full z-40 mt-2 w-64 rounded-xl bg-surface p-1.5 shadow-pop ring-1 ring-line">
          <div className="truncate px-3.5 py-2.5 text-[14px] text-muted">{guest ? tr("Browsing as a guest", "게스트로 보는 중") : email}</div>
          {guest
            ? <a role="menuitem" href="/login/" className="block w-full rounded-xl px-3.5 py-2.5 text-left text-[15px] text-ink-2 hover:bg-sunken hover:text-ink">{tr("Sign in (admins)", "로그인 (관리자)")}</a>
            : <button role="menuitem" type="button" onClick={async () => { await clearCached(); await supabase().auth.signOut(); window.location.replace("/login/"); }}
                className="block w-full rounded-xl px-3.5 py-2.5 text-left text-[15px] text-ink-2 hover:bg-sunken hover:text-ink">{tr("Sign out", "로그아웃")}</button>}
        </div>
      )}
    </div>
  );
}

/** `active` is the tab's id; brand and product pages pass "auto" and keep the tab the reader came from highlighted
 *  (plan v4 trail, lib/trail). */
export default function Shell({ active: asked, asOf: rawAsOf, children }: { active: string; asOf?: string; children: React.ReactNode }) {
  const isAdmin = useIsAdmin();
  const isTab = asked !== "auto";
  const trailNow = useSyncExternalStore(subscribeTrail, trailText, () => null);
  const fromTab = isTab ? null : parseTrail(trailNow)?.tab ?? null;
  useEffect(() => { if (isTab) { const n = NAV().find((x) => x.label === asked); if (n) startTrail(asked, n.text); } }, [asked, isTab]);
  useEffect(() => {
    if (!isTab) return;
    // a brand or product link clicked on a tab page: remember the section it sat in (its "On this page" name)
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="/brand/"], a[href^="/product/"]'); if (!a) return;
      const sec = a.closest("section[id]") as HTMLElement | null;
      const navText = sec ? document.querySelector(`nav a[href="#${sec.id}"]`)?.lastChild?.textContent?.trim() : null;
      noteSection(sec?.id ?? null, navText || sec?.dataset.crumb || null);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isTab]);
  const active = isTab ? asked : fromTab ?? "Top by category";
  // pages pass either a formatted date or an ISO day; show ISO days as "12 Oct"
  const asOf = rawAsOf && /^\d{4}-\d{2}-\d{2}$/.test(rawAsOf) ? dayMonth(rawAsOf) : rawAsOf;
  const [menu, setMenu] = useState(false);
  const nav = isAdmin ? [...NAV(), { label: "Admin", text: tr("Admin", "관리"), href: "/admin/", icon: Settings, group: tr("Owner", "관리자") }] : NAV();
  const groups = [...new Set(nav.map((n) => n.group))];
  const here = nav.find((n) => n.label === active);
  const link = (n: { label: string; text: string; href: string; icon: React.ComponentType<{ className?: string }> }) => (
    <Link key={n.label} href={n.href} onClick={() => setMenu(false)} aria-current={n.label === active ? "page" : undefined}
      className={`rail-link flex items-center gap-3 rounded-lg px-2.5 py-[7px] text-[14px] transition ${n.label === active ? "bg-surface font-medium text-ink shadow-card ring-1 ring-line" : "text-ink-2 hover:bg-black/[0.035] hover:text-ink"}`}>
      <n.icon className={`h-[16px] w-[16px] shrink-0 ${n.label === active ? "text-brand" : "text-muted"}`} />{n.text}
    </Link>
  );
  const rail = (drawer: boolean) => (
    <>
      <Link href="/overview/" onClick={() => setMenu(false)} className="flex items-center gap-2.5 px-4 pb-4 pt-5" aria-label={tr("Nykaa Market Intelligence, home", "Nykaa Market Intelligence 홈")}>
        <LogoMark size={30} />
        <span className="leading-tight"><span className="display block text-[15px] tracking-[-0.02em] text-ink">Nykaa Market</span><span className="block text-[12px] text-muted">{tr("Beauty shelf tracker", "뷰티 진열 트래커")}</span></span>
      </Link>
      <div className="px-3 pb-4"><CommandMenu wide keys={!drawer} pages={nav.map((n) => ({ text: n.text, href: n.href, icon: n.icon }))} /></div>
      <nav aria-label={tr("Primary", "주 메뉴")} className="flex-1 space-y-5 overflow-y-auto px-3">
        {groups.map((g) => (
          <div key={g || "home"} className="space-y-0.5">
            {g && <div className="px-2.5 pb-1 text-[11.5px] font-medium tracking-[0.01em] text-faint">{g}</div>}
            {nav.filter((n) => n.group === g).map(link)}
            {/* the focus brand, one click from anywhere (benchmark: Appfigures pins "Your apps") */}
            {g === tr("Brands", "브랜드") && (
              <Link href={brandHref("Innisfree")} onClick={() => setMenu(false)} className="flex items-center gap-3 rounded-lg px-2.5 py-[7px] text-[14px] text-ink-2 hover:bg-black/[0.035] hover:text-ink">
                <span className="grid h-[16px] w-[16px] place-items-center"><span className="h-2 w-2 rounded-full bg-[#2c6e5a]" /></span>Innisfree
              </Link>
            )}
          </div>
        ))}
      </nav>
      <div className="m-3 border-t border-line px-1 pt-3.5 text-[12.5px] text-muted">
        <div className="flex items-center gap-2 font-medium text-ink"><span className="live-dot h-2 w-2 rounded-full bg-good" />{asOf ? tr(`Data as of ${asOf}`, `${asOf} 기준 데이터`) : tr("Refreshed every morning", "매일 아침 갱신")}</div>
        <div className="mt-1">{tr("Read from the Nykaa app every morning", "매일 아침 Nykaa 앱에서 수집")}</div>
        <DefinitionsButton className="mt-2 flex items-center gap-1.5 font-medium text-brand-2 hover:underline" />
      </div>
    </>
  );
  return (
    <div className="app">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{tr("Skip to content", "본문으로 건너뛰기")}</a>
      <aside className="rail fixed inset-y-0 left-0 z-40 hidden w-[240px] flex-col lg:flex">{rail(false)}</aside>
      {menu && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label={tr("Close menu", "메뉴 닫기")} onClick={() => setMenu(false)} className="cmdk-overlay absolute inset-0 bg-ink/30" />
          <aside className="rail cmdk-panel absolute inset-y-0 left-0 flex w-[272px] max-w-[85vw] flex-col">{rail(true)}</aside>
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-line bg-page/80 backdrop-blur-xl">
        <div className="flex h-14 items-center gap-3 px-5 md:px-8">
          <button type="button" aria-label={tr("Menu", "메뉴")} aria-expanded={menu} onClick={() => setMenu(!menu)} className="press -ml-1 grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-sunken lg:hidden">
            {menu ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
          <Link href="/overview/" className="lg:hidden" aria-label={tr("Home", "홈")}><LogoMark size={26} /></Link>
          <div className="hidden min-w-0 items-center gap-2 text-[14px] sm:flex">
            {here?.group && <><span className="text-muted">{here.group}</span><span className="text-faint">/</span></>}
            <span className="truncate font-medium text-ink">{here?.text ?? ""}</span>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <div className="lg:hidden"><CommandMenu keys={false} pages={nav.map((n) => ({ text: n.text, href: n.href, icon: n.icon }))} /></div>
            <LangToggle />
            <UserMenu />
          </div>
        </div>
        <span className="progress" aria-hidden />
      </header>
      <main id="main" className="page-grid pb-20">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1344px] flex-wrap items-start justify-between gap-x-12 gap-y-3 px-5 py-8 text-[13px] leading-relaxed text-muted md:px-8">
          <div className="max-w-[620px]">
            {tr("Built from public Nykaa India listings, reviews and search results, collected every night. Rankings are Nykaa's own order; shares and demand are derived from them.",
              "Nykaa 인도의 공개 상품 목록·리뷰·검색 결과를 매일 밤 수집해 구성. 순위는 Nykaa가 정한 순서, 점유율·수요는 이를 바탕으로 계산.")}
            <div className="mt-1.5">{tr("Visits to this site are recorded (IP address, browser and pages opened) and seen only by its owner.", "이 사이트 방문 기록(IP 주소, 브라우저, 열어 본 페이지)은 저장되며 사이트 소유자만 열람 가능.")}</div>
          </div>
          <div className="flex items-center gap-1.5 sm:text-right"><BookOpen className="h-3.5 w-3.5" aria-hidden />{tr("Prices in ₹ · ratings out of 5", "가격 단위 ₹ · 평점 5점 만점")}</div>
        </div>
      </footer>
    </div>
  );
}
