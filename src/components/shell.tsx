"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDb } from "./db";
import { Btn, ErrorBox, field } from "./ui";
import { I, type IconName } from "./icons";
import { CommandProvider, MOD, useCommand } from "./palette";
import { TOUR } from "@/lib/tour";

type Dest = { id: string; label: string; icon: IconName; href: string; key: string; kids: { href: string; label: string }[] };
export const DESTS: Dest[] = [
  { id: "overview", label: "Overview", icon: "overview", href: "/", key: "o", kids: [] },
  { id: "discover", label: "Discover", icon: "discover", href: "/discover", key: "d", kids: [{ href: "/discover", label: "Companies" }, { href: "/thesis", label: "Market thesis" }] },
  { id: "engage", label: "Engage", icon: "engage", href: "/engage", key: "e", kids: [{ href: "/engage", label: "Tasks" }, { href: "/missions", label: "Account workspaces" }] },
  { id: "prove", label: "Prove", icon: "prove", href: "/prove", key: "p", kids: [{ href: "/prove", label: "Evaluations" }, { href: "/prove/lab", label: "Evaluation lab" }, { href: "/prove/compare", label: "Reviewer comparison" }, { href: "/clinic", label: "Integration clinic" }, { href: "/rooms", label: "Decision rooms" }, { href: "/trust", label: "Trust center" }] },
  { id: "convert", label: "Convert", icon: "convert", href: "/convert", key: "c", kids: [{ href: "/convert", label: "Pipeline" }, { href: "/desk", label: "Commercial desk" }, { href: "/adoption", label: "Adoption" }, { href: "/loop", label: "Feedback loop" }] },
  { id: "founder", label: "Founder", icon: "founder", href: "/founder", key: "f", kids: [{ href: "/founder", label: "Decisions" }, { href: "/playbook", label: "Roadmap" }, { href: "/founder/brief", label: "Weekly brief" }, { href: "/experiments", label: "Experiments" }, { href: "/sources", label: "Sources" }] },
];
const FULL = ["/", "/discover", "/engage", "/prove", "/prove/lab", "/prove/compare", "/convert", "/founder"]; // screens in the new system manage their own panels
const OWN_BAR = ["/", "/discover", "/engage", "/prove", "/prove/compare", "/convert", "/founder"]; // and these draw their own top bar
const match = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
export const destOf = (path: string) => DESTS.find((d) => d.kids.some((k) => k.href !== "/" && match(path, k.href)) || (d.href !== "/" && match(path, d.href))) ?? (path.startsWith("/lab") ? DESTS[3] : DESTS[0]);
const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };
const NOUN: Record<string, string> = { labRuns: "a simulation", comparisons: "a reviewer comparison", missions: "an account", rooms: "an evaluation", deals: "a commercial case", cases: "a clinic case", orgs: "an organisation", decisions: "a founder decision", weekly: "the weekly log", feedback: "feedback", clusters: "a product priority", experiments: "an experiment", segments: "a segment verdict", milestones: "a milestone", secQuestions: "a security question" };
/** An audit entry in plain words: "Ran a simulation", "Updated an evaluation". */
export const activityText = (a: { type: string; target: string }) => {
  const [verb, col = ""] = a.type.split(" ");
  const noun = NOUN[col] ?? col;
  if (col === "labRuns") return "Ran a simulation";
  return `${verb.startsWith("sub") ? "Updated" : verb === "add" ? "Added" : verb === "remove" ? "Removed" : verb === "patch" ? "Updated" : "Changed"} ${noun}`;
};

function Inner({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const cmd = useCommand();
  const { status, error, reload, envInfo, env, setEnv, toasts, reset, db, unlock } = useDb();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState(false);
  const [act, setAct] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [step, setStep] = useState<number | null>(null);
  const [key, setKey] = useState(""); const [keyError, setKeyError] = useState("");
  const g = useRef(0);
  const dest = destOf(path);
  const kid = dest.kids.find((k) => k.href === path) ?? [...dest.kids].sort((a, b) => b.href.length - a.href.length).find((k) => match(path, k.href));

  useEffect(() => { setMobile(false); setMenu(false); setAct(false); }, [path]);
  useEffect(() => { try { setCollapsed(localStorage.getItem("reveng.side") === "1"); setTheme(localStorage.getItem("reveng.theme") === "light" ? "light" : "dark"); const s = localStorage.getItem("reveng.tour"); setStep(s === null || s === "off" ? null : Number(s)); } catch { /* storage unavailable */ } }, []);
  const flip = () => setTheme((t) => { const n = t === "dark" ? "light" : "dark"; if (n === "light") document.documentElement.dataset.theme = "light"; else delete document.documentElement.dataset.theme; try { localStorage.setItem("reveng.theme", n); } catch { /* none */ } return n; });
  const side = () => setCollapsed((c) => { try { localStorage.setItem("reveng.side", c ? "0" : "1"); } catch { /* none */ } return !c; });
  useEffect(() => { const m = () => (window.innerWidth < 1024 ? setMobile(true) : side()); window.addEventListener("reveng:theme", flip); window.addEventListener("reveng:menu", m); return () => { window.removeEventListener("reveng:theme", flip); window.removeEventListener("reveng:menu", m); }; }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || document.querySelector('[role="dialog"]')) return;
      if (e.key === "/") { e.preventDefault(); cmd.open(); }
      else if (e.key === "[") side();
      else if (e.key === "g") g.current = Date.now();
      else if (Date.now() - g.current < 900) { const d = DESTS.find((x) => x.key === e.key.toLowerCase()); if (d) { e.preventDefault(); router.push(d.href); } g.current = 0; }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd, router]);
  const go = (n: number | null) => {
    setStep(n);
    try { localStorage.setItem("reveng.tour", n === null ? "off" : String(n)); } catch { /* none */ }
    if (n !== null && n >= 0) { setEnv(TOUR[n].env); router.push(TOUR[n].href); }
  };
  const recent = (db?.audit ?? []).filter((a) => a.env === env).slice(0, 6);

  const nav = (wide: boolean) => (
    <div className="flex h-full flex-col text-[13px]">
      <div className="relative px-2 pt-2">
        <button onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label="Workspace" className="flex h-8 w-full items-center gap-2 rounded-[6px] px-1.5 hover:bg-hover">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-accent text-[11px] font-semibold text-white">R</span>
          {wide && <><span className="truncate font-medium">Revenue Engineering</span>{env === "demo" && <span className="rounded-[4px] bg-warnsoft px-1 text-[10px] uppercase tracking-wide text-warn">demo</span>}<I.chevron size={12} className="ml-auto text-fg3" /></>}
        </button>
        {menu && (
          <div role="menu" className="pop absolute left-2 top-11 z-40 w-[244px] rounded-[10px] bg-raised p-1" style={{ boxShadow: "var(--shadow)" }}>
            <p className="px-2 pb-1 pt-1.5 text-[11px] text-fg3">Workspaces</p>
            {(["live", "demo"] as const).map((e) => <button key={e} role="menuitemradio" aria-checked={env === e} onClick={() => { setEnv(e); setMenu(false); }} className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left hover:bg-hover"><span className={`h-1.5 w-1.5 rounded-full ${e === "live" ? "bg-ok" : "bg-warn"}`} /><span className="flex-1">{e === "live" ? "Live" : "Demo"}<span className="block text-[11.5px] text-fg3">{e === "live" ? "Real, sourced information only" : "One simulated customer journey"}</span></span>{env === e && <I.check size={13} className="text-accentfg" />}</button>)}
            <div className="my-1 h-px bg-line" />
            <button role="menuitem" onClick={() => { flip(); setMenu(false); }} className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left hover:bg-hover">{theme === "dark" ? <I.sun size={14} className="text-fg2" /> : <I.moon size={14} className="text-fg2" />}{theme === "dark" ? "Light mode" : "Dark mode"}</button>
            <button role="menuitem" onClick={() => { go(0); setMenu(false); }} className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left hover:bg-hover"><I.play size={14} className="text-fg2" />Three-minute walkthrough</button>
            <button role="menuitem" onClick={() => { void reset("demo"); setMenu(false); }} className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-fg2 hover:bg-hover"><I.clock size={14} />Reset the demo workspace</button>
            <button role="menuitem" onClick={() => { void reset("all"); setMenu(false); }} className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-fg2 hover:bg-hover"><I.x size={14} />Reset everything</button>
            <p className="px-2 pb-1.5 pt-1 text-[11px] leading-snug text-fg3">This workspace is yours alone. Other visitors cannot see or change it.</p>
          </div>)}
        <button onClick={() => cmd.open()} aria-label="Search" className="mt-1 flex h-8 w-full items-center gap-2 rounded-[6px] px-1.5 text-fg2 hover:bg-hover hover:text-fg"><span className="flex w-5 justify-center"><I.search /></span>{wide && <><span>Search</span><span className="ml-auto flex gap-0.5"><span className="kbd">{MOD}</span><span className="kbd">K</span></span></>}</button>
      </div>
      <nav id="nav" aria-label="Destinations" className="mt-2 flex-1 overflow-y-auto px-2">
        {DESTS.map((d) => { const on = d.id === dest.id; const Ico = I[d.icon]; return (
          <div key={d.id}>
            <Link href={d.href} title={wide ? undefined : d.label} aria-current={on && !kid ? "page" : undefined} className={`group flex h-8 items-center gap-2 rounded-[6px] px-1.5 transition-colors duration-100 ${on ? "bg-active text-fg" : "text-fg2 hover:bg-hover hover:text-fg"}`}>
              <span className="flex w-5 justify-center"><Ico /></span>{wide && <><span className="font-[450]">{d.label}</span><span className="ml-auto hidden gap-0.5 group-hover:flex"><span className="kbd">G</span><span className="kbd">{d.key.toUpperCase()}</span></span></>}
            </Link>
            {wide && on && d.kids.length > 1 && <div className="my-0.5 ml-[18px] border-l border-line pl-2">{d.kids.map((k) => <Link key={k.href} href={k.href} aria-current={kid?.href === k.href ? "page" : undefined} className={`flex h-7 items-center rounded-[6px] px-2 text-[12.5px] ${kid?.href === k.href ? "text-fg" : "text-fg3 hover:bg-hover hover:text-fg"}`}>{k.label}</Link>)}</div>}
          </div>); })}
      </nav>
      <div className="relative px-2 pb-2">
        {act && wide && <div className="pop absolute bottom-10 left-2 z-40 w-[250px] rounded-[10px] bg-raised p-1.5" style={{ boxShadow: "var(--shadow)" }}><p className="px-2 pb-1 pt-1 text-[11px] text-fg3">Recent activity</p>{recent.length === 0 ? <p className="px-2 py-2 text-[12px] text-fg3">Nothing yet in this workspace.</p> : recent.map((a, i) => <p key={i} className="flex h-7 items-center justify-between gap-2 px-2 text-[12px] text-fg2"><span className="truncate">{activityText(a)}</span><span className="num shrink-0 text-fg3">{ago(a.at)}</span></p>)}<div className="my-1 h-px bg-line" /><p className="flex items-center gap-1.5 px-2 py-1 text-[11.5px] text-fg3"><span className="h-1.5 w-1.5 rounded-full bg-risk" />Outbound disabled</p></div>}
        <button onClick={() => setAct((x) => !x)} aria-expanded={act} title={wide ? undefined : "Activity"} className="flex h-8 w-full items-center gap-2 rounded-[6px] px-1.5 text-fg3 hover:bg-hover hover:text-fg"><span className="flex w-5 justify-center"><I.clock /></span>{wide && <span>Activity</span>}</button>
        {wide && <p className="px-1.5 pt-1 text-[11px] leading-snug text-fg3">Unofficial candidate work. Not affiliated with Proofline.</p>}
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <aside className={`no-print hidden shrink-0 transition-[width] duration-150 lg:block ${collapsed ? "w-[52px]" : "w-[228px]"}`}>{nav(!collapsed)}</aside>
      {mobile && <div className="no-print fixed inset-0 z-50 lg:hidden"><button aria-label="Close menu" className="fade absolute inset-0" style={{ background: "var(--overlay)" }} onClick={() => setMobile(false)} /><aside className="drawer-in relative h-full w-[260px] bg-bg" style={{ boxShadow: "var(--shadow)" }}>{nav(true)}</aside></div>}

      <div className="flex min-w-0 flex-1 flex-col lg:py-2 lg:pr-2">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden border-line bg-panel lg:rounded-[10px] lg:border">
          <header className={`no-print h-11 shrink-0 items-center gap-2 border-b border-line px-3 ${OWN_BAR.includes(path) ? "hidden" : "flex"}`}>
            <button onClick={() => window.dispatchEvent(new Event("reveng:menu"))} aria-label="Menu" aria-controls="nav" title="Toggle sidebar  [" className="flex h-7 w-7 items-center justify-center rounded-[6px] text-fg2 hover:bg-hover hover:text-fg"><span className="lg:hidden"><I.menu /></span><span className="hidden lg:block"><I.panel /></span></button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <Link href={dest.href} className={kid && dest.kids.length > 1 ? "text-fg2 hover:text-fg" : "font-medium"}>{dest.label}</Link>
              {kid && dest.kids.length > 1 && <><I.right size={11} className="text-fg3" /><span className="truncate font-medium">{kid.label}</span></>}
            </nav>
            {env === "demo" && <span className="ml-1 rounded-[5px] bg-warnsoft px-1.5 py-0.5 text-[11px] text-warn">Demo · everything here is simulated</span>}
            <div className="ml-auto flex items-center gap-1">
              <button onClick={() => cmd.open()} className="hidden h-7 items-center gap-2 rounded-[6px] border border-line px-2 text-[12px] text-fg2 hover:border-line2 hover:text-fg sm:flex"><I.search size={13} />Command<span className="flex gap-0.5"><span className="kbd">{MOD}</span><span className="kbd">K</span></span></button>
              <button onClick={() => cmd.open()} aria-label="Search" className="flex h-7 w-7 items-center justify-center rounded-[6px] text-fg2 hover:bg-hover sm:hidden"><I.search /></button>
              <button onClick={flip} aria-label="Toggle light and dark" className="flex h-7 w-7 items-center justify-center rounded-[6px] text-fg2 hover:bg-hover hover:text-fg">{theme === "dark" ? <I.sun /> : <I.moon />}</button>
            </div>
          </header>

          <main className={`min-h-0 flex-1 ${FULL.includes(path) ? "overflow-hidden" : "overflow-y-auto"}`}>
            {status === "loading" && <div aria-busy="true" aria-label="Loading" className="space-y-3 p-6"><div className="skeleton h-5 w-56" /><div className="skeleton h-3 w-80 max-w-full" /><div className="skeleton h-32" /><div className="skeleton h-32" /></div>}
            {status === "error" && <div className="p-6"><ErrorBox title="The workspace could not be loaded" onRetry={reload}>{error}</ErrorBox></div>}
            {status === "locked" && (
              <form className="mx-auto mt-16 max-w-sm px-4" onSubmit={async (e) => { e.preventDefault(); setKeyError((await unlock(key)) ?? ""); }}>
                <h1 className="text-[18px]">This workspace is locked</h1>
                <p className="mt-1 text-fg2">Enter the access key its owner set.</p>
                <label htmlFor="key" className="mb-1 mt-4 block text-[12px] text-fg2">Access key</label>
                <input id="key" type="password" autoComplete="off" className={field} value={key} onChange={(e) => setKey(e.target.value)} />
                {keyError && <p role="alert" className="mt-1 text-[12.5px] text-risk">{keyError}</p>}
                <div className="mt-3"><Btn type="submit" kind="primary">Unlock</Btn></div>
              </form>)}
            {status === "ready" && (FULL.includes(path) ? children : <div className="mx-auto max-w-[1180px] px-4 pb-24 pt-5 lg:px-7">{children}</div>)}
          </main>
        </div>
      </div>

      {step !== null && status === "ready" && (
        <div className="no-print pop fixed bottom-4 left-1/2 z-30 w-[min(720px,calc(100vw-1.5rem))] -translate-x-1/2 rounded-[12px] bg-raised px-3.5 py-2.5" style={{ boxShadow: "var(--shadow)" }} data-tour>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="mono text-[11px] text-accentfg">{String(step + 1).padStart(2, "0")}/{TOUR.length}</span>
            <p className="min-w-0 flex-1 text-[13px] font-medium">{TOUR[step].title}</p>
            <button onClick={() => go(Math.max(0, step - 1))} disabled={step === 0} className="h-7 rounded-[6px] border border-line px-2 text-[12px] text-fg2 hover:text-fg disabled:opacity-40">Back</button>
            {step < TOUR.length - 1 ? <button onClick={() => go(step + 1)} className="h-7 rounded-[6px] bg-accent px-2.5 text-[12px] font-medium text-white">Next</button> : <button onClick={() => { go(null); setEnv("live"); router.push("/"); }} className="h-7 rounded-[6px] bg-accent px-2.5 text-[12px] font-medium text-white">Finish</button>}
            <button onClick={() => go(null)} className="text-[12px] text-fg3 hover:text-fg">End</button>
            <p className="basis-full text-[12px] leading-snug text-fg2">{TOUR[step].say}</p>
          </div>
        </div>)}
      <div aria-live="polite" className="no-print pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[min(320px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => <div key={t.id} className={`rise pointer-events-auto rounded-[8px] bg-raised px-3 py-2 text-[12.5px] ${t.kind === "error" ? "text-risk" : "text-fg"}`} style={{ boxShadow: "var(--shadow)" }}><span className={`mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle ${t.kind === "error" ? "bg-risk" : "bg-ok"}`} />{t.text}</div>)}
      </div>
      {envInfo && !envInfo.durable && <span className="sr-only">Storage is not durable on this host.</span>}
    </div>
  );
}
/** The top bar a board or list screen draws for itself: title, count, filters on the left; view controls and the create action on the right. */
export function PageBar({ title, count, left, right }: { title: string; count?: number; left?: React.ReactNode; right?: React.ReactNode }) {
  const { env } = useDb();
  return (
    <header className="no-print flex h-12 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-5">
      <button onClick={() => window.dispatchEvent(new Event("reveng:menu"))} aria-label="Menu" className="-ml-1 flex h-7 w-7 items-center justify-center rounded-[6px] text-fg3 hover:bg-hover hover:text-fg"><span className="lg:hidden"><I.menu /></span><span className="hidden lg:block"><I.panel /></span></button>
      <h1 className="text-[13.5px] font-medium">{title}</h1>
      {count !== undefined && <span className="num text-[12.5px] text-fg3">{count}</span>}
      {env === "demo" && <span className="rounded-[5px] bg-warnsoft px-1.5 py-0.5 text-[11px] text-warn">Simulated</span>}
      {left}
      <div className="ml-auto flex items-center gap-1.5">{right}</div>
    </header>
  );
}
export function Shell({ children }: { children: React.ReactNode }) { return <CommandProvider><Inner>{children}</Inner></CommandProvider>; }
