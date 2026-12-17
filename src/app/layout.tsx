import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: { default: "Robbie & Co. Front Desk", template: "%s · Robbie & Co. Front Desk" },
  description: "Rentals, reminders and returns for Robbie & Co. Men's Shop.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#13203a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
