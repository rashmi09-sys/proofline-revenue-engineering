"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDb } from "./db";
import { Btn, ErrorBox, field } from "./ui";
import { Tip } from "./kit";
import { TOUR } from "@/lib/tour";
import { SCENARIOS } from "@/lib/lab";
import { CASES } from "@/lib/clinic";

const I = (d: string) => <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const NAV: { group: string; items: { href: string; label: string; icon: React.ReactNode; hint: string }[] }[] = [
  { group: "Operate", items: [
    { href: "/", label: "Mission control", icon: I("M2 9l6-6 6 6M4 8v5h8V8"), hint: "What needs attention today" },
    { href: "/founder", label: "Founder room", icon: I("M3 13V5l5-3 5 3v8M6 13V9h4v4"), hint: "Decisions waiting for the founder" },
    { href: "/playbook", label: "Playbook", icon: I("M2 4h4M2 8h8M2 12h12M6 4v0M10 8v0"), hint: "Days 1 to 90" }] },
  { group: "Understand", items: [
    { href: "/thesis", label: "Market thesis", icon: I("M2 13h12M4 13V8M8 13V4M12 13V6"), hint: "Segments and positioning" },
    { href: "/experiments", label: "Experiments", icon: I("M6 2v4l-3 7h10l-3-7V2M5 2h6"), hint: "Thresholds set before results" },
    { href: "/missions", label: "Customer missions", icon: I("M8 2a6 6 0 100 12A6 6 0 008 2zM8 5a3 3 0 100 6 3 3 0 000-6z"), hint: "Accounts read from public evidence" }] },
  { group: "Prove", items: [
    { href: "/lab", label: "Proof-of-value lab", icon: I("M3 4h4v4H3zM9 8h4v4H9zM7 6h2v2M5 8v3h4"), hint: "Run a failure, apply the fix, rerun" },
    { href: "/clinic", label: "Integration clinic", icon: I("M2 3h12v10H2zM4.5 6.5l2 1.5-2 1.5M8 10h3"), hint: "Diagnose setup blockers" },
    { href: "/rooms", label: "Decision rooms", icon: I("M3 8.5l3 3 7-7"), hint: "Success criteria and readiness" },
    { href: "/trust", label: "Trust center", icon: I("M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z"), hint: "For a security reviewer" }] },
  { group: "Convert", items: [
    { href: "/desk", label: "Commercial desk", icon: I("M2 5h12v8H2zM2 8h12M5 11h2"), hint: "Business case and pricing" },
    { href: "/adoption", label: "Adoption", icon: I("M2 12l4-4 3 3 5-6M10 5h4v4"), hint: "From install to renewal" },
    { href: "/loop", label: "Feedback loop", icon: I("M3 8a5 5 0 019-3M13 8a5 5 0 01-9 3M12 2v3H9M4 14v-3h3"), hint: "Objections to product priorities" }] },
];
const SOURCES = { href: "/sources", label: "Sources and coverage", icon: I("M4 2h6l3 3v9H4zM10 2v3h3M6 8h5M6 11h5"), hint: "What is real, and where it came from" };

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { status, error, reload, envInfo, env, setEnv, toasts, reset, db, ws, unlock } = useDb();
  const [open, setOpen] = useState(false);
  const [pal, setPal] = useState(false);
  const [q, setQ] = useState(""); const [sel, setSel] = useState(0);
  const [step, setStep] = useState<number | null>(null);
  const [key, setKey] = useState(""); const [keyError, setKeyError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { setOpen(false); setPal(false); }, [path]);
  useEffect(() => { try { const s = window.localStorage.getItem("reveng.tour"); setStep(s === "off" ? null : s === null ? -1 : Number(s)); } catch { setStep(-1); } }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPal((p) => !p); } else if (e.key === "Escape") { setPal(false); setOpen(false); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => { if (pal) { setQ(""); setSel(0); setTimeout(() => input.current?.focus(), 10); } }, [pal]);
  const go = (n: number | null) => {
    setStep(n);
    try { window.localStorage.setItem("reveng.tour", n === null ? "off" : String(n)); } catch { /* storage unavailable */ }
    if (n !== null && n >= 0) { setEnv(TOUR[n].env); router.push(TOUR[n].href); }
  };
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const here = [...NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group }))), { ...SOURCES, group: "Reference" }].find((i) => active(i.href));

  const commands = useMemo(() => {
    const c: { label: string; kind: string; run: () => void }[] = [];
    for (const g of NAV) for (const i of g.items) c.push({ label: i.label, kind: g.group, run: () => router.push(i.href) });
    c.push({ label: SOURCES.label, kind: "Reference", run: () => router.push("/sources") });
    for (const m of ws?.missions ?? []) c.push({ label: m.company, kind: "Mission", run: () => router.push(`/missions/${m.id}`) });
    for (const r of ws?.rooms ?? []) c.push({ label: `${ws?.missions.find((m) => m.id === r.missionId)?.company ?? r.id} decision room`, kind: "Room", run: () => router.push(`/rooms/${r.id}`) });
    for (const s of SCENARIOS) c.push({ label: s.title, kind: "Lab scenario", run: () => router.push(`/lab?s=${s.id}`) });
    for (const x of CASES) c.push({ label: x.title, kind: "Clinic case", run: () => router.push(`/clinic?c=${x.id}`) });
    for (const x of ws?.clusters ?? []) c.push({ label: x.title, kind: "Product priority", run: () => router.push(`/loop?c=${x.id}`) });
    c.push({ label: `Switch to the ${env === "live" ? "demo" : "live"} environment`, kind: "Action", run: () => setEnv(env === "live" ? "demo" : "live") });
    c.push({ label: "Start the three-minute walkthrough", kind: "Action", run: () => go(0) });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws, env]);
  const hits = commands.filter((c) => `${c.label} ${c.kind}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 9);

  const side = (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-4">
        <Link href="/" className="block leading-none">
          <span className="font-display text-[16px] font-semibold tracking-[-0.03em]">Revenue Engineering</span>
          <span className="mono mt-1 block text-[10px] leading-tight text-muted">for Proofline · unofficial candidate work</span>
        </Link>
        <div role="radiogroup" aria-label="Environment" className="mt-3.5 grid grid-cols-2 rounded-[6px] border border-line bg-page p-0.5">
          {(["live", "demo"] as const).map((e) => <button key={e} role="radio" aria-checked={env === e} onClick={() => setEnv(e)} className={`mono rounded-[4px] py-1 text-[11px] uppercase tracking-wide transition-colors duration-150 ${env === e ? (e === "demo" ? "bg-ink text-lime" : "bg-accent text-white") : "text-muted hover:bg-quiet"}`}>{e}</button>)}
        </div>
        <button onClick={() => setPal(true)} className="mt-2 flex w-full items-center justify-between rounded-[6px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-muted hover:border-ink/40"><span>Search or jump to</span><kbd className="mono rounded-[3px] border border-line px-1 text-[10px]">Ctrl K</kbd></button>
      </div>
      <nav id="nav" aria-label="Workspaces" className="mt-3 flex-1 overflow-y-auto px-2 pb-2">
        {NAV.map((g) => (
          <div key={g.group} className="mb-2.5">
            <p className="mono px-2 pb-1 text-[9.5px] uppercase tracking-[0.12em] text-muted/80">{g.group}</p>
            {g.items.map((i) => <Link key={i.href} href={i.href} title={i.hint} aria-current={active(i.href) ? "page" : undefined} className={`flex items-center gap-2.5 rounded-[6px] px-2 py-[5px] text-[13px] transition-colors duration-150 ${active(i.href) ? "bg-quiet font-medium text-ink" : "text-ink/70 hover:bg-quiet/60 hover:text-ink"}`}><span className={active(i.href) ? "text-go" : "text-muted"}>{i.icon}</span>{i.label}</Link>)}
          </div>
        ))}
        <Link href={SOURCES.href} title={SOURCES.hint} aria-current={active("/sources") ? "page" : undefined} className={`mt-1 flex items-center gap-2.5 rounded-[6px] border-t border-line px-2 py-[7px] text-[13px] ${active("/sources") ? "bg-quiet font-medium" : "text-ink/70 hover:bg-quiet/60"}`}><span className="text-muted">{SOURCES.icon}</span>{SOURCES.label}</Link>
      </nav>
      <div className="mono space-y-1 border-t border-line px-4 py-2.5 text-[10px] text-muted">
        <div className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-risk" />outbound: disabled</div>
        {envInfo && <div>storage: {envInfo.storage}{envInfo.durable ? "" : " (not durable)"}</div>}
        {envInfo && <div>proofline api: {envInfo.proofline ? "token set" : "none · local simulator"}</div>}
        {db && <div>{db.audit.length} audited changes</div>}
        <div className="flex gap-3 pt-0.5">{step === null && <button className="underline underline-offset-2 hover:text-ink" onClick={() => go(0)}>walkthrough</button>}<button className="underline underline-offset-2 hover:text-ink" onClick={() => void reset()}>reset</button></div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-[236px]">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-line bg-surface lg:block">{side}</aside>
      {open && <div className="no-print fixed inset-0 z-40 lg:hidden"><button aria-label="Close menu" className="absolute inset-0 bg-ink/25" onClick={() => setOpen(false)} /><aside className="drawer-in relative h-full w-[260px] border-r border-line bg-surface shadow-2xl">{side}</aside></div>}

      <header className="no-print sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-page/95 px-4 py-2 backdrop-blur lg:hidden">
        <button aria-expanded={open} aria-controls="nav" aria-label="Menu" onClick={() => setOpen(true)} className="rounded-[6px] border border-line bg-surface p-1.5">{I("M2 4h12M2 8h12M2 12h12")}</button>
        <span className="min-w-0 flex-1 truncate font-display text-[14.5px] font-semibold tracking-[-0.02em]">{here?.label ?? "Revenue Engineering"}</span>
        <span className={`mono rounded-[4px] px-1.5 py-0.5 text-[10px] uppercase ${env === "demo" ? "bg-ink text-lime" : "bg-accent text-white"}`}>{env}</span>
        <button aria-label="Search" onClick={() => setPal(true)} className="rounded-[6px] border border-line bg-surface p-1.5">{I("M7 2a5 5 0 100 10A5 5 0 007 2zM11 11l3 3")}</button>
      </header>

      {env === "demo" && <div className="no-print hatch border-b border-ink/20 bg-lime/30 px-4 py-1 text-[12px] lg:px-8"><strong className="font-medium">Demo environment.</strong> Every account, evaluation and figure here is simulated.</div>}

      <main className="mx-auto max-w-[1240px] px-4 pb-28 pt-5 lg:px-8 lg:pt-6">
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

      {step !== null && status === "ready" && (
        <div className="no-print fixed bottom-3 left-3 right-3 z-30 mx-auto max-w-[760px] rounded-[10px] bg-accent text-white shadow-xl lg:left-[248px]" data-tour>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
            {step < 0 ? (<>
              <p className="min-w-0 flex-1 text-[13px]"><strong className="font-medium">Three-minute walkthrough.</strong> One customer journey, start to finish.</p>
              <button onClick={() => go(0)} className="rounded-[6px] bg-lime px-3 py-1 text-[13px] font-medium text-ink">Start</button>
              <button onClick={() => go(null)} className="text-[12.5px] underline underline-offset-2">Dismiss</button>
            </>) : (<>
              <span className="mono text-[11px] text-lime">{String(step + 1).padStart(2, "0")}/{TOUR.length}</span>
              <Tip text={TOUR[step].say}><p tabIndex={0} className="min-w-0 flex-1 cursor-help text-[13px] font-medium">{TOUR[step].title}</p></Tip>
              <button onClick={() => go(Math.max(0, step - 1))} disabled={step === 0} className="rounded-[6px] border border-white/40 px-2.5 py-1 text-[12.5px] disabled:opacity-40">Back</button>
              {step < TOUR.length - 1 ? <button onClick={() => go(step + 1)} className="rounded-[6px] bg-lime px-3 py-1 text-[13px] font-medium text-ink">Next</button> : <button onClick={() => { go(null); setEnv("live"); router.push("/"); }} className="rounded-[6px] bg-lime px-3 py-1 text-[13px] font-medium text-ink">Finish</button>}
              <button onClick={() => go(null)} className="text-[12.5px] underline underline-offset-2">End</button>
              <p className="basis-full text-[12px] leading-snug text-white/80">{TOUR[step].say}</p>
            </>)}
          </div>
        </div>
      )}

      {pal && (
        <div className="no-print fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
          <button aria-label="Close search" className="absolute inset-0 bg-ink/30" onClick={() => setPal(false)} />
          <div className="rise relative w-full max-w-[540px] overflow-hidden rounded-[10px] border border-line bg-surface shadow-2xl">
            <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder="Jump to a workspace, account, scenario or case" aria-label="Search" className="w-full border-b border-line px-4 py-3 text-[14px] outline-none placeholder:text-muted/70"
              onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(hits.length - 1, s + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); } else if (e.key === "Enter" && hits[sel]) { hits[sel].run(); setPal(false); } }} />
            <ul role="listbox" className="max-h-[340px] overflow-y-auto p-1.5">
              {hits.length === 0 && <li className="px-3 py-4 text-center text-[13px] text-muted">Nothing matches.</li>}
              {hits.map((h, i) => <li key={h.kind + h.label} role="option" aria-selected={i === sel}><button onMouseEnter={() => setSel(i)} onClick={() => { h.run(); setPal(false); }} className={`flex w-full items-center justify-between gap-3 rounded-[6px] px-3 py-1.5 text-left text-[13.5px] ${i === sel ? "bg-quiet" : ""}`}><span className="truncate">{h.label}</span><span className="mono shrink-0 text-[10.5px] text-muted">{h.kind}</span></button></li>)}
            </ul>
          </div>
        </div>
      )}
      <div aria-live="polite" className="no-print pointer-events-none fixed bottom-24 right-4 z-[60] flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => <div key={t.id} className={`rise pointer-events-auto rounded-[8px] border px-3 py-2 text-[13px] shadow-md ${t.kind === "error" ? "border-risk/40 bg-risk-soft text-risk" : "border-accent/30 bg-surface text-accent"}`}>{t.text}</div>)}
      </div>
    </div>
  );
}
