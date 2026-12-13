import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app/AppShell";
import { AppStateProvider } from "@/components/app/AppStateProvider";
import { PwaManager } from "@/components/app/PwaManager";
import { assetPath } from "@/lib/base-path";
import { SITE_URL } from "@/lib/seo";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: "Fretarium",
  description: "Privacy-first, offline guitar theory for the modern fretboard.",
  applicationName: "Fretarium",
  manifest: assetPath("/manifest.webmanifest"),
  icons: {
    icon: [
      { url: assetPath("/icons/icon.svg"), type: "image/svg+xml" },
      { url: assetPath("/icons/icon-192.png"), sizes: "192x192" },
    ],
    apple: assetPath("/icons/icon-192.png"),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3ead7" },
    { media: "(prefers-color-scheme: dark)", color: "#171511" },
  ],
};

const designContract = [
  "THESIS: Fretarium is a tactile guitar workbench, not a dashboard of generic cards.",
  "OWN-WORLD: paper, walnut grain, brass-amber tooling, fret-wire rules, and system typography.",
  "STORY: the musician recognizes an instrument-native tool and enters a focused theory task.",
  "FIRST VIEWPORT: a compact bench header, one immediate working surface, and route tabs within reach.",
  "FORM: brief-pinned workbench direction; no seed roll because the product world is explicitly approved.",
].join(" ");

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <span
          className="design-contract"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: `<!-- ${designContract} -->` }}
        />
        <Script src={assetPath("/theme-bootstrap.js")} strategy="beforeInteractive" />
        <AppStateProvider>
          <PwaManager />
          <AppShell>{children}</AppShell>
        </AppStateProvider>
      </body>
    </html>
  );
}
