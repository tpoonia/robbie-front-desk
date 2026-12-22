/** Next.js calls this once when the server starts. */
export async function register() {
  // Online, Vercel's schedule (vercel.json) runs the jobs; on a computer, this does.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.VERCEL && process.env.LOCAL_SCHEDULER !== "off") {
      const { startScheduler } = await import("./lib/scheduler");
      startScheduler();
    }
  }
}
