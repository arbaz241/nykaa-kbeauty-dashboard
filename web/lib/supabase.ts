"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { mutate } from "swr";
import { HIDDEN_CATEGORIES } from "./format";
import { readCached, writeCached } from "./persist";

let client: SupabaseClient | null = null;

/** Browser Supabase client. The anon key is public by design; row-level security limits reads to signed-in users. */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}

/** A stable sort per view, so consecutive pages neither overlap nor skip rows (Postgres guarantees no order
 *  without one). Columns are the view's natural key. */
const ORDER: Record<string, string[]> = {
  web_latest_shelf: ["subcategory", "rank", "product_id"],
  web_review_months: ["product_id", "month"],
  web_latest_search: ["query", "sample", "rank", "product_id"],
  web_latest_assortment: ["brand"],
  web_brand_catalog: ["brand", "product_id"],
  web_share_daily: ["scrape_date", "subcategory", "origin"],
  web_brand_daily: ["scrape_date", "brand", "subcategory"],
  web_search_history: ["scrape_date", "query", "sample", "rank", "product_id"],
  web_suggestions_latest: ["seed", "kind", "position"],
  web_suggestion_history: ["scrape_date", "seed", "position"],
  web_movement: ["category", "product_id"],
  web_brand_shares: ["scrape_date", "brand"],
  web_product_demand: ["product_id"],
  web_availability: ["brand", "product_id"],
  web_category_coverage: ["category"],
  web_thumbnails: ["product_id"],
  web_usp_products: ["product_id"],
  web_usp_comparisons: ["anchor_product_id"],
  // Round 4 (migration 025)
  web_shelf_daily: ["scrape_date", "subcategory", "rank", "product_id"],
  web_shelf_products: ["product_id"],
  web_category_stats: ["scrape_date", "subcategory"],
  web_category_brands: ["subcategory", "brand"],
  web_homepage_features: ["scrape_date", "section", "position"],
  web_brand_offers: ["scrape_date", "brand", "offer_id"],
  // plan v4 (migration 026)
  web_review_counts: ["scrape_date", "product_id"],
  web_external_news: ["brand", "published_at", "url"],
  // migration 031
  web_pinned_days: ["scrape_date", "subcategory", "product_id"],
  // migration 032
  web_review_read: ["product_id"],
  // migration 033: reviews written in the calibration window (adjusted reviews)
  web_review_window: ["product_id"],
  // migration 034: monthly reviews after the burst cut (adjusted reviews only)
  web_review_capped: ["product_id", "month"],
  brand_classification: ["brand"],
  // read only when the site is in Korean, so it has no nightly copy and is not prefetched with the tabs
  ko_dictionary: ["en"],
};

/** Rows of hidden lists (format.ts HIDDEN_CATEGORIES) never reach the pages. */
function shown<T>(rows: T[]): T[] {
  return rows.filter((r) => { const c = (r as { subcategory?: unknown; category?: unknown }).subcategory ?? (r as { category?: unknown }).category; return !(typeof c === "string" && HIDDEN_CATEGORIES.has(c)); });
}

/** Views with a ready-made nightly copy (migration 020, web_<view>_snap); whole-view reads go to the copy. */
const SNAPSHOT = new Set(Object.keys(ORDER).filter((v) => v.startsWith("web_")));

const memory = new Map<string, unknown[]>();
const inflight = new Map<string, Promise<unknown[]>>();
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

/** Every row of a view. Opens on this browser's saved copy when there is one (lib/persist) and fetches the fresh
 *  rows behind it; when they differ, the pages re-read them (one revalidation for all views that changed). */
export function fetchAll<T>(view: string, columns = "*", pageSize = 1000): Promise<T[]> {
  const key = `${view}|${columns}`;
  if (memory.has(key)) return Promise.resolve(memory.get(key) as T[]);
  if (!inflight.has(key)) {
    const fresh = () => (SNAPSHOT.has(view) && columns === "*" ? fromBundle<T>(view) : fetchFresh<T>(view, columns, pageSize)).then((all) => { const rows = shown(all); memory.set(key, rows); writeCached(key, rows); return rows; });
    inflight.set(key, (async () => {
      const cached = await readCached<T>(key); const saved = cached ? shown(cached) : cached;
      if (!saved) return fresh();
      memory.set(key, saved);
      fresh().then((rows) => {
        if (JSON.stringify(rows) === JSON.stringify(saved)) return;
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => mutate(() => true), 200);
      }).catch(() => { /* keep showing the saved copy; the next visit tries again */ });
      return saved;
    })().finally(() => inflight.delete(key)));
  }
  return inflight.get(key) as Promise<T[]>;
}

/** Whole-view reads that start together (one page's hooks) go out as ONE request: web_bundle returns each view's
 *  ready-made JSON document (migration 021). The API serves only a few requests at a time, so ~30 paged reads
 *  queued for seconds. Any view the bundle cannot supply is read page by page as before. */
let queue: { view: string; resolve: (rows: never[]) => void; reject: (e: unknown) => void }[] = [];
let flushTimer: ReturnType<typeof setTimeout> | undefined;
function fromBundle<T>(view: string): Promise<T[]> {
  return new Promise<T[]>((resolve, reject) => {
    queue.push({ view, resolve: resolve as (rows: never[]) => void, reject });
    flushTimer ??= setTimeout(flush, 10); // the cache reads of one page finish a few ms apart
  });
}
async function flush() {
  const batch = queue; queue = []; flushTimer = undefined;
  const { data, error } = await supabase().rpc("web_bundle", { names: [...new Set(batch.map((b) => b.view))] });
  setTimeout(prefetchRest, 1500);
  for (const b of batch) {
    const doc = error ? undefined : (data as Record<string, Doc> | null)?.[b.view];
    // 29 Nov 2026: a bundle that runs out of time (8 s per request) used to send every view to page-by-page reads,
    // ~250 requests on the Top 100 page. Ask for that view's document alone first; page only if that fails too.
    if (doc) b.resolve(rowsOf(doc) as never[]);
    else (error && batch.length > 1 ? single(b.view) : Promise.resolve(null))
      .then((one) => one ?? fetchFresh<never>(b.view, "*", 1000)).then(b.resolve, b.reject);
  }
}
async function single(view: string): Promise<never[] | null> {
  const { data, error } = await supabase().rpc("web_bundle", { names: [view] });
  const doc = error ? undefined : (data as Record<string, Doc> | null)?.[view];
  return doc ? (rowsOf(doc) as never[]) : null;
}

/** Once a page has its data, fetch every other tab's in the background, so the next tab opens at once. 29 Nov 2026:
 *  in small groups, two at a time, once the browser is idle: all 30 documents in one request (23 MB) could run past
 *  the database's time limit and slowed the page the reader was on. */
let prefetched = false;
function prefetchRest() {
  if (prefetched) return;
  prefetched = true;
  const idle = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1000));
  const rest = [...SNAPSHOT].filter((v) => ![...memory.keys()].some((k) => k.startsWith(`${v}|`)));
  const groups: string[][] = [];
  for (let i = 0; i < rest.length; i += 4) groups.push(rest.slice(i, i + 4));
  const next = async (): Promise<void> => {
    const g = groups.shift(); if (!g) return;
    const { data, error } = await supabase().rpc("web_bundle", { names: g });
    for (const view of g) {
      const doc = error ? undefined : (data as Record<string, Doc> | null)?.[view];
      if (!doc || memory.has(`${view}|*`)) continue;
      const rows = shown(rowsOf(doc)); memory.set(`${view}|*`, rows); writeCached(`${view}|*`, rows);
    }
    return next();
  };
  idle(() => { next().catch(() => {}); next().catch(() => { /* each tab fetches its own when opened */ }); });
}

/** A bundle document: plain rows (021), or the compact column form (022) — one array per column, and a repeating
 *  text column as its distinct values ("k") plus each row's position in them ("i"). */
type Doc = unknown[] | { v: 2; n: number; c: Record<string, unknown[] | { k: unknown[]; i: (number | null)[] }> };
function rowsOf(doc: Doc): unknown[] {
  if (Array.isArray(doc)) return doc;
  const cols = Object.entries(doc.c).map(([name, v]) => [name, Array.isArray(v) ? v : v.i.map((i) => (i === null ? null : v.k[i]))] as const);
  const rows: Record<string, unknown>[] = new Array(doc.n);
  for (let r = 0; r < doc.n; r++) {
    const row: Record<string, unknown> = {};
    for (const [name, vals] of cols) row[name] = vals[r];
    rows[r] = row;
  }
  return rows;
}

/** Fetch every row of a view, paging past Supabase's 1,000-row response cap. The first page also returns the row
 *  count, so the remaining pages are requested together rather than one after another (review months was 15
 *  back-to-back pages, ~6.5 s). */
async function fetchFresh<T>(view: string, columns: string, pageSize: number): Promise<T[]> {
  let source = SNAPSHOT.has(view) ? `${view}_snap` : view;
  const page = async (from: number, count = false) => {
    let q = supabase().from(source).select(columns, count ? { count: "exact" } : undefined);
    for (const c of ORDER[view] ?? []) q = q.order(c);
    const { data, error, count: n } = await q.range(from, from + pageSize - 1);
    if (error) throw new Error(`${view}: ${error.message}`);
    return { rows: (data ?? []) as T[], n };
  };
  // the copy may not exist yet (migration 020 not applied): read the view itself
  const first = await page(0, true).catch((e) => { if (source === view) throw e; source = view; return page(0, true); });
  if (first.rows.length < pageSize) return first.rows;
  const total = first.n ?? 0;
  const starts: number[] = [];
  for (let from = pageSize; from < total; from += pageSize) starts.push(from);
  const rest = await Promise.all(starts.map((from) => page(from)));
  const out = [first.rows, ...rest.map((p) => p.rows)].flat();
  // the count can be stale if rows were added between requests: finish any tail one page at a time
  for (let from = pageSize * (starts.length + 1); out.length === from; from += pageSize) {
    const p = await page(from);
    out.push(...p.rows);
    if (p.rows.length < pageSize) break;
  }
  return out;
}
