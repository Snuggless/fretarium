import type { Metadata } from "next";

import { ChordsWorkbench } from "@/components/chords/ChordsWorkbench";
import { createPageMetadata } from "@/lib/seo";
import { CHORD_STRINGS } from "@/lib/strings/chords";

export const metadata: Metadata = createPageMetadata({
  title: CHORD_STRINGS.page.metadataTitle,
  description: CHORD_STRINGS.page.description,
  path: "/chords/",
});

export default function ChordsPage() {
  return <ChordsWorkbench />;
}
