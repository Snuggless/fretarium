import type { Metadata } from "next";

import { Trainer } from "@/components/trainer/Trainer";
import { createPageMetadata } from "@/lib/seo";
import { TRAINER_STRINGS } from "@/lib/strings/trainer";

export const metadata: Metadata = createPageMetadata({
  title: TRAINER_STRINGS.metadata.title,
  description: TRAINER_STRINGS.metadata.description,
  path: "/trainer/",
});

export default function TrainerPage() {
  return <Trainer />;
}
