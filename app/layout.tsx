import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Fretarium",
    template: "%s · Fretarium",
  },
  description: "Privacy-first, offline guitar theory for the modern fretboard.",
  applicationName: "Fretarium",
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
        {children}
      </body>
    </html>
  );
}
