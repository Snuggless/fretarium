import type { Metadata } from "next";

import { SettingsWorkbench } from "@/components/settings/SettingsWorkbench";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return <SettingsWorkbench />;
}
