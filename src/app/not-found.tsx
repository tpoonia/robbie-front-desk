import Link from "next/link";
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="font-display text-6xl text-brass">404</p>
        <h1 className="font-display mt-3 text-2xl">This page isn&apos;t here</h1>
        <p className="mt-2 text-muted">The link may be old or mistyped.</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-ink px-5 text-sm font-medium text-white">Go to the front desk</Link>
      </div>
    </main>
  );
}
