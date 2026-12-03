"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDb } from "./db";
import { I, type IconName } from "./icons";
import { PROSPECTS } from "@/lib/prospects";
import { SCENARIOS } from "@/lib/lab";
import { CASES } from "@/lib/clinic";
import { PERSONAS, type Mission } from "@/lib/types";
import { ROI_BLANK } from "@/lib/rules";
import { fit, parseRepo } from "@/lib/scan";
import { outreachDraft, runScan } from "@/lib/intel";
import type { ScanStep } from "@/lib/scan";

type Item = { id: string; title: string; sub?: string; icon: IconName; kind: string; section: string; keys?: string; verb?: string; run: () => void | Promise<void>; actions?: Act[]; keep?: boolean; off?: boolean };
type Act = { title: string; icon: IconName; run: () => void | Promise<void>; keep?: boolean };
type View = { t: "root" } | { t: "pick"; title: string; then: (m: Mission) => void } | { t: "arg" } | { t: "scan"; repo: string } | { t: "doc"; title: string; note: string; text: string; link?: { label: string; href: string } } | { t: "actions"; item: Item };

type Api = { open: (q?: string) => void; act: (name: "outreach" | "questions" | "evaluation" | "proposal", m: Mission) => void };
const Ctx = createContext<Api>({ open: () => {}, act: () => {} });
export const useCommand = () => useContext(Ctx);
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? "⌘" : "Ctrl";

export function CommandProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { ws, db, env, setEnv, mutate, adopt, notify } = useDb();
  const [shown, setShown] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [view, setView] = useState<View>({ t: "root" });
  const [recent, setRecent] = useState<string[]>([]);
  const [steps, setSteps] = useState<ScanStep[]>([]);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const open = useCallback((query = "") => { setView({ t: "root" }); setQ(query); setSel(0); setErr(""); setShown(true); }, []);
  const close = useCallback(() => setShown(false), []);
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem("reveng.recent") ?? "[]")); } catch { /* none */ } }, []);
  useEffect(() => { if (shown) setTimeout(() => input.current?.focus(), 0); }, [shown, view]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!shown) open(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [shown, open]);

  const go = (href: string) => { router.push(href); close(); };
  const remember = (id: string) => { const r = [id, ...recent.filter((x) => x !== id)].slice(0, 5); setRecent(r); try { localStorage.setItem("reveng.recent", JSON.stringify(r)); } catch { /* none */ } };
  const live = db?.live;

  const analyse = async (repoIn: string) => {
    let repo: string;
    try { repo = parseRepo(repoIn); } catch (e) { setErr((e as Error).message); return; }
    setErr(""); setSteps([]); setView({ t: "scan", repo });
    try {
      const r = await runScan(repo, (s) => setSteps((x) => [...x, s]));
      adopt(r.db); if (env !== "live") setEnv("live");
      if (r.existing) notify("ok", "Already researched. Opening the profile.");
      await new Promise((res) => setTimeout(res, r.existing ? 0 : 650));
      go(`/discover?c=${r.id}`);
    } catch (e) { setErr((e as Error).message); }
  };
  const evaluation = async (m: Mission) => {
    const room = ws?.rooms.find((r) => r.missionId === m.id);
    if (room) return go(`/rooms/${room.id}`);
    const id = `room-${m.id}`;
    const ok = await mutate({ type: "add", collection: "rooms", item: { id, missionId: m.id, status: "draft", problem: "", repo: m.repo, path: "", scope: "One repository, one environment, one deployment path, two weeks.", participants: "", timeline: "", decisionOwner: "", nextSteps: "", criteria: [], evidence: [], objections: [], blockers: [] } }, "Draft evaluation created");
    if (ok) go(`/rooms/${id}`);
  };
  const proposal = async (m: Mission) => {
    const deal = ws?.deals.find((d) => d.missionId === m.id);
    if (deal) return go(`/desk?d=${deal.id}#proposal`);
    const id = `deal-${m.id}`;
    const ok = await mutate({ type: "add", collection: "deals", item: { id, missionId: m.id, plan: "starter", billing: "monthly", stage: "no case yet", stallReason: "", roi: ROI_BLANK, roiSource: "", alignment: Object.fromEntries(PERSONAS.map((p) => [p, "unknown"])), history: [], objections: [], packagingAsk: "", approval: "not requested" } }, "Commercial case opened");
    if (ok) go(`/desk?d=${id}#proposal`);
  };
  const questions = (m: Mission) => setView({ t: "doc", title: `Discovery questions · ${m.company}`, note: "Written from what the repository shows and what is still unknown. Nobody has been contacted.", link: { label: "Open in Engage", href: "/engage" },
    text: [...PERSONAS.map((p) => `${p.toUpperCase()}\n${m.questions.filter((x) => x.persona === p).map((x) => `  ${x.asked ? "✓" : "·"} ${x.text}`).join("\n")}`), `STILL UNKNOWN\n${m.unknowns.filter((u) => !u.answer.trim()).map((u) => `  · ${u.question}`).join("\n")}`].join("\n\n") });
  const outreach = (m: Mission) => { const d = outreachDraft(m); setView({ t: "doc", title: `Outreach draft · ${m.company}`, note: "A draft for use once in the role. This application cannot send anything, and no person has been looked up.", text: `Subject: ${d.subject}\n\n${d.body}` }); };
  const companyActs = (m: Mission): Act[] => [
    { title: "Open profile", icon: "discover", run: () => go(`/discover?c=${m.id}`) },
    { title: "Prepare discovery questions", icon: "users", run: () => questions(m), keep: true },
    { title: "Prepare outreach", icon: "mail", run: () => outreach(m), keep: true },
    { title: "Create evaluation", icon: "target", run: () => evaluation(m) },
    { title: "Generate commercial proposal", icon: "doc", run: () => proposal(m) },
    ...(m.repoUrl ? [{ title: "Open repository on GitHub", icon: "external" as IconName, run: () => { window.open(m.repoUrl, "_blank", "noopener"); close(); } }] : []),
  ];
  const pick = (title: string, then: (m: Mission) => void) => { setView({ t: "pick", title, then }); setQ(""); setSel(0); };

  const items: Item[] = useMemo(() => {
    if (!ws) return [];
    const blockedDeals = ws.deals.filter((d) => d.approval === "requested" || d.stallReason.trim());
    const blockedRooms = ws.rooms.filter((r) => r.blockers.some((b) => !b.resolved) || r.criteria.some((c) => c.state === "blocked"));
    const cmd = (id: string, title: string, sub: string, icon: IconName, run: Item["run"], keys = "", keep = false): Item => ({ id, title, sub, icon, kind: "Command", section: "Commands", run, keys, keep });
    const out: Item[] = [
      cmd("analyse", "Analyse a GitHub repository", "Read a public repository and build the profile", "repo", () => { setView({ t: "arg" }); setQ(""); setErr(""); }, "scan research github", true),
      cmd("search", "Search researched companies", `${ws.missions.length} in this workspace`, "search", () => pick("Search researched companies", (m) => go(`/discover?c=${m.id}`)), "accounts", true),
      cmd("prospects", "Discover new prospects", `${PROSPECTS.length - (live?.missions.length ?? 0)} repositories ranked by a rule`, "bolt", () => go("/discover?list=prospects"), "leads dataset"),
      cmd("profile", "Open a customer profile", "Technical intelligence for one account", "discover", () => pick("Open a customer profile", (m) => go(`/discover?c=${m.id}`)), "", true),
      cmd("questions", "Prepare discovery questions", "By buying-committee role", "users", () => pick("Prepare discovery questions for", questions), "", true),
      cmd("evaluation", "Create an evaluation", "Draft a decision room with success criteria", "target", () => pick("Create an evaluation for", (m) => void evaluation(m)), "room", true),
      cmd("simulate", "Run a technical simulation", "Local simulator, clearly labelled", "play", () => go("/prove/lab?run=1"), "lab prove debug"),
      cmd("compare", "Compare code reviewers", "Import a side-by-side evaluation and count what was fixed", "scale", () => go("/prove/compare"), "competitors positioning import proof value measured"),
      cmd("outreach", "Prepare outreach", "Draft from observed evidence. Never sent", "mail", () => pick("Prepare outreach for", outreach), "email message", true),
      cmd("proposal", "Generate a commercial proposal", "List prices, founder approval required", "doc", () => pick("Generate a proposal for", (m) => void proposal(m)), "pricing deal", true),
      cmd("blocked", "Review blocked deals", blockedDeals.length + blockedRooms.length ? `${blockedDeals.length + blockedRooms.length} blocked in this workspace` : "Nothing is blocked in this workspace", "alert", () => go(blockedDeals[0] ? `/desk?d=${blockedDeals[0].id}` : blockedRooms[0] ? `/rooms/${blockedRooms[0].id}` : "/desk"), "stalled"),
      cmd("decisions", "Open founder decisions", `${ws.decisions.filter((d) => d.status === "open").length} waiting`, "founder", () => go("/founder"), "approve"),
      cmd("roadmap", "View the 90-day roadmap", "30 / 60 / 90 with dependencies", "map", () => go("/playbook"), "playbook plan"),
    ];
    for (const m of ws.missions) { const v = m.scan ? fit(m.scan) : null; out.push({ id: `m:${m.id}`, title: m.company, sub: [m.repo, v?.label].filter(Boolean).join(" · "), icon: "repo", kind: m.basis === "simulated" ? "Simulated" : "Account", section: "Accounts", verb: "Open profile", run: () => go(`/discover?c=${m.id}`), actions: companyActs(m) }); }
    for (const p of PROSPECTS) if (!live?.missions.some((m) => m.repo.toLowerCase() === p.repo.toLowerCase())) out.push({ id: `p:${p.id}`, title: p.company, sub: p.repo, icon: "bolt", kind: "Prospect", section: "Prospects, not yet analysed", verb: "Analyse", run: () => analyse(p.repo), keep: true });
    for (const s of SCENARIOS) out.push({ id: `s:${s.id}`, title: s.title, sub: s.family, icon: "play", kind: "Simulation", section: "Simulations", verb: "Run", run: () => go(`/prove/lab?s=${s.id}&run=1`) });
    for (const r of ws.rooms) out.push({ id: `r:${r.id}`, title: `${ws.missions.find((m) => m.id === r.missionId)?.company ?? r.id} evaluation`, sub: r.status, icon: "target", kind: "Evaluation", section: "Evaluations", verb: "Open", run: () => go(`/rooms/${r.id}`) });
    for (const d of ws.decisions.filter((x) => x.status === "open")) out.push({ id: `d:${d.id}`, title: d.title, sub: d.kind, icon: "founder", kind: "Decision", section: "Founder decisions", verb: "Open", run: () => go(`/founder#${d.id}`) });
    for (const c of CASES) out.push({ id: `c:${c.id}`, title: c.title, sub: c.category, icon: "terminal", kind: "Clinic case", section: "Integration cases", verb: "Open", run: () => go(`/clinic?c=${c.id}`) });
    const nav: [string, string, IconName, string][] = [["/", "Overview", "overview", "home"], ["/discover", "Discover", "discover", "accounts intelligence"], ["/engage", "Engage", "engage", "tasks outreach"], ["/prove", "Prove", "prove", "evaluations"], ["/prove/lab", "Evaluation lab", "play", "simulator debugger"], ["/convert", "Convert", "convert", "commercial pipeline"], ["/desk", "Commercial desk", "doc", "pricing roi"], ["/founder", "Founder", "founder", "decisions"], ["/founder/brief", "Weekly brief", "doc", "founder log"], ["/missions", "Account workspaces", "users", "missions committee"], ["/thesis", "Market thesis", "scale", "segments"], ["/clinic", "Integration clinic", "terminal", ""], ["/rooms", "Decision rooms", "target", "evaluations"], ["/trust", "Trust center", "shield", "security"], ["/adoption", "Adoption", "convert", "retention"], ["/loop", "Feedback loop", "flag", "product"], ["/experiments", "Revenue experiments", "bolt", ""], ["/sources", "Sources and coverage", "doc", "evidence"]];
    for (const [href, title, icon, keys] of nav) out.push({ id: `n:${href}`, title, icon, kind: "Go to", section: "Navigation", keys, verb: "Go", run: () => go(href) });
    out.push({ id: "a:env", title: `Switch to the ${env === "live" ? "demo" : "live"} workspace`, sub: env === "live" ? "Simulated account and history" : "Real, sourced information only", icon: "branch", kind: "Action", section: "Workspace", run: () => { setEnv(env === "live" ? "demo" : "live"); close(); } });
    out.push({ id: "a:theme", title: "Toggle light and dark", icon: "sun", kind: "Action", section: "Workspace", keys: "theme appearance mode", run: () => { window.dispatchEvent(new Event("reveng:theme")); close(); } });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws, env, live]);

  const query = q.trim().toLowerCase();
  const shownItems: Item[] = useMemo(() => {
    if (view.t === "pick") return (ws?.missions ?? []).filter((m) => `${m.company} ${m.repo}`.toLowerCase().includes(query)).map((m) => ({ id: `pick:${m.id}`, title: m.company, sub: m.repo, icon: "repo" as IconName, kind: m.basis === "simulated" ? "Simulated" : "Account", section: view.title, run: () => view.then(m), keep: true }));
    if (view.t === "actions") return view.item.actions!.map((a, i) => ({ id: `act:${i}`, title: a.title, icon: a.icon, kind: "", section: view.item.title, run: a.run, keep: a.keep }));
    if (view.t !== "root") return [];
    if (!query) {
      const rec = recent.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => Boolean(i)).map((i) => ({ ...i, section: "Recent" }));
      return [...rec, ...items.filter((i) => i.section === "Commands" && !recent.includes(i.id)), ...items.filter((i) => i.section === "Accounts")];
    }
    const words = query.split(/\s+/);
    const hits = items.map((i) => { const hay = `${i.title} ${i.sub ?? ""} ${i.keys ?? ""} ${i.kind}`.toLowerCase(); const ok = words.every((w) => hay.includes(w)); return { i, score: !ok ? -1 : (i.title.toLowerCase().startsWith(query) ? 3 : i.title.toLowerCase().includes(query) ? 2 : 1) + (i.section === "Accounts" ? 0.5 : 0) }; }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.i);
    let repo = ""; try { if (q.includes("/")) repo = parseRepo(q); } catch { /* not a repository */ }
    const order = ["Accounts", "Commands", "Prospects, not yet analysed", "Simulations", "Evaluations", "Founder decisions", "Integration cases", "Navigation", "Workspace"];
    const sorted = order.flatMap((s) => hits.filter((h) => h.section === s)).slice(0, 14);
    return repo ? [{ id: "analyse-now", title: `Analyse ${repo}`, sub: "Read it live from GitHub and build the profile", icon: "repo", kind: "Action", section: "Repository", verb: "Analyse", run: () => analyse(repo), keep: true }, ...sorted] : sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, query, items, recent, ws]);

  const cur = shownItems[Math.min(sel, shownItems.length - 1)];
  const fire = async (i: Item | undefined) => { if (!i || i.off) return; if (view.t === "root") remember(i.id === "analyse-now" ? "analyse" : i.id); else if (view.t === "actions") remember(view.item.id); await i.run(); if (!i.keep) close(); };
  const back = () => { if (view.t === "root") close(); else { setView({ t: "root" }); setQ(""); setSel(0); setErr(""); } };
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [sel, shownItems.length]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); back(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); e.stopPropagation(); if (view.t === "root" && cur?.actions) { setView({ t: "actions", item: cur }); setSel(0); setQ(""); } else if (view.t === "actions") back(); }
    else if (e.key === "Tab" && view.t === "root" && cur?.actions) { e.preventDefault(); setView({ t: "actions", item: cur }); setSel(0); setQ(""); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(shownItems.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "Backspace" && !q && view.t !== "root") { e.preventDefault(); back(); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (view.t === "arg") void analyse(q);
      else if (view.t === "doc") { void navigator.clipboard?.writeText(view.text); notify("ok", "Copied"); }
      else void fire(cur);
    }
  };
  const placeholder = view.t === "arg" ? "owner/name or https://github.com/owner/name" : view.t === "pick" ? "Choose a company…" : view.t === "actions" ? "Search actions…" : "Search or run a command…";
  const crumb = view.t === "arg" ? "Analyse a GitHub repository" : view.t === "pick" ? view.title : view.t === "actions" ? view.item.title : view.t === "scan" ? `Analysing ${view.repo}` : view.t === "doc" ? view.title : "";
  const primary = view.t === "arg" ? "Analyse" : view.t === "doc" ? "Copy" : view.t === "scan" ? "" : cur ? (cur.verb ?? (view.t === "pick" ? "Choose" : "Run")) : "";
  let lastSection = "";

  return (
    <Ctx.Provider value={{ open, act: (name, m) => { if (name === "evaluation") return void evaluation(m); if (name === "proposal") return void proposal(m); setQ(""); setErr(""); setShown(true); if (name === "outreach") outreach(m); else questions(m); } }}>
      {children}
      {shown && (
        <div className="no-print fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[11vh]" role="dialog" aria-modal="true" aria-label="Command palette">
          <button aria-label="Close" tabIndex={-1} className="fade absolute inset-0" style={{ background: "var(--overlay)" }} onClick={close} />
          <div className="pop relative flex max-h-[min(560px,76vh)] w-full max-w-[680px] flex-col overflow-hidden rounded-[14px] bg-raised" style={{ boxShadow: "var(--shadow)" }} onKeyDown={onKey}>
            <div className="flex h-[54px] shrink-0 items-center gap-3 border-b border-line px-4">
              {crumb ? <button onClick={back} aria-label="Back" className="flex h-6 items-center gap-1 rounded-[6px] bg-hover px-2 text-[12px] text-fg2 hover:text-fg"><I.right size={12} className="rotate-180" /><span className="max-w-[230px] truncate">{crumb}</span></button> : <I.search size={17} className="text-fg3" />}
              {view.t === "scan" || view.t === "doc" ? <input ref={input} readOnly aria-label="Command" className="h-full w-0 flex-1 bg-transparent outline-none" /> :
                <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); setErr(""); }} placeholder={placeholder} aria-label="Command" autoComplete="off" spellCheck={false} className={`h-full min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg3 ${view.t === "arg" ? "mono text-[13.5px]" : ""}`} />}
              <span className="kbd">esc</span>
            </div>

            <div ref={list} className="min-h-[120px] flex-1 overflow-y-auto p-2" role="listbox">
              {view.t === "arg" && <div className="px-3 py-5 text-[12.5px] text-fg2">Paste a public repository. It is read through GitHub&apos;s public API: file list, Terraform, workflows and 90 days of commits. Read-only; nobody is looked up.{err && <p role="alert" className="mt-3 text-risk">{err}</p>}</div>}
              {view.t === "scan" && (
                <div className="px-3 py-3" aria-live="polite">
                  <ol className="space-y-2">{steps.map((s) => <li key={s.id} className="rise flex items-start gap-2.5"><span className="mt-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-oksoft text-ok"><I.check size={10} /></span><span><span className="block text-[13px]">{s.label}</span><span className="mono block text-[11.5px] text-fg2">{s.detail}</span></span></li>)}
                    {!err && steps[steps.length - 1]?.id !== "verdict" && <li className="flex items-center gap-2.5 text-fg2"><span className="spin h-4 w-4 rounded-full border-[1.5px] border-line2 border-t-accentfg" />{steps.length ? "Reading…" : "Contacting GitHub…"}</li>}</ol>
                  {err && <p role="alert" className="mt-3 rounded-[8px] bg-risk-soft px-3 py-2 text-[12.5px] text-risk">{err}</p>}
                </div>)}
              {view.t === "doc" && <div className="px-3 py-2"><p className="mb-2 flex items-center gap-2 text-[11.5px] text-warn"><I.alert size={13} />{view.note}</p><pre className="mono whitespace-pre-wrap rounded-[8px] border border-line bg-panel p-3 text-[12px] leading-[1.6] text-fg">{view.text}</pre></div>}
              {(view.t === "root" || view.t === "pick" || view.t === "actions") && (shownItems.length === 0 ? <p className="px-3 py-8 text-center text-fg2">{view.t === "pick" ? "No company matches. Analyse a repository first." : "Nothing matches. Paste owner/name to analyse a repository."}</p> :
                shownItems.map((i, idx) => { const head = i.section !== lastSection; lastSection = i.section; const Ico = I[i.icon]; const on = idx === Math.min(sel, shownItems.length - 1); return (
                  <div key={i.id}>
                    {head && <p className="px-2.5 pb-1 pt-2.5 text-[11.5px] text-fg3">{i.section}</p>}
                    <button role="option" aria-selected={on} onMouseMove={() => sel !== idx && setSel(idx)} onClick={() => void fire(i)} className={`flex h-[38px] w-full items-center gap-3 rounded-[8px] px-2.5 text-left ${on ? "bg-hover" : ""}`}>
                      <span className={`flex h-[22px] w-[22px] items-center justify-center rounded-[6px] ${on ? "bg-accentsoft text-accentfg" : "bg-hover text-fg2"}`}><Ico size={13} /></span>
                      <span className="truncate text-[13.5px] text-fg">{i.title}</span>
                      {i.sub && <span className="min-w-0 flex-1 truncate text-[12.5px] text-fg3">{i.sub}</span>}
                      <span className="ml-auto shrink-0 text-[12px] text-fg3">{i.kind}</span>
                    </button>
                  </div>); }))}
            </div>

            <div className="flex h-[40px] shrink-0 items-center justify-between gap-3 border-t border-line bg-panel px-3 text-[12px] text-fg2">
              <span className="flex items-center gap-2 truncate"><span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-accent text-[10px] font-semibold text-white">R</span><span className="truncate">{env === "demo" ? "Demo workspace · simulated" : "Live workspace"}</span></span>
              <span className="flex shrink-0 items-center gap-3">
                {view.t === "doc" && view.link && <button onClick={() => go(view.link!.href)} className="hover:text-fg">{view.link.label}</button>}
                {primary && <span className="flex items-center gap-1.5 text-fg">{primary}<span className="kbd">↵</span></span>}
                {view.t === "root" && cur?.actions && <><span className="h-3.5 w-px bg-line2" /><span className="flex items-center gap-1.5">Actions<span className="kbd">{MOD}</span><span className="kbd">K</span></span></>}
              </span>
            </div>
          </div>
        </div>)}
    </Ctx.Provider>
  );
}
