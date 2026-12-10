import { Trainer } from "@/components/trainer/Trainer";
import { TRAINER_STRINGS } from "@/lib/strings/trainer";

export const metadata = {
  title: TRAINER_STRINGS.metadata.title,
  description: TRAINER_STRINGS.metadata.description,
};

export default function TrainerPage() {
  return <Trainer />;
}
