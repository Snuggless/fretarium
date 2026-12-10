import type { Metadata } from "next";

import { ScaleExplorer } from "@/components/scales/ScaleExplorer";
import { SCALE_STRINGS } from "@/lib/strings/scales";

export const metadata: Metadata = {
  title: SCALE_STRINGS.metadata.title,
  description: SCALE_STRINGS.metadata.description,
};

export default function ScalesPage() {
  return <ScaleExplorer />;
}
