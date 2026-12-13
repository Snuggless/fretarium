import type { Metadata } from "next";

import { ScaleExplorer } from "@/components/scales/ScaleExplorer";
import { createPageMetadata } from "@/lib/seo";
import { SCALE_STRINGS } from "@/lib/strings/scales";

export const metadata: Metadata = createPageMetadata({
  title: SCALE_STRINGS.metadata.title,
  description: SCALE_STRINGS.metadata.description,
  path: "/scales/",
});

export default function ScalesPage() {
  return <ScaleExplorer />;
}
