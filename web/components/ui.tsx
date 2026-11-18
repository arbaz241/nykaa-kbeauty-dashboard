import { tr } from "@/lib/i18n";

/* Shared building blocks (redesign v2, revamp 16 Nov 2026, v3 18 Nov 2026): pages compose these rather than hand-rolling a header, card or callout. */

export function SectionHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-[20px] font-semibold tracking-[-0.02em]">{title}</h2>
      {note && <p className="max-w-[720px] text-[14px] text-muted">{note}</p>}
    </div>
  );
}

/** Page header (v3): title and one sentence on white with a fading dot grid, key controls on the right.
 *  Must be the first child inside <Shell> so it can span the page edge to edge. */
export function PageHead({ title, sub, right, eyebrow }: { title: string; sub: React.ReactNode; right?: React.ReactNode; eyebrow?: string }) {
  return (
    <section className="bleed page-head border-b border-line">
      <div className="mx-auto flex max-w-[1344px] flex-wrap items-end justify-between gap-x-10 gap-y-4 px-5 pb-7 pt-8 md:px-8 md:pb-8 md:pt-10">
        <div className="rise max-w-[860px]">
          {eyebrow && <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-surface/80 px-2.5 py-1 text-[12.5px] font-medium text-brand-2 ring-1 ring-line"><span className="h-1.5 w-1.5 rounded-full bg-rose" />{eyebrow}</div>}
          <h1 className="text-[32px] leading-[1.08] tracking-[-0.03em] md:text-[42px]">{title}</h1>
          {sub && <p className="mt-2.5 max-w-[720px] text-[16px] leading-relaxed text-ink-2">{sub}</p>}
        </div>
        {right}
      </div>
    </section>
  );
}

/** The page's single most important conclusion: a tea-washed panel with a forest rule. Children (points, links) sit
 *  under the headline. */
export function Verdict({ eyebrow, children, points, foot }: { eyebrow: React.ReactNode; children: React.ReactNode; points?: React.ReactNode[]; foot?: React.ReactNode }) {
  return (
    <section className="verdict rise rounded-2xl bg-tea-soft px-6 py-6 ring-1 ring-tea md:px-8 md:py-7">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-brand-2"><span className="h-2 w-2 rounded-full bg-rose" />{eyebrow}</div>
      <p className="display mt-2.5 max-w-[88ch] text-[21px] leading-[1.3] tracking-[-0.018em] text-ink md:text-[25px]">{children}</p>
      {!!points?.length && (
        <ul className="mt-4 grid max-w-[110ch] gap-x-8 gap-y-2 text-[14.5px] leading-snug text-ink-2 md:grid-cols-2">
          {points.map((x, i) => <li key={i} className="flex gap-2.5"><span className="mt-[0.5em] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-2/60" /><span className="min-w-0">{x}</span></li>)}
        </ul>
      )}
      {foot && <div className="mt-4 border-t border-tea pt-3.5 text-[14.5px] leading-snug text-ink">{foot}</div>}
    </section>
  );
}

export function Stat({ value, label, sub, tone }: { value: string; label: string; sub?: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="h-full rounded-xl bg-surface px-5 pb-4 pt-4 ring-1 ring-line">
      <div className="text-[13.5px] font-medium text-muted">{label}</div>
      <div className={`display mt-2 text-[34px] leading-none tracking-[-0.03em] tabular ${tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : ""}`}>{value}</div>
      {sub && <div className="mt-2.5 text-[13.5px] leading-snug text-ink-2">{sub}</div>}
    </div>
  );
}

export function Insight({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl bg-surface px-5 py-4 text-[15px] leading-relaxed ring-1 ring-line">{children}</div>;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-surface shadow-card ring-1 ring-line ${className}`}>{children}</div>;
}

/** Pill toggle used for every filter (categories, keywords, heroes). Selected = forest green. */
export function pill(on: boolean, size: "sm" | "md" = "md") {
  const pad = size === "sm" ? "px-2.5 py-1 text-[13.5px]" : "px-3 py-1.5 text-[14px]";
  return `press rounded-lg transition ${pad} ${on ? "bg-brand font-medium text-on-brand shadow-card" : "bg-surface text-ink-2 ring-1 ring-line hover:bg-sunken hover:text-ink"}`;
}

/** Skeleton blocks instead of a bare "Loading…" line. */
export const Loading = ({ what }: { what: string }) => (
  <div className="mt-8" role="status" aria-live="polite">
    <div className="skeleton h-28 rounded-2xl" />
    <div className="mt-3 grid gap-3 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div>
    <div className="mt-3 text-[14px] text-muted">{tr(`Loading ${what}…`, `${what} 불러오는 중…`)}</div>
  </div>
);
