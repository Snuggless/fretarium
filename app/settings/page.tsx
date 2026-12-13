import type { Metadata } from "next";

import { SettingsWorkbench } from "@/components/settings/SettingsWorkbench";
import { createPageMetadata } from "@/lib/seo";
import { STRINGS } from "@/lib/strings/en";

export const metadata: Metadata = createPageMetadata({
  title: STRINGS.seo.settings.title,
  description: STRINGS.seo.settings.description,
  path: "/settings/",
  indexable: false,
});

export default function SettingsPage() {
  return <SettingsWorkbench />;
}
