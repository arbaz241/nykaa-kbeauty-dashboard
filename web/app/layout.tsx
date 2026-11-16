import type { Metadata } from "next";
import { Figtree, Fraunces } from "next/font/google";
import "./globals.css";

// revamp 16 Nov 2026: Figtree for text and figures, Fraunces for page titles and finding sentences (both self-hosted by Next)
const body = Figtree({ variable: "--font-body", subsets: ["latin"] });
const headline = Fraunces({ variable: "--font-headline", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: "Nykaa Market Intelligence",
  description: "Brand and product intelligence for beauty on Nykaa India.",
  // open by link, not for search engines (owner, 18 Oct 2026)
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${headline.variable} h-full antialiased`}>
      {/* Korean font, split by unicode range so a page only downloads the Hangul it shows (public/fonts/pretendard) */}
      {/* eslint-disable-next-line @next/next/no-css-tags -- a static file in public/, not a module */}
      <head><link rel="stylesheet" href="/fonts/pretendard/pretendard.css" /></head>
      <body className="min-h-full bg-page text-ink">{children}</body>
    </html>
  );
}
