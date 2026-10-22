import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HireInPublic — Skills are easy to claim. Harder to prove.",
  description:
    "HireInPublic helps students and early-career professionals prove their skills through real projects, work history and evidence — and helps recruiters discover talent by demonstrated work across software, AI/ML, data science, research, cloud/DevOps, security and design.",
  applicationName: "HireInPublic",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "HireInPublic — Skills are easy to claim. Harder to prove.",
    description:
      "Public work records for students and early-career professionals, and evidence-based discovery for recruiters across multiple career tracks.",
    type: "website",
    siteName: "HireInPublic",
  },
  twitter: {
    card: "summary",
    title: "HireInPublic — Skills are easy to claim. Harder to prove.",
    description:
      "Public work records for students and early-career professionals, and evidence-based discovery for recruiters across multiple career tracks.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#090b0a" },
    { media: "(prefers-color-scheme: light)", color: "#f8f6f1" },
  ],
  colorScheme: "dark light",
};

/**
 * Runs before first paint to apply the saved/system theme and avoid a flash of
 * the wrong theme. Keep the storage key in sync with `ThemeToggle`.
 */
const themeInitScript = `(function(){try{var k="hireinpublic-theme";var s=window.localStorage.getItem(k);var t=s==="light"||s==="dark"?s:window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body
        className={`${newsreader.variable} ${plexSans.variable} ${plexMono.variable} font-sans`}
      >
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-canvas"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
