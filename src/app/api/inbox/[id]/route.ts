import { z } from "zod";
import { dismissFlag, sendStaffReply } from "@/lib/ops";
import { handle } from "@/lib/server/http";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), text: z.string().trim().min(1, "Write a reply").max(600) }),
  z.object({ action: z.literal("dismiss") }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const b = Body.parse(await req.json());
    return b.action === "send" ? { message: await sendStaffReply(id, b.text) } : { message: await dismissFlag(id) };
  });
}
