"use client";

import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

/** One quiet moment of motion (v6): a headline figure counts up the first time it scrolls into view. Only the first
 *  number inside the text moves ("12 of 16", "#3", "₹14,954 cr" keep their words); reduced-motion users see the final
 *  figure at once. */
export function CountUp({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "-40px" });
  const still = useReducedMotion();
  const m = text.match(/^([^]*?)(\d[\d,]*\.?\d*)([^]*)$/);
  useEffect(() => {
    const el = ref.current;
    if (!el || !m || !seen || still) return;
    const [, pre, num, post] = m;
    const target = parseFloat(num.replace(/,/g, ""));
    const dec = num.includes(".") ? num.split(".")[1].length : 0;
    const grouped = num.includes(",");
    const show = (v: number) => {
      const s = grouped ? v.toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec);
      el.textContent = `${pre}${s}${post}`;
    };
    const c = animate(0, target, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: show });
    return () => c.stop();
  }, [seen, still, m?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className={className}>{text}</span>;
}
