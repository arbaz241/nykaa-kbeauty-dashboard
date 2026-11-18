import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";

// v4 (owner 18 Nov 2026, "too dull"): Inter for reading (rsms/inter, the most-used open UI face) and Bricolage
// Grotesque for titles and big numbers. Both self-hosted by Next at build time, so pages make no extra requests.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });

export const metadata: Metadata = {
  title: "Nykaa Market Intelligence",
  description: "Brand and product intelligence for beauty on Nykaa India.",
  // open by link, not for search engines (owner, 18 Oct 2026)
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable} h-full antialiased`}>
      {/* Korean font, split by unicode range so a page only downloads the Hangul it shows (public/fonts/pretendard) */}
      {/* eslint-disable-next-line @next/next/no-css-tags -- a static file in public/, not a module */}
      <head><link rel="stylesheet" href="/fonts/pretendard/pretendard.css" /></head>
      <body className="min-h-full bg-page text-ink">{children}</body>
    </html>
  );
}
