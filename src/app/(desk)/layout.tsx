import { Shell } from "@/components/shell";
import { today } from "@/lib/ops";
import { config, demoClockEnabled, serviceModes } from "@/lib/services/config";
import { getStore, notSaving } from "@/lib/services/store";

export const dynamic = "force-dynamic";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const [day, messages] = await Promise.all([today(), getStore().listMessages()]);
  return (
    <Shell today={day} demoClock={demoClockEnabled()} modes={serviceModes()} flagged={messages.filter((m) => m.status === "flagged").length} demoData={config.store === "demo"}>
      {notSaving() && (
        <p role="alert" className="mb-5 rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-sm text-bad">
          <strong>Changes may not be saved.</strong> This Front Desk is online without a database, so weddings, messages and stock counts can disappear.
          Add <strong>Upstash Redis</strong> in Vercel → Storage, then redeploy. Rentals are safe in Monday.com.
        </p>
      )}
      {children}
    </Shell>
  );
}
