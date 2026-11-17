import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

// v3 (owner 18 Nov 2026): one sans family for everything, Geist (vercel/geist-font, self-hosted by Next from the npm package)

export const metadata: Metadata = {
  title: "Nykaa Market Intelligence",
  description: "Brand and product intelligence for beauty on Nykaa India.",
  // open by link, not for search engines (owner, 18 Oct 2026)
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} h-full antialiased`}>
      {/* Korean font, split by unicode range so a page only downloads the Hangul it shows (public/fonts/pretendard) */}
      {/* eslint-disable-next-line @next/next/no-css-tags -- a static file in public/, not a module */}
      <head><link rel="stylesheet" href="/fonts/pretendard/pretendard.css" /></head>
      <body className="min-h-full bg-page text-ink">{children}</body>
    </html>
  );
}
