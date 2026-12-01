import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DbProvider } from "@/components/db";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: "Revenue Engineering for Proofline (unofficial candidate work)",
  description: "From production risk to repeatable revenue. An unofficial workspace built by a candidate for Proofline's Founding GTM Lead role. Not affiliated with or endorsed by Proofline.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("reveng.theme");if(t==="light")document.documentElement.dataset.theme="light"}catch(e){}` }} /></head><body><DbProvider><Shell>{children}</Shell></DbProvider></body></html>);
}
