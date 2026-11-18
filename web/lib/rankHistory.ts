import type { ShelfDay } from "./types";
import { median } from "./format";

/** Rank history (owner 16 Nov 2026: "how the rank for a particular product has moved over the time period that we have
 *  collected this data"). Every list's Nykaa position per product per collected day, read from the daily shelf rows the
 *  site already loads (web_shelf_daily): no new request. Positions are Nykaa's own, the same numbers the Top 100 shows. */

export interface CatHistory {
  /** every day this list was collected, oldest first */
  days: string[];
  /** product → its position on each of `days` (null = outside the top 100 that day) */
  rank: Map<string, (number | null)[]>;
  /** product → indices of `days` on which it sat in a sponsored slot */
  ad: Map<string, Set<number>>;
}
export type RankIndex = Map<string, CatHistory>;

const cache = new WeakMap<ShelfDay[], RankIndex>();

export function rankIndex(all: ShelfDay[]): RankIndex {
  const hit = cache.get(all); if (hit) return hit;
  const daySets = new Map<string, Set<string>>();
  for (const r of all) { let s = daySets.get(r.subcategory); if (!s) daySets.set(r.subcategory, (s = new Set())); s.add(r.scrape_date); }
  const out: RankIndex = new Map(); const at = new Map<string, Map<string, number>>();
  for (const [cat, s] of daySets) {
    const days = [...s].sort();
    out.set(cat, { days, rank: new Map(), ad: new Map() });
    at.set(cat, new Map(days.map((d, i) => [d, i])));
  }
  for (const r of all) {
    const h = out.get(r.subcategory)!; const i = at.get(r.subcategory)!.get(r.scrape_date)!;
    let xs = h.rank.get(r.product_id); if (!xs) h.rank.set(r.product_id, (xs = new Array<number | null>(h.days.length).fill(null)));
    xs[i] = r.rank;
    if (r.is_ad) { let a = h.ad.get(r.product_id); if (!a) h.ad.set(r.product_id, (a = new Set())); a.add(i); }
  }
  cache.set(all, out);
  return out;
}

/** The last `n` collected days of a list (all of them when `n` is null). */
export const windowStart = (h: CatHistory, n: number | null) => (n === null ? 0 : Math.max(0, h.days.length - n));

export interface Trend {
  /** positions over the window, oldest first */
  values: (number | null)[];
  /** places gained (+) or lost (−): the middle position of the window's first week against the middle of its last
   *  week (first and last three days when the window is under two weeks). Nykaa's order jumps day to day (the same
   *  product can sit at #74 one day and #7 the next), so a single day never decides a move. Null when the product
   *  was listed on too few days at either end (under 3 of the 7, or none of the 3). */
  gain: number | null;
  from: number | null; to: number | null;
  /** first day in the window it was listed, when that is after the window's opening days */
  entered: string | null;
  /** listed in the opening days but on none of the closing days */
  left: boolean;
  listedDays: number;
  /** days at each end the move is read from: 7 or 3 */
  ends: number;
}

const mid = (xs: (number | null)[]) => { const m = median(xs.filter((x): x is number => x !== null)); return m === null ? null : Math.round(m); };

export function trendOf(h: CatHistory, pid: string, n: number | null): Trend | null {
  const all = h.rank.get(pid); if (!all) return null;
  const s = windowStart(h, n); const values = all.slice(s);
  const ends = values.length >= 14 ? 7 : 3; const need = ends === 7 ? 3 : 1;
  const seen = (xs: (number | null)[]) => xs.filter((v) => v !== null).length;
  const head = values.slice(0, ends); const tail = values.slice(-ends);
  const from = seen(head) >= need ? mid(head) : null; const to = seen(tail) >= need ? mid(tail) : null;
  const first = values.findIndex((v) => v !== null);
  return {
    values, from, to, gain: from !== null && to !== null ? from - to : null,
    entered: first >= ends ? h.days[s + first] : null, left: from !== null && seen(tail) === 0,
    listedDays: seen(values), ends,
  };
}

/** A product's whole record on one list. */
export function recordOf(h: CatHistory, pid: string) {
  const xs = h.rank.get(pid); if (!xs) return null;
  let best = -1; let worst = -1; let first = -1; let last = -1; let listed = 0;
  xs.forEach((v, i) => {
    if (v === null) return;
    listed++; if (first < 0) first = i; last = i;
    if (best < 0 || v < xs[best]!) best = i;
    if (worst < 0 || v >= xs[worst]!) worst = i;
  });
  if (first < 0) return null;
  const since = xs.length - first;
  return {
    latest: xs[xs.length - 1], latestDay: h.days[h.days.length - 1], lastListed: { rank: xs[last]!, day: h.days[last] },
    best: { rank: xs[best]!, day: h.days[best] }, worst: { rank: xs[worst]!, day: h.days[worst] },
    first: h.days[first], listed, since, sponsored: h.ad.get(pid)?.size ?? 0,
  };
}

/** The middle of each day's past week (v4, owner 18 Nov 2026: the daily line zig-zagged and broke). Nykaa reshuffles
 *  its order day to day, so the chart line is the median of the days listed in the 7 days up to each day, drawn only
 *  where at least 3 of those 7 days were listed; the daily positions stay on the chart as dots. */
export function weeklyMiddle(values: (number | null)[], need = 3): (number | null)[] {
  return values.map((_, i) => {
    const w = values.slice(Math.max(0, i - 6), i + 1).filter((v): v is number => v !== null);
    return w.length >= need ? median(w) : null;
  });
}

/** Billboard-style row history (benchmark): the usual spot this week and last week (middle of the days listed in the
 *  last 7 collected days and the 7 before), the best place since collection began, and days in the top 100. */
export function rowHistory(h: CatHistory, pid: string) {
  const xs = h.rank.get(pid); if (!xs) return null;
  const listed = (a: (number | null)[]) => a.filter((v): v is number => v !== null);
  const tw = listed(xs.slice(-7)); const lw = listed(xs.slice(-14, -7)); const all = listed(xs);
  const first = xs.findIndex((v) => v !== null);
  return {
    thisWeek: tw.length ? Math.round(median(tw)!) : null, thisDays: tw.length,
    lastWeek: lw.length ? Math.round(median(lw)!) : null, lastDays: lw.length,
    best: all.length ? Math.min(...all) : null, days: all.length, of: xs.length, firstDay: first < 0 ? null : h.days[first],
  };
}
