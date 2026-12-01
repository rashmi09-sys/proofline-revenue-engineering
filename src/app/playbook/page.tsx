"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Btn, Pill, field } from "@/components/ui";
import { Card, Frame, Tip } from "@/components/kit";
import type { Milestone } from "@/lib/types";

const PHASES: [Milestone["phase"], string, string][] = [[30, "Days 1–30", "Understand and validate demand"], [60, "Days 31–60", "Validate repeatability"], [90, "Days 61–90", "Build the foundation for scale"]];
const DOT: Record<Milestone["status"], string> = { "not started": "border border-muted/50 bg-surface", "in progress": "bg-lime ring-1 ring-ink/40", done: "bg-go", blocked: "bg-risk" };
const ORDER: Milestone["status"][] = ["not started", "in progress", "done", "blocked"];
export default function Playbook() {
  const { ws, mutate } = useDb();
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  if (!ws) return null;
  const by = Object.fromEntries(ws.milestones.map((m) => [m.id, m]));
  const cur = by[sel ?? ""] ?? ws.milestones.find((m) => m.status !== "done") ?? ws.milestones[0];
  const focus = by[hover ?? ""] ?? cur;
  const needs = new Set(focus?.dependsOn ?? []);
  const unlocks = new Set(ws.milestones.filter((m) => focus && m.dependsOn.includes(focus.id)).map((m) => m.id));
  const total = ws.milestones.length, doneN = ws.milestones.filter((m) => m.status === "done").length;
  const set = (id: string, status: string) => void mutate({ type: "patch", collection: "milestones", id, patch: { status } }, "Milestone updated");
  const openDeps = cur ? cur.dependsOn.filter((x) => by[x]?.status !== "done") : [];
  return (
    <Frame stage="Operate" title="First 90 days" purpose="My proposal, not Proofline's targets. No revenue figures until a baseline exists." action={cur && <Btn kind="primary" onClick={() => set(cur.id, ORDER[(ORDER.indexOf(cur.status) + 1) % 3])}>{cur.status === "not started" ? "Start this milestone" : cur.status === "in progress" ? "Mark done" : "Reopen"}</Btn>}>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-quiet"><div className="h-2 rounded-full bg-go transition-[width] duration-200" style={{ width: `${(doneN / total) * 100}%` }} /></div><span className="num mono text-[11.5px] text-muted">{doneN}/{total} done</span>
            <span className="hidden items-center gap-3 text-[11.5px] text-muted sm:flex"><span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-[3px] border-2 border-go" />needs</span><span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-[3px] border-2 border-dashed border-ink" />unlocks</span></span></div>
          <div className="grid gap-3 md:grid-cols-3">{PHASES.map(([p, d, n]) => { const list = ws.milestones.filter((m) => m.phase === p), k = list.filter((m) => m.status === "done").length; return (
            <section key={p} id={`phase-${p}`} className="rounded-[10px] border border-line bg-surface">
              <header className="border-b border-line px-3 py-2.5"><p className="mono flex justify-between text-[10.5px] uppercase tracking-[0.08em] text-muted"><span>{d}</span><span className="num">{k}/{list.length}</span></p><h2 className="text-[14.5px] leading-snug">{n}</h2></header>
              <ol className="space-y-1.5 p-2">{list.map((m) => { const on = cur?.id === m.id; return (
                <li key={m.id}><button onClick={() => setSel(m.id)} onMouseEnter={() => setHover(m.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(m.id)} onBlur={() => setHover(null)} aria-pressed={on}
                  className={`flex w-full items-start gap-2 rounded-[8px] border-2 px-2.5 py-2 text-left text-[12.5px] leading-snug transition-colors duration-150 ${on ? "border-ink bg-add/50" : needs.has(m.id) ? "border-go bg-add/30" : unlocks.has(m.id) ? "border-dashed border-ink/70 bg-page" : "border-transparent bg-page hover:border-line"}`}>
                  <i className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[m.status]}`} title={m.status} /><span className="min-w-0 flex-1">{m.title}</span>{m.dependsOn.length > 0 && <span className="mono shrink-0 text-[10px] text-muted" title={`Depends on ${m.dependsOn.length}`}>↤{m.dependsOn.length}</span>}
                </button></li>); })}</ol>
            </section>); })}</div>
        </div>

        {cur && (
          <Card title={`Milestone · day ${cur.phase}`} action={<Tip text="My proposal. Needs founder validation."><span tabIndex={0}><Pill tone="lime">proposed</Pill></span></Tip>} className="self-start xl:sticky xl:top-6">
            <div key={cur.id} className="rise space-y-3 text-[13px]">
              <h2 className="text-[16px] leading-snug">{cur.title}</h2>
              <p>{cur.outcome}</p>
              <dl className="space-y-2.5">{([["Measured by", cur.measure], ["Evidence", cur.evidence], ["Decision gate", cur.gate]] as const).map(([k, v]) => <div key={k}><dt className="mono text-[10px] uppercase tracking-[0.08em] text-go">{k}</dt><dd>{v}</dd></div>)}</dl>
              {cur.dependsOn.length > 0 && <div><p className="mono mb-1 text-[10px] uppercase tracking-[0.08em] text-muted">Depends on</p><div className="flex flex-wrap gap-1">{cur.dependsOn.map((x) => <button key={x} onClick={() => setSel(x)} title={by[x]?.title} className={`mono rounded-full border px-2 py-0.5 text-[10.5px] ${by[x]?.status === "done" ? "border-go text-go" : "border-risk/50 text-risk"}`}>{x} · {by[x]?.status === "done" ? "done" : "open"}</button>)}</div></div>}
              <div><label htmlFor={`ms-${cur.id}`} className="mb-1 block text-[12px] text-muted">Status</label><select id={`ms-${cur.id}`} className={field} value={cur.status} onChange={(e) => set(cur.id, e.target.value)}>{ORDER.map((s) => <option key={s}>{s}</option>)}</select>
                {openDeps.length > 0 && cur.status !== "not started" && cur.status !== "blocked" && <p className="mt-1 text-[11.5px] text-risk">Started with {openDeps.length} dependenc{openDeps.length === 1 ? "y" : "ies"} open.</p>}</div>
            </div>
          </Card>)}
      </div>
    </Frame>
  );
}
