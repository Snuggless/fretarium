import type { Metadata } from "next";

import { KeyExplorer } from "@/components/key-explorer/KeyExplorer";
import { createPageMetadata } from "@/lib/seo";
import { KEY_STRINGS } from "@/lib/strings/keys";

export const metadata: Metadata = createPageMetadata({
  title: KEY_STRINGS.page.metadataTitle,
  description: KEY_STRINGS.page.description,
  path: "/circle/",
});

export default function CirclePage() {
  return <KeyExplorer />;
}
