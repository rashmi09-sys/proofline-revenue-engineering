"use client";
import { useDb } from "@/components/db";
import { Note, Page, Pill, Sec, field } from "@/components/ui";
import type { Milestone } from "@/lib/types";

const PHASES: [Milestone["phase"], string, string][] = [[30, "Days 1 to 30", "Establish understanding and validate demand"], [60, "Days 31 to 60", "Validate repeatability"], [90, "Days 61 to 90", "Build the foundation for scale"]];
export default function Playbook() {
  const { ws, mutate } = useDb();
  if (!ws) return null;
  const title = (id: string) => ws.milestones.find((m) => m.id === id)?.title ?? id;
  const done = (id: string) => ws.milestones.find((m) => m.id === id)?.status === "done";
  return (
    <Page kicker="Operate" title="Founding revenue playbook" lede="How I would spend the first ninety days. Each milestone names the outcome, how it is measured, what evidence proves it, what it depends on, and the gate at which someone can say no.">
      <Note>These are my proposals, not Proofline&apos;s hiring targets: the job description sets none. There are no revenue figures because I do not know the baseline funnel or how long a sale takes. The first milestone that produces those numbers is in the first thirty days.</Note>
      <div className="my-6 grid gap-px overflow-hidden rounded-[6px] border border-line bg-line sm:grid-cols-3">{PHASES.map(([p, d, n]) => { const list = ws.milestones.filter((m) => m.phase === p), k = list.filter((m) => m.status === "done").length; return (
        <a key={p} href={`#phase-${p}`} className="bg-surface px-4 py-3 hover:bg-page"><p className="mono text-[10.5px] uppercase tracking-wide text-muted">{d}</p><p className="font-display text-[15.5px] font-semibold leading-snug">{n}</p><div className="mt-2 h-1 rounded-full bg-quiet"><div className="h-1 rounded-full bg-accent transition-[width] duration-200" style={{ width: `${(k / list.length) * 100}%` }} /></div><p className="num mt-1 text-[11.5px] text-muted">{k} of {list.length} done</p></a>); })}</div>
      {PHASES.map(([p, d, n]) => (
        <Sec key={p} id={`phase-${p}`} n={d} title={n}>
          <ol className="divide-y divide-line">{ws.milestones.filter((m) => m.phase === p).map((m) => { const open = m.dependsOn.filter((x) => !done(x)); return (
            <li key={m.id} className="grid gap-x-8 gap-y-2 py-4 lg:grid-cols-[1fr_1fr_150px]">
              <div><h3 className="text-[15px]">{m.title}</h3><p className="mt-1 text-[13.5px]">{m.outcome}</p>{m.dependsOn.length > 0 && <p className="mt-1.5 text-[12px] text-muted">Depends on: {m.dependsOn.map((x) => <span key={x} className={`mr-2 ${done(x) ? "text-go" : "text-risk"}`}>{title(x)} ({done(x) ? "done" : "open"})</span>)}</p>}</div>
              <dl className="space-y-1.5 text-[13px]"><div><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">Measure</dt><dd>{m.measure}</dd></div><div><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">Evidence</dt><dd>{m.evidence}</dd></div><div><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">Decision gate</dt><dd>{m.gate}</dd></div></dl>
              <div><label htmlFor={`ms-${m.id}`} className="mb-1 block text-[12px] text-muted">Status</label><select id={`ms-${m.id}`} className={field} value={m.status} onChange={(e) => void mutate({ type: "patch", collection: "milestones", id: m.id, patch: { status: e.target.value } }, "Milestone updated")}><option>not started</option><option>in progress</option><option>done</option><option>blocked</option></select>{open.length > 0 && m.status !== "not started" && m.status !== "blocked" && <p className="mt-1 text-[11.5px] text-risk">Started with {open.length} dependenc{open.length === 1 ? "y" : "ies"} open.</p>}<p className="mt-1.5"><Pill tone="lime">proposed</Pill></p></div>
            </li>); })}</ol>
        </Sec>))}
    </Page>
  );
}
