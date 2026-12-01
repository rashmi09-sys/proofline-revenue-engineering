"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useDb } from "./db";
import { Button, ErrorBox, Skeleton } from "./ui";

const NAV = [
  { href: "/", label: "Command center" },
  { href: "/discovery", label: "Account discovery" },
  { href: "/evaluations", label: "Evaluation engine" },
  { href: "/outreach", label: "Outreach studio" },
  { href: "/pipeline", label: "Pipeline" },
  { href: "/customers", label: "Customers" },
  { href: "/plan", label: "First 30 days" },
  { href: "/brief", label: "Founder brief" },
  { href: "/transparency", label: "What is real" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { status, error, reload, env, demoMode, setDemoMode, toasts, reset } = useDb();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/discovery" && path.startsWith("/accounts")));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[236px_1fr]">
      <div className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-page/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <Link href="/" className="font-display text-[16px] font-semibold tracking-[-0.03em]">Revenue OS</Link>
        <button aria-expanded={open} aria-controls="nav" onClick={() => setOpen((o) => !o)} className="rounded-[6px] border border-line bg-surface px-2.5 py-1 text-[13px]">{open ? "Close" : "Menu"}</button>
      </div>
      <aside id="nav" className={`no-print ${open ? "block" : "hidden"} border-b border-line bg-quiet/70 lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto lg:border-b-0 lg:border-r`}>
        <div className="flex h-full flex-col px-3 py-4">
          <Link href="/" className="hidden px-2 lg:block">
            <span className="font-display text-[19px] font-semibold tracking-[-0.035em]">Revenue OS</span>
            <span className="mt-0.5 block font-mono text-[10.5px] text-muted">for Proofline · unofficial</span>
          </Link>
          <nav aria-label="Sections" className="mt-1 flex flex-col gap-px lg:mt-5">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
                className={`rounded-[6px] px-2 py-1.5 text-[13.5px] transition-colors duration-150 ${active(n.href) ? "bg-surface font-medium text-accent shadow-[0_0_0_1px_var(--color-line)]" : "text-ink/80 hover:bg-surface/70 hover:text-ink"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-5 space-y-3 border-t border-line px-2 pt-4 text-[12px] text-muted lg:mt-auto">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>Demo mode<span className="block text-[11px]">{demoMode ? "Recorded snapshots" : "Live GitHub API"}</span></span>
              <input type="checkbox" role="switch" checked={demoMode} onChange={(e) => setDemoMode(e.target.checked)} className="h-4 w-4 accent-[#0c3b26]" />
            </label>
            {env && <p className="font-mono text-[10.5px] leading-4">storage: {env.storage}<br />github token: {env.githubToken ? "set" : "none"}<br />llm: {env.llm ? "set" : "off (templates)"}<br />proofline api: {env.proofline ? "set" : "off (local adapter)"}</p>}
            <Button small variant="ghost" onClick={() => void reset()}>Reset workspace</Button>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="border-b border-line bg-lime/25 px-4 py-1.5 text-[12px] text-ink lg:px-8">
          <strong className="font-medium">Unofficial candidate-built demonstration.</strong> Not affiliated with or endorsed by Proofline. Outbound sending is disabled.{" "}
          <Link href="/transparency" className="underline underline-offset-2">What is real, simulated and blocked</Link>
        </div>
        <main className="mx-auto max-w-[1240px] px-4 py-6 lg:px-8 lg:py-8">
          {status === "loading" && <Skeleton />}
          {status === "error" && <ErrorBox title="The workspace could not be loaded" onRetry={reload}>{error}</ErrorBox>}
          {status === "ready" && children}
        </main>
      </div>
      <div aria-live="polite" className="no-print pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className={`rise pointer-events-auto rounded-[8px] border px-3 py-2 text-[13px] shadow-sm ${t.kind === "error" ? "border-risk/40 bg-risk-soft text-risk" : "border-accent/30 bg-surface text-accent"}`}>{t.text}</div>
        ))}
      </div>
    </div>
  );
}
