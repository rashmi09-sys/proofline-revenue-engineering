"use client";
import { useDb } from "@/components/db";
import { Chip, Notice, PageHeader, Panel, Tag, fieldCls } from "@/components/ui";
import { PHASES } from "@/lib/plan";
import type { Milestone } from "@/lib/types";

const STATUS: Record<Milestone["status"], string> = { not_started: "Not started", in_progress: "In progress", done: "Done", blocked: "Blocked" };

export default function Plan() {
  const { db, mutate } = useDb();
  if (!db) return null;
  const ms = db.milestones;
  const done = ms.filter((m) => m.status === "done").length;
  const title = (id: string) => ms.find((m) => m.id === id)?.title ?? id;

  return (
    <>
      <PageHeader title="First 30 days" lede="How I would run the first month. Each milestone is tied to a line of the job description, has an owner and a measure, and can be updated here as it moves." />
      <Notice><Tag kind="target" /> <span className="ml-1">The job description sets no numeric targets or dates; its success measures are qualitative. Every number below is a stretch target I am proposing, to be agreed or cut with the founder in week one.</span></Notice>

      <div className="my-5 grid gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-4">
        {PHASES.map((ph) => {
          const list = ms.filter((m) => m.phase === ph.n);
          const d = list.filter((m) => m.status === "done").length;
          return (
            <a key={ph.n} href={`#phase-${ph.n}`} className="bg-surface p-4 transition-colors duration-150 hover:bg-page">
              <div className="font-mono text-[11px] text-muted">{ph.days}</div>
              <div className="font-display text-[16px] font-semibold">{ph.name}</div>
              <div className="mt-2 h-1.5 rounded-[2px] bg-quiet"><div className="h-1.5 rounded-[2px] bg-accent transition-[width] duration-200" style={{ width: `${(d / list.length) * 100}%` }} /></div>
              <div className="num mt-1 text-[11.5px] text-muted">{d} of {list.length} done</div>
            </a>
          );
        })}
      </div>
      <p className="mb-4 text-[12.5px] text-muted"><span className="num">{done}</span> of <span className="num">{ms.length}</span> milestones done.</p>

      <div className="space-y-6">
        {PHASES.map((ph) => (
          <Panel key={ph.n} id={`phase-${ph.n}`} title={<>{ph.name} <span className="ml-1 font-mono text-[11.5px] font-normal text-muted">{ph.days}</span></>}>
            <ul className="divide-y divide-line">
              {ms.filter((m) => m.phase === ph.n).map((m) => {
                const pct = m.target ? Math.min(100, (m.current / m.target) * 100) : 0;
                const blockedBy = m.dependsOn.filter((id) => ms.find((x) => x.id === id)?.status !== "done");
                return (
                  <li key={m.id} className="grid gap-x-6 gap-y-3 px-4 py-4 lg:grid-cols-[1fr_300px]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="text-[15px]">{m.title}</h3><Chip tone={m.status === "done" ? "good" : m.status === "blocked" ? "risk" : "plain"}>{STATUS[m.status]}</Chip></div>
                      <p className="mt-1 text-[13.5px]">{m.outcome}</p>
                      <p className="mt-1.5 border-l-2 border-line pl-2.5 text-[12.5px] text-muted"><span className="font-mono text-[11px]">Job description:</span> {m.jdEvidence}</p>
                      {m.dependsOn.length > 0 && <p className="mt-1.5 text-[12px] text-muted">Depends on: {m.dependsOn.map((id) => <span key={id} className={`mr-1.5 ${blockedBy.includes(id) ? "text-risk" : "text-accent-2"}`}>{title(id)}{blockedBy.includes(id) ? " (open)" : " (done)"}</span>)}</p>}
                    </div>
                    <div className="space-y-2">
                      <div>
                        <div className="num flex items-baseline justify-between text-[12.5px]"><span className="text-muted">{m.metric}</span><span className="font-mono">{m.current}/{m.target}</span></div>
                        <div className="mt-1 h-1.5 rounded-[2px] bg-quiet"><div className="h-1.5 rounded-[2px] bg-accent transition-[width] duration-200" style={{ width: `${pct}%` }} /></div>
                      </div>
                      <div className="grid grid-cols-[84px_1fr] gap-2">
                        <div><label htmlFor={`cur-${m.id}`} className="mb-1 block text-[11px] text-muted">Progress</label><input id={`cur-${m.id}`} type="number" min={0} className={`${fieldCls} num`} value={m.current} onChange={(e) => void mutate({ type: "milestone.update", id: m.id, patch: { current: Math.max(0, Number(e.target.value) || 0) } })} /></div>
                        <div><label htmlFor={`st-${m.id}`} className="mb-1 block text-[11px] text-muted">Status</label><select id={`st-${m.id}`} className={fieldCls} value={m.status} onChange={(e) => void mutate({ type: "milestone.update", id: m.id, patch: { status: e.target.value as Milestone["status"] } }, "Milestone updated")}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                      </div>
                      <div className="flex items-center justify-between text-[12px] text-muted"><span>Owner: {m.owner}</span><Tag kind="target" /></div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>
    </>
  );
}
