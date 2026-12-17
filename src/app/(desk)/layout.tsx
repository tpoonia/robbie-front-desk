import { Shell } from "@/components/shell";
import { today } from "@/lib/ops";
import { config, demoClockEnabled, serviceModes } from "@/lib/services/config";
import { getStore } from "@/lib/services/store";

export const dynamic = "force-dynamic";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const [day, messages] = await Promise.all([today(), getStore().listMessages()]);
  return (
    <Shell today={day} demoClock={demoClockEnabled()} modes={serviceModes()} flagged={messages.filter((m) => m.status === "flagged").length} demoData={config.store === "demo"}>
      {children}
    </Shell>
  );
}
