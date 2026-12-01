import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DbProvider } from "@/components/db";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: "Revenue OS (unofficial candidate demo)",
  description: "An unofficial, candidate-built demonstration of a revenue operating system for Proofline. Not affiliated with or endorsed by Proofline.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DbProvider>
          <Shell>{children}</Shell>
        </DbProvider>
      </body>
    </html>
  );
}
