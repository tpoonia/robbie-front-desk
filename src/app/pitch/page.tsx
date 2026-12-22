import { PitchStory } from "@/components/pitch/story";
import { PhotoStrip } from "@/components/photo-strip";
import { PITCH } from "@/lib/pitch";

export const metadata = { title: "Pitch" };

export default function PitchPage() {
  return <PitchStory monthlyCost={PITCH.monthlyCostUsd} hoursSaved={PITCH.hoursSavedPerWeek} strip={<PhotoStrip height="h-64" />} />;
}
