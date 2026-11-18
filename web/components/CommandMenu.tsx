"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Search } from "lucide-react";
import { tr } from "@/lib/i18n";

// the search code (cmdk and its dialog) is fetched the first time the box opens, so pages load no heavier than before
const CommandDialog = dynamic(() => import("./CommandDialog"), { ssr: false });

export interface Page { text: string; href: string; icon: React.ComponentType<{ className?: string }> }

/** v3 search (owner 18 Nov 2026): one box for tabs, brands and products, opened from the top bar, with ⌘K or "/".
 *  Brands and products are every product seen on a tracked shelf in the last 120 days (same list the old header box
 *  searched), loaded only once the box is opened. */
export default function CommandMenu({ pages, wide, keys = true }: { pages: Page[]; wide?: boolean; keys?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // only one copy on the page listens for the shortcut (the menu holds one, the small-screen top bar another)
    if (!keys) return;
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setOpen((o) => !o); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [keys]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={tr("Search brands, products and tabs", "브랜드·제품·탭 검색")}
        className={`press flex h-9 items-center gap-2 rounded-lg bg-sunken px-3 text-[14px] text-muted ring-1 ring-line transition hover:text-ink-2 hover:ring-line-2 ${wide ? "w-full" : "md:w-[300px]"}`}>
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <span className={`truncate ${wide ? "" : "hidden md:inline"}`}>{tr(wide ? "Search" : "Search brands and products", wide ? "검색" : "브랜드·제품 검색")}</span>
        <kbd className="ml-auto hidden rounded-md bg-surface px-1.5 py-0.5 font-sans text-[11.5px] font-medium text-muted ring-1 ring-line md:inline">⌘K</kbd>
      </button>
      {open && <CommandDialog pages={pages} close={() => setOpen(false)} />}
    </>
  );
}
