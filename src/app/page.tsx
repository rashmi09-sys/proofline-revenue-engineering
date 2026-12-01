"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { useCommand } from "@/components/palette";
import { PageBar } from "@/components/shell";
import { AccountDrawer, Chip, FIT_DOT, Logo } from "@/components/account";
import { I } from "@/components/icons";
import { fit } from "@/lib/scan";
import { STAGES, headline, stageOf, type Stage } from "@/lib/intel";
import type { Mission } from "@/lib/types";

const RING: Record<Stage, { frac: number; color: string; dashed?: boolean }> = { Research: { frac: 0, color: "var(--text-3)", dashed: true }, Qualified: { frac: 0, color: "var(--text-2)" }, Engaged: { frac: 0.33, color: "var(--warn)" }, Evaluating: { frac: 0.6, color: "var(--warn)" }, "Commercial decision": { frac: 0.85, color: "var(--accent)" }, Adopted: { frac: 1, color: "var(--ok)" } };
function StageIcon({ stage }: { stage: Stage }) {
  const r = RING[stage], c = 2 * Math.PI * 3;
  return <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="shrink-0"><circle cx="7" cy="7" r="5.5" fill="none" stroke={r.color} strokeWidth="1.5" strokeDasharray={r.dashed ? "2 2" : undefined} />{r.frac > 0 && <circle cx="7" cy="7" r="3" fill="none" stroke={r.color} strokeWidth="6" strokeDasharray={`${c * r.frac} ${c}`} transform="rotate(-90 7 7)" opacity={r.frac === 1 ? 1 : 0.9} />}</svg>;
}
type Sort = "recent" | "name" | "activity";

function Board() {
  const { ws, mutate } = useDb();
  const cmd = useCommand();
  const router = useRouter();
  const params = useSearchParams();
  const [view, setView] = useState<"board" | "list">("board");
  const [sort, setSort] = useState<Sort>("recent");
  const [hide, setHide] = useState<string[]>([]);
  const [parked, setParked] = useState(true);
  const [sel, setSel] = useState<string[]>([]);
  const [pop, setPop] = useState<string | null>(null);
  useEffect(() => { try { const v = localStorage.getItem("reveng.view"); if (v === "list") setView("list"); } catch { /* none */ } }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setPop(null); if (!document.querySelector('[role="dialog"]')) setSel([]); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  const rows = useMemo(() => {
    if (!ws) return [];
    const all = ws.missions.map((m) => { const v = m.scan ? fit(m.scan) : null; const room = ws.rooms.find((r) => r.missionId === m.id), deal = ws.deals.find((d) => d.missionId === m.id);
      const status = m.status === "parked" ? { label: "Parked", dot: "bg-fg3" } : deal && deal.stage !== "no case yet" ? { label: deal.stage[0].toUpperCase() + deal.stage.slice(1), dot: "bg-accentfg" } : room ? { label: `Evaluation ${room.status}`, dot: room.status === "draft" ? "bg-fg3" : "bg-warn" } : v ? { label: v.label, dot: FIT_DOT[v.tone] } : { label: "Not scanned", dot: "bg-fg3" };
      return { m, v, stage: stageOf(m, ws), status, head: headline(m) }; });
    const shown = all.filter((r) => (parked || r.m.status !== "parked") && !(r.v && hide.includes(r.v.label)));
    return shown.sort((a, b) => sort === "name" ? a.m.company.localeCompare(b.m.company) : sort === "activity" ? (b.m.scan?.tfCommits90d ?? 0) - (a.m.scan?.tfCommits90d ?? 0) : (b.m.scan?.scannedAt ?? "").localeCompare(a.m.scan?.scannedAt ?? ""));
  }, [ws, sort, hide, parked]);
  if (!ws) return null;

  const open = (id: string | null) => router.replace(id ? `/?a=${id}` : "/", { scroll: false });
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const click = (e: React.MouseEvent, id: string) => (e.metaKey || e.ctrlKey || e.shiftKey || sel.length ? toggle(id) : open(id));
  const park = async (ids: string[], on: boolean) => { for (const id of ids) await mutate({ type: "patch", collection: "missions", id, patch: { status: on ? "parked" : "researching" } }); setSel([]); setPop(null); };
  const labels = [...new Set(ws.missions.map((m) => (m.scan ? fit(m.scan).label : "")).filter(Boolean))];
  const filtered = hide.length + (parked ? 0 : 1);
  const active = ws.missions.find((m) => m.id === params.get("a"));
  const one = sel.length === 1 ? ws.missions.find((m) => m.id === sel[0]) : undefined;
  const allParked = sel.length > 0 && sel.every((id) => ws.missions.find((m) => m.id === id)?.status === "parked");
  const setV = (v: "board" | "list") => { setView(v); try { localStorage.setItem("reveng.view", v); } catch { /* none */ } };
  const menu = (m: Mission) => (
    <div role="menu" className="pop absolute left-0 top-7 z-30 w-[200px] rounded-[9px] bg-raised p-1 text-[12.5px]" style={{ boxShadow: "var(--shadow)" }} onClick={(e) => e.stopPropagation()}>
      {([["Open account", "discover", () => open(m.id)], ["Prepare outreach", "mail", () => cmd.act("outreach", m)], ["Discovery questions", "users", () => cmd.act("questions", m)], ["Create evaluation", "target", () => cmd.act("evaluation", m)], [m.status === "parked" ? "Unpark" : "Park", "pause", () => void park([m.id], m.status !== "parked")]] as const).map(([label, icon, run]) => { const Ico = I[icon]; return <button key={label} role="menuitem" onClick={() => { setPop(null); run(); }} className="flex h-7 w-full items-center gap-2 rounded-[6px] px-2 text-left text-fg2 hover:bg-hover hover:text-fg"><Ico size={13} />{label}</button>; })}
    </div>);
  const Card = ({ r }: { r: (typeof rows)[number] }) => { const on = sel.includes(r.m.id); const HI = I[r.head.icon]; return (
    <div role="button" tabIndex={0} aria-pressed={on} aria-label={`${r.m.company}, ${r.status.label}`} onClick={(e) => click(e, r.m.id)} onKeyDown={(e) => { if (e.key === "Enter") open(r.m.id); else if (e.key === "x") toggle(r.m.id); }}
      className={`group relative cursor-pointer rounded-[8px] border px-3.5 pb-3 pt-3 transition-colors duration-100 ${on ? "border-accent/70 bg-accentsoft" : "border-transparent bg-raised hover:bg-hover"}`}>
      <div className="flex items-center gap-2.5"><span className="min-w-0 flex-1 truncate text-[13.5px] font-[450]">{r.m.company}</span>
        <button aria-label={on ? "Deselect" : "Select"} onClick={(e) => { e.stopPropagation(); toggle(r.m.id); }} className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border ${on ? "border-accent bg-accent text-white" : "border-line2 text-transparent opacity-0 group-hover:opacity-100"}`}><I.check size={11} /></button>
        <Logo name={r.m.company} repo={r.m.repo} size={20} /></div>
      <div className="mt-2.5 flex items-center gap-1.5">
        <span className="relative"><button aria-label="Actions" aria-haspopup="menu" onClick={(e) => { e.stopPropagation(); setPop(pop === r.m.id ? null : r.m.id); }} className="flex h-[22px] w-[24px] items-center justify-center rounded-[5px] border border-line text-fg3 hover:text-fg"><I.dots size={13} /></button>{pop === r.m.id && menu(r.m)}</span>
        <Chip><HI size={12} />{r.head.label}</Chip>
        <Chip><span className={`h-1.5 w-1.5 rounded-full ${r.status.dot}`} />{r.status.label}</Chip>
      </div>
    </div>); };

  return (
    <div className="flex h-full flex-col" onClick={() => pop && setPop(null)}>
      <PageBar title="Pipeline" count={rows.length}
        left={<span className="relative ml-1"><button onClick={(e) => { e.stopPropagation(); setPop(pop === "filter" ? null : "filter"); }} aria-haspopup="menu" className={`flex h-7 items-center gap-1.5 rounded-[6px] border border-dashed px-2 text-[12.5px] ${filtered ? "border-accent/60 text-accentfg" : "border-line2 text-fg3 hover:text-fg"}`}><I.plus size={11} />Filter{filtered ? ` · ${filtered}` : ""}</button>
          {pop === "filter" && <div role="menu" onClick={(e) => e.stopPropagation()} className="pop absolute left-0 top-9 z-30 w-[220px] rounded-[9px] bg-raised p-1 text-[12.5px]" style={{ boxShadow: "var(--shadow)" }}><p className="px-2 pb-1 pt-1.5 text-[11px] text-fg3">Product fit</p>{labels.map((l) => <label key={l} className="flex h-7 cursor-pointer items-center gap-2 rounded-[6px] px-2 hover:bg-hover"><input type="checkbox" className="accent-[#5e6ad2]" checked={!hide.includes(l)} onChange={() => setHide((h) => (h.includes(l) ? h.filter((x) => x !== l) : [...h, l]))} />{l}</label>)}<div className="my-1 h-px bg-line" /><label className="flex h-7 cursor-pointer items-center gap-2 rounded-[6px] px-2 hover:bg-hover"><input type="checkbox" className="accent-[#5e6ad2]" checked={parked} onChange={() => setParked((p) => !p)} />Show parked</label></div>}</span>}
        right={<>
          <span className="relative"><button aria-label="Sort" title="Sort" onClick={(e) => { e.stopPropagation(); setPop(pop === "sort" ? null : "sort"); }} className="flex h-7 w-7 items-center justify-center rounded-[6px] text-fg3 hover:bg-hover hover:text-fg"><I.sort /></button>
            {pop === "sort" && <div role="menu" onClick={(e) => e.stopPropagation()} className="pop absolute right-0 top-9 z-30 w-[200px] rounded-[9px] bg-raised p-1 text-[12.5px]" style={{ boxShadow: "var(--shadow)" }}>{([["recent", "Recently researched"], ["name", "Name"], ["activity", "Infrastructure activity"]] as const).map(([id, l]) => <button key={id} role="menuitemradio" aria-checked={sort === id} onClick={() => { setSort(id); setPop(null); }} className="flex h-7 w-full items-center justify-between rounded-[6px] px-2 text-left text-fg2 hover:bg-hover hover:text-fg">{l}{sort === id && <I.check size={12} className="text-accentfg" />}</button>)}</div>}</span>
          <div role="tablist" aria-label="View" className="flex rounded-[6px] border border-line p-0.5">{(["board", "list"] as const).map((v) => { const Ico = I[v]; return <button key={v} role="tab" aria-selected={view === v} aria-label={`${v} view`} title={`${v[0].toUpperCase()}${v.slice(1)}`} onClick={() => setV(v)} className={`flex h-[22px] w-7 items-center justify-center rounded-[4px] ${view === v ? "bg-active text-fg" : "text-fg3 hover:text-fg"}`}><Ico size={13} /></button>; })}</div>
          <span className="mx-1 h-4 w-px bg-line" />
          <button onClick={() => cmd.open("analyse")} aria-label="Analyse a repository" title="Analyse a repository" className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-accent text-white hover:brightness-110"><I.plus size={14} /></button>
        </>} />

      {view === "board" ? (
        <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-3 pb-24 pt-4 sm:px-5" aria-label="Pipeline board">
          {STAGES.map((st) => { const cards = rows.filter((r) => r.stage === st); return (
            <section key={st} aria-label={st} className={`flex shrink-0 flex-col ${cards.length ? "w-[300px]" : "w-[168px]"}`}>
              <header className="mb-2 flex h-8 items-center gap-2 border-b border-line pb-2"><StageIcon stage={st} /><h2 className={`truncate text-[13px] font-medium ${cards.length ? "" : "text-fg3"}`}>{st}</h2><span className="num text-[12.5px] text-fg3">{cards.length}</span>
                {st === "Research" && <button onClick={() => cmd.open("analyse")} aria-label="Analyse a repository" className="ml-auto flex h-6 w-6 items-center justify-center rounded-[5px] text-fg3 hover:bg-hover hover:text-fg"><I.plus size={13} /></button>}</header>
              <div className="flex flex-col gap-2">{cards.map((r) => <Card key={r.m.id} r={r} />)}</div>
            </section>); })}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto pb-24" aria-label="Pipeline list">
          {STAGES.map((st) => { const cards = rows.filter((r) => r.stage === st); if (!cards.length) return null; return (
            <section key={st}><header className="sticky top-0 z-10 flex h-9 items-center gap-2 border-b border-line bg-bg px-5"><StageIcon stage={st} /><h2 className="text-[13px] font-medium">{st}</h2><span className="num text-[12.5px] text-fg3">{cards.length}</span></header>
              {cards.map((r) => { const on = sel.includes(r.m.id); const HI = I[r.head.icon]; return (
                <div key={r.m.id} role="button" tabIndex={0} aria-pressed={on} onClick={(e) => click(e, r.m.id)} onKeyDown={(e) => { if (e.key === "Enter") open(r.m.id); else if (e.key === "x") toggle(r.m.id); }} className={`group flex h-11 cursor-pointer items-center gap-3 border-b border-line px-5 ${on ? "bg-accentsoft" : "hover:bg-hover"}`}>
                  <button aria-label={on ? "Deselect" : "Select"} onClick={(e) => { e.stopPropagation(); toggle(r.m.id); }} className={`flex h-[16px] w-[16px] items-center justify-center rounded-[4px] border ${on ? "border-accent bg-accent text-white" : "border-line2 text-transparent"}`}><I.check size={10} /></button>
                  <Logo name={r.m.company} repo={r.m.repo} size={18} /><span className="min-w-0 flex-1 truncate font-[450]">{r.m.company}</span>
                  <span className="hidden sm:block"><Chip><HI size={12} />{r.head.label}</Chip></span><Chip><span className={`h-1.5 w-1.5 rounded-full ${r.status.dot}`} />{r.status.label}</Chip>
                </div>); })}
            </section>); })}
        </div>)}
      {rows.length === 0 && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-fg3"><p>No accounts match. <button className="pointer-events-auto text-accentfg" onClick={() => { setHide([]); setParked(true); }}>Clear filters</button></p></div>}

      {sel.length > 0 && (
        <div role="toolbar" aria-label="Selection" className="pop fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-[10px] bg-raised p-1.5 text-[12.5px]" style={{ boxShadow: "var(--shadow)" }}>
          <span className="px-2.5 text-fg3">{sel.length} selected</span>
          {one && <button onClick={() => cmd.act("outreach", one)} className="flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2.5 hover:bg-hover"><I.mail size={13} className="text-fg3" />Prepare outreach</button>}
          {one && <button onClick={() => cmd.act("evaluation", one)} className="flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2.5 hover:bg-hover"><I.target size={13} className="text-fg3" />Create evaluation</button>}
          <button onClick={() => void park(sel, !allParked)} className="flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2.5 hover:bg-hover"><I.pause size={13} className="text-fg3" />{allParked ? "Unpark" : "Park"}</button>
          <button onClick={() => cmd.open()} className="flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2.5 hover:bg-hover"><I.terminal size={13} className="text-fg3" />Command</button>
          <button onClick={() => setSel([])} aria-label="Clear selection" className="flex h-7 w-7 items-center justify-center rounded-[6px] text-fg3 hover:bg-hover hover:text-fg"><I.x size={13} /></button>
        </div>)}
      {active && <AccountDrawer mission={active} onClose={() => open(null)} />}
    </div>
  );
}
export default function Overview() { return <Suspense fallback={null}><Board /></Suspense>; }
