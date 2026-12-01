"use client";

import dynamic from "next/dynamic";

/** Charts that need Recharts load on their own, after the page's text, so a page never waits on the chart library
 *  (owner rule: the site must never get slower). The placeholder keeps the chart's height so nothing jumps. */

export const BarsChart = dynamic(() => import("./charts/BarsChart"), {
  ssr: false,
  loading: () => <div className="skeleton h-[200px] w-full rounded-xl" />,
});

export const BrandTreemap = dynamic(() => import("./charts/BrandTreemap"), {
  ssr: false,
  loading: () => <div className="skeleton h-[300px] w-full rounded-xl" />,
});

export const LinesChart = dynamic(() => import("./charts/LinesChart"), {
  ssr: false,
  loading: () => <div className="skeleton h-[260px] w-full rounded-xl" />,
});

export const BubbleChart = dynamic(() => import("./charts/BubbleChart"), {
  ssr: false,
  loading: () => <div className="skeleton h-[320px] w-full rounded-xl" />,
});
