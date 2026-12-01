"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDb } from "./db";
import { Btn, ErrorBox, field } from "./ui";
import { TOUR } from "@/lib/tour";

const NAV: { group: string; items: [string, string][] }[] = [
  { group: "Operate", items: [["/", "Mission control"], ["/founder", "Founder room"], ["/playbook", "Playbook"]] },
  { group: "Understand", items: [["/thesis", "Thesis"], ["/experiments", "Experiments"], ["/missions", "Missions"]] },
  { group: "Prove", items: [["/lab", "Lab"], ["/clinic", "Clinic"], ["/rooms", "Rooms"], ["/trust", "Trust"]] },
  { group: "Convert", items: [["/desk", "Desk"], ["/adoption", "Adoption"], ["/loop", "Loop"]] },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { status, error, reload, envInfo, env, setEnv, toasts, reset, db, ws, unlock } = useDb();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const [key, setKey] = useState(""); const [keyError, setKeyError] = useState("");
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { try { const s = window.localStorage.getItem("reveng.tour"); setStep(s === "off" ? null : s === null ? -1 : Number(s)); } catch { setStep(-1); } }, []);
  const go = (n: number | null) => {
    setStep(n);
    try { window.localStorage.setItem("reveng.tour", n === null ? "off" : String(n)); } catch { /* storage unavailable */ }
    if (n !== null && n >= 0) { setEnv(TOUR[n].env); router.push(TOUR[n].href); }
  };
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className="min-h-dvh pb-24">
      <div className={`no-print border-b px-4 py-1 text-[12px] lg:px-8 ${env === "demo" ? "hatch border-ink/30 bg-lime/30" : "border-line bg-quiet/60"}`}>
        {env === "demo" ? <><strong className="font-medium">Demo environment.</strong> Every account, evaluation, customer and figure on this screen is simulated. </> : <><strong className="font-medium">Live workspace.</strong> Only documented, observed and proposed material. No customer data exists yet, so counts read zero or unavailable. </>}
        <span className="text-muted">Unofficial candidate work, not affiliated with or endorsed by Proofline.</span>
      </div>
      <header className="no-print sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-2.5 lg:px-8">
          <Link href="/" className="leading-none">
            <span className="font-display text-[17px] font-semibold tracking-[-0.03em]">Revenue Engineering</span>
            <span className="mono ml-2 hidden text-[10.5px] text-muted sm:inline">for Proofline · from production risk to repeatable revenue</span>
          </Link>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="Environment" className="inline-flex rounded-[5px] border border-line bg-surface p-0.5">
              {(["live", "demo"] as const).map((e) => <button key={e} role="radio" aria-checked={env === e} onClick={() => setEnv(e)} className={`mono rounded-[3px] px-2.5 py-1 text-[11.5px] uppercase tracking-wide transition-colors duration-150 ${env === e ? (e === "demo" ? "bg-ink text-lime" : "bg-accent text-white") : "text-muted hover:bg-quiet"}`}>{e}</button>)}
            </div>
            <button aria-expanded={open} aria-controls="nav" onClick={() => setOpen((o) => !o)} className="rounded-[5px] border border-line bg-surface px-2.5 py-1 text-[13px] lg:hidden">{open ? "Close" : "Menu"}</button>
          </div>
        </div>
        <nav id="nav" aria-label="Workspaces" className={`${open ? "block" : "hidden"} border-t border-line lg:block`}>
          <div className="mx-auto flex max-w-[1320px] flex-col gap-x-6 gap-y-2 px-4 py-2 lg:flex-row lg:items-center lg:overflow-x-auto lg:px-8 lg:py-0">
            {NAV.map((g) => (
              <div key={g.group} className="flex flex-col lg:flex-row lg:items-center lg:gap-1">
                <span className="mono whitespace-nowrap py-1 text-[10px] uppercase tracking-[0.1em] text-muted lg:mr-1">{g.group}</span>
                {g.items.map(([href, label]) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={`whitespace-nowrap border-b-2 px-1.5 py-2 text-[13px] transition-colors duration-150 ${active(href) ? "border-accent font-medium text-accent" : "border-transparent text-ink/75 hover:text-ink"}`}>{label}</Link>)}
              </div>
            ))}
            <Link href="/sources" aria-current={active("/sources") ? "page" : undefined} className={`whitespace-nowrap border-b-2 px-1.5 py-2 text-[13px] lg:ml-auto ${active("/sources") ? "border-accent font-medium text-accent" : "border-transparent text-ink/75 hover:text-ink"}`}>Sources</Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 py-7 lg:px-8">
        {status === "loading" && <div aria-busy="true" aria-label="Loading" className="space-y-3"><div className="skeleton h-9 w-72" /><div className="skeleton h-5 w-[32rem] max-w-full" /><div className="skeleton h-40" /><div className="skeleton h-40" /></div>}
        {status === "error" && <ErrorBox title="The workspace could not be loaded" onRetry={reload}>{error}</ErrorBox>}
        {status === "locked" && (
          <form className="mx-auto mt-16 max-w-sm" onSubmit={async (e) => { e.preventDefault(); setKeyError((await unlock(key)) ?? ""); }}>
            <h1 className="text-[22px]">This workspace is locked</h1>
            <p className="mt-1 text-muted">Enter the access key its owner set.</p>
            <label htmlFor="key" className="mt-4 mb-1 block text-[12px] text-muted">Access key</label>
            <input id="key" type="password" autoComplete="off" className={field} value={key} onChange={(e) => setKey(e.target.value)} />
            {keyError && <p role="alert" className="mt-1 text-[12.5px] text-risk">{keyError}</p>}
            <div className="mt-3"><Btn type="submit" kind="primary">Unlock</Btn></div>
          </form>
        )}
        {status === "ready" && children}
      </main>

      <div className="no-print fixed inset-x-0 bottom-0 z-30">
        {step !== null && status === "ready" && (
          <div className="border-t border-ink/20 bg-accent text-white">
            <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2 lg:px-8">
              {step < 0 ? (<>
                <p className="min-w-0 flex-1 text-[13px]"><strong className="font-medium">Three-minute walkthrough.</strong> One customer journey, from a verified account to a product priority.</p>
                <button onClick={() => go(0)} className="rounded-[5px] bg-lime px-3 py-1 text-[13px] font-medium text-ink">Start</button>
                <button onClick={() => go(null)} className="text-[12.5px] underline underline-offset-2">Dismiss</button>
              </>) : (<>
                <span className="mono text-[11px] text-lime">{String(step + 1).padStart(2, "0")}/{TOUR.length}</span>
                <p className="min-w-0 flex-1 text-[13px]"><strong className="font-medium">{TOUR[step].title}.</strong> <span className="text-white/85">{TOUR[step].say}</span></p>
                <button onClick={() => go(Math.max(0, step - 1))} disabled={step === 0} className="rounded-[5px] border border-white/40 px-2.5 py-1 text-[12.5px] disabled:opacity-40">Back</button>
                {step < TOUR.length - 1 ? <button onClick={() => go(step + 1)} className="rounded-[5px] bg-lime px-3 py-1 text-[13px] font-medium text-ink">Next</button> : <button onClick={() => { go(null); setEnv("live"); router.push("/"); }} className="rounded-[5px] bg-lime px-3 py-1 text-[13px] font-medium text-ink">Finish</button>}
                <button onClick={() => go(null)} className="text-[12.5px] underline underline-offset-2">End</button>
              </>)}
            </div>
          </div>
        )}
        <div className="border-t border-line bg-page">
          <div className="mono mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-5 gap-y-0.5 px-4 py-1 text-[10.5px] text-muted lg:px-8">
            <span>env: {env}</span>
            {envInfo && <span className="hidden sm:inline">storage: {envInfo.storage}{envInfo.durable ? "" : " (not durable)"}</span>}
            {envInfo && <span className="hidden md:inline">proofline api: {envInfo.proofline ? "token set" : "none, local simulator"}</span>}
            <span>outbound: disabled</span>
            {db && ws && <span className="hidden lg:inline">{ws.missions.length} missions · {ws.rooms.length} rooms · {ws.labRuns.length} lab runs · {db.audit.length} audited changes</span>}
            <span className="ml-auto flex gap-3">{step === null && <button className="underline underline-offset-2" onClick={() => go(0)}>walkthrough</button>}<button className="underline underline-offset-2" onClick={() => void reset()}>reset</button></span>
          </div>
        </div>
      </div>
      <div aria-live="polite" className="no-print pointer-events-none fixed bottom-24 right-4 z-50 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => <div key={t.id} className={`rise pointer-events-auto rounded-[6px] border px-3 py-2 text-[13px] shadow-sm ${t.kind === "error" ? "border-risk/40 bg-risk-soft text-risk" : "border-accent/30 bg-surface text-accent"}`}>{t.text}</div>)}
      </div>
    </div>
  );
}
