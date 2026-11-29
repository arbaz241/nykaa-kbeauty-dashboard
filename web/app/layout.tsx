import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// v5 (owner 29 Nov 2026: "cleaner, minimalist … still nice and easy to navigate"): one family, Inter, with its
// optical-size axis, so titles and big numbers draw in Inter Display (tighter, sharper) and text in Inter.
// Self-hosted by Next at build time, so pages make no extra requests.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", axes: ["opsz"] });

export const metadata: Metadata = {
  title: "Nykaa Market Intelligence",
  description: "Brand and product intelligence for beauty on Nykaa India.",
  // open by link, not for search engines (owner, 18 Oct 2026)
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      {/* Korean font, split by unicode range so a page only downloads the Hangul it shows (public/fonts/pretendard) */}
      {/* eslint-disable-next-line @next/next/no-css-tags -- a static file in public/, not a module */}
      <head><link rel="stylesheet" href="/fonts/pretendard/pretendard.css" /></head>
      <body className="min-h-full bg-page text-ink">{children}</body>
    </html>
  );
}
