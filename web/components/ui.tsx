import { tr } from "@/lib/i18n";

/* Shared building blocks (redesign v2, revamp 16 Nov 2026): pages compose these rather than hand-rolling a header, card or callout. */

/** Contour lines of a terraced tea field, drawn faintly behind a hero band (decoration only). */
function Contours() {
  return (
    <svg className="contours" viewBox="0 0 620 300" preserveAspectRatio="xMaxYMid slice" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <path key={i} d={`M-20 ${330 - i * 12} C 140 ${280 - i * 30}, 250 ${330 - i * 34}, 400 ${240 - i * 30} S 600 ${140 - i * 22}, 680 ${170 - i * 26}`} />
      ))}
    </svg>
  );
}

export function SectionHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-serif text-[25px] font-medium tracking-[-0.012em]">{title}</h2>
      {note && <p className="max-w-[720px] text-[14px] text-muted">{note}</p>}
    </div>
  );
}

/** Full-width hero band at the top of a page: eyebrow, headline, one sentence, key controls on the right.
 *  Must be the first child inside <Shell> so it can span the page edge to edge. */
export function PageHead({ title, sub, right, eyebrow }: { title: string; sub: React.ReactNode; right?: React.ReactNode; eyebrow?: string }) {
  return (
    <section className="bleed hero-wash border-b border-line">
      <Contours />
      <div className="mx-auto flex max-w-[1392px] flex-wrap items-end justify-between gap-x-10 gap-y-5 px-6 pb-9 pt-10 md:pb-11 md:pt-14">
        <div className="rise max-w-[900px]">
          {eyebrow && <div className="mb-3.5 flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.14em] text-brand-2"><span className="h-px w-7 bg-brand-2/50" />{eyebrow}</div>}
          <h1 className="font-serif text-[38px] font-medium leading-[1.05] tracking-[-0.02em] md:text-[52px]">{title}</h1>
          <p className="mt-4 max-w-[740px] text-[17px] leading-relaxed text-ink-2">{sub}</p>
        </div>
        {right}
      </div>
    </section>
  );
}

/** The page's single most important conclusion: a forest-green band. Children (points, links) sit under the headline. */
export function Verdict({ eyebrow, children, points, foot }: { eyebrow: React.ReactNode; children: React.ReactNode; points?: React.ReactNode[]; foot?: React.ReactNode }) {
  return (
    <section className="verdict rise rounded-[24px] bg-brand px-6 py-8 text-on-brand md:px-10 md:py-10">
      <Contours />
      <div className="flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.14em] text-tea"><span className="h-px w-7 bg-tea/60" />{eyebrow}</div>
      <p className="mt-3.5 max-w-[92ch] font-serif text-[23px] font-normal leading-[1.3] tracking-[-0.01em] md:text-[28px]">{children}</p>
      {!!points?.length && (
        <ul className="mt-5 max-w-[104ch] space-y-2 text-[15.5px] leading-snug text-on-brand-muted">
          {points.map((x, i) => <li key={i} className="flex gap-3"><span className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-tea" /><span className="min-w-0">{x}</span></li>)}
        </ul>
      )}
      {foot && <div className="mt-5 border-t border-on-brand/15 pt-4 text-[15px] leading-snug">{foot}</div>}
    </section>
  );
}

export function Stat({ value, label, sub, tone }: { value: string; label: string; sub?: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="stat h-full rounded-[16px] bg-surface px-5 pb-4 pt-[18px] shadow-card ring-1 ring-line">
      <div className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</div>
      <div className={`mt-3 font-display text-[38px] font-semibold leading-none tracking-[-0.025em] tabular ${tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : ""}`}>{value}</div>
      {sub && <div className="mt-2.5 text-[13.5px] leading-snug text-ink-2">{sub}</div>}
    </div>
  );
}

export function Insight({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[16px] bg-surface px-5 py-4 text-[15px] leading-relaxed shadow-card ring-1 ring-line">{children}</div>;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[16px] bg-surface shadow-card ring-1 ring-line ${className}`}>{children}</div>;
}

/** Pill toggle used for every filter (categories, keywords, heroes). Selected = forest green. */
export function pill(on: boolean, size: "sm" | "md" = "md") {
  const pad = size === "sm" ? "px-3 py-1 text-[13.5px]" : "px-3.5 py-1.5 text-[14px]";
  return `press rounded-full transition ${pad} ${on ? "bg-brand font-medium text-on-brand" : "bg-surface text-ink-2 ring-1 ring-line hover:text-ink hover:ring-line-2"}`;
}

/** Skeleton blocks instead of a bare "Loading…" line. */
export const Loading = ({ what }: { what: string }) => (
  <div className="mt-8" role="status" aria-live="polite">
    <div className="skeleton h-28 rounded-[20px]" />
    <div className="mt-3 grid gap-3 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24 rounded-[16px]" />)}</div>
    <div className="mt-3 text-[14px] text-muted">{tr(`Loading ${what}…`, `${what} 불러오는 중…`)}</div>
  </div>
);
