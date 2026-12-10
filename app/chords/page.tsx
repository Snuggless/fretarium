import type { Metadata } from "next";

import { ChordsWorkbench } from "@/components/chords/ChordsWorkbench";
import { CHORD_STRINGS } from "@/lib/strings/chords";

export const metadata: Metadata = {
  title: CHORD_STRINGS.page.title,
  description: CHORD_STRINGS.page.description,
};

export default function ChordsPage() {
  return <ChordsWorkbench />;
}
