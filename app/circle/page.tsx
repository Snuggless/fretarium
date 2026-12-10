import type { Metadata } from "next";

import { KeyExplorer } from "@/components/key-explorer/KeyExplorer";
import { KEY_STRINGS } from "@/lib/strings/keys";

export const metadata: Metadata = {
  title: KEY_STRINGS.page.title,
  description: KEY_STRINGS.page.description,
};

export default function CirclePage() {
  return <KeyExplorer />;
}
