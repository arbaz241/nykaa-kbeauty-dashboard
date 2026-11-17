"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { ArrowRight, Package, Search, Store } from "lucide-react";
import { brandHref, productHref } from "./Links";
import type { Page } from "./CommandMenu";
import { useShelfProducts } from "@/lib/data";
import { norm } from "@/lib/brands";
import { shortName } from "@/lib/format";
import { tr } from "@/lib/i18n";

/** The search dialog behind the top bar's box (CommandMenu): tabs, brands and products, keyboard first. */
export default function CommandDialog({ pages, close }: { pages: Page[]; close: () => void }) {
  return (
    <Command.Dialog open onOpenChange={(o) => { if (!o) close(); }} label={tr("Search", "검색")} shouldFilter={false} loop
      overlayClassName="cmdk-overlay fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]"
      contentClassName="cmdk-panel fixed left-1/2 top-[12vh] z-50 w-[min(640px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-2xl bg-surface shadow-pop ring-1 ring-line">
      <Results pages={pages} close={close} />
    </Command.Dialog>
  );
}

function Results({ pages, close }: { pages: Page[]; close: () => void }) {
  const [q, setQ] = useState("");
  const router = useRouter();
  const products = useShelfProducts();
  const { brands, prods } = useMemo(() => {
    const k = norm(q); if (k.length < 2) return { brands: [], prods: [] };
    const ps = products.data ?? [];
    const brands = [...new Set(ps.map((p) => p.brand))].filter((b) => norm(b).includes(k))
      .sort((a, b) => (norm(a).startsWith(k) ? 0 : 1) - (norm(b).startsWith(k) ? 0 : 1) || a.length - b.length).slice(0, 5);
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const prods = ps.filter((p) => words.every((w) => `${p.brand} ${p.name}`.toLowerCase().includes(w))).slice(0, 8);
    return { brands, prods };
  }, [q, products.data]);
  const shownPages = pages.filter((p) => !q || p.text.toLowerCase().includes(q.toLowerCase()));
  const go = (href: string) => { close(); router.push(href); };
  const item = "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[14.5px] text-ink-2 data-[selected=true]:bg-sunken data-[selected=true]:text-ink";
  const group = "px-2 pb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[12.5px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted";
  return (
    <>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search className="h-[18px] w-[18px] shrink-0 text-muted" aria-hidden />
        <Command.Input value={q} onValueChange={setQ} autoFocus placeholder={tr("Type a brand, product or tab", "브랜드·제품·탭 이름 입력")}
          className="h-14 w-full bg-transparent text-[16px] outline-none placeholder:text-faint focus-visible:outline-none" />
        <kbd className="rounded-md bg-sunken px-1.5 py-0.5 text-[11.5px] font-medium text-muted ring-1 ring-line">Esc</kbd>
      </div>
      <Command.List className="max-h-[min(460px,60vh)] overflow-y-auto pb-2">
        {q.length >= 2 && !brands.length && !prods.length && !shownPages.length && (
          <p className="px-5 py-6 text-[14px] text-muted">{products.data ? tr("Nothing seen on a tracked shelf by that name.", "추적 랭킹에서 찾을 수 없음.") : tr("Loading…", "불러오는 중…")}</p>
        )}
        {!!brands.length && (
          <Command.Group heading={tr("Brands", "브랜드")} className={group}>
            {brands.map((b) => (
              <Command.Item key={b} value={`brand ${b}`} onSelect={() => go(brandHref(b))} className={item}>
                <Store className="h-4 w-4 shrink-0 text-muted" aria-hidden /><span className="font-medium text-ink">{b}</span>
                <ArrowRight className="ml-auto h-4 w-4 opacity-40" aria-hidden />
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {!!prods.length && (
          <Command.Group heading={tr("Products", "제품")} className={group}>
            {prods.map((p) => (
              <Command.Item key={p.product_id} value={`product ${p.product_id}`} onSelect={() => go(productHref(p.product_id))} className={item}>
                <Package className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0 truncate">{shortName(p.name, p.brand)}</span>
                <span className="ml-auto shrink-0 text-[13px] text-muted">{p.brand}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {!!shownPages.length && (
          <Command.Group heading={tr("Tabs", "탭")} className={group}>
            {shownPages.map((p) => (
              <Command.Item key={p.href} value={`page ${p.href}`} onSelect={() => go(p.href)} className={item}>
                <p.icon className="h-4 w-4 shrink-0 text-muted" />{p.text}
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </>
  );
}
