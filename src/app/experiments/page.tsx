"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Note, Num, Page, Pill, Sec, field, lab } from "@/components/ui";
import { experimentCall } from "@/lib/rules";

export default function Experiments() {
  const { ws, mutate, env } = useDb();
  const [open, setOpen] = useState<string | null>(null);
  if (!ws) return null;
  const patch = (id: string, p: Record<string, unknown>, ok = "Saved") => void mutate({ type: "patch", collection: "experiments", id, patch: p }, ok);
  const counts = (s: string) => ws.experiments.filter((e) => e.status === s).length;
  return (
    <Page kicker="Understand" title="Revenue experiments" lede="A sales process becomes repeatable by being wrong on purpose and writing it down. Each experiment has its threshold set before it starts. Nothing here recommends anything until a real result is entered.">
      {env === "live" ? <Note>No experiment has run. Baselines are unknown until the founder shares existing numbers, and every result field is empty.</Note> : <Note>Demo environment: two experiments carry simulated results so the decision rule can be seen working.</Note>}
      <Sec title="Register" aside={<span>{counts("proposed")} proposed · {counts("running")} running · {counts("concluded")} concluded · {counts("stopped")} stopped</span>}>
        <ul className="divide-y divide-line border-b border-line">{ws.experiments.map((e) => { const call = experimentCall(e); const isOpen = open === e.id; return (
          <li key={e.id} className="py-3">
            <button className="grid w-full gap-x-6 gap-y-1 text-left md:grid-cols-[170px_1fr_170px]" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.id)}>
              <span><span className="mono block text-[10.5px] uppercase tracking-wide text-muted">{e.type}</span><Pill tone={e.status === "running" ? "lime" : e.status === "concluded" ? "go" : "plain"}>{e.status}</Pill></span>
              <span><span className="block font-medium">{e.title}</span><span className="block text-[13px] text-muted">{e.hypothesis}</span></span>
              <span className="text-[12.5px]"><span className="mono block text-[10.5px] uppercase tracking-wide text-muted">Call</span><span className={call.call === "Double down" ? "font-medium text-go" : call.call === "Stop" ? "font-medium text-risk" : call.call === "Modify" ? "font-medium" : "text-muted"}>{call.call}</span></span>
            </button>
            {isOpen && (
              <div className="rise mt-3 grid gap-x-8 gap-y-3 md:grid-cols-[1fr_300px] md:pl-[194px]">
                <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
                  {[["Target audience", e.audience], ["Baseline", e.baseline], ["Measurement method", e.method], ["Decision threshold", `${e.metric}: ${e.threshold}${e.unit === "%" ? "%" : " " + e.unit}`], ["Timeline", e.timeline], ["Why run it", e.why]].map(([k, v]) => <div key={k}><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">{k}</dt><dd>{v}</dd></div>)}
                </dl>
                <div className="space-y-2 rounded-[6px] border border-line bg-surface p-3">
                  <div><label htmlFor={`st-${e.id}`} className={lab}>Status</label><select id={`st-${e.id}`} className={field} value={e.status} onChange={(ev) => patch(e.id, { status: ev.target.value }, "Status updated")}><option>proposed</option><option>running</option><option>concluded</option><option>stopped</option></select></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label htmlFor={`rv-${e.id}`} className={lab}>Result ({e.unit})</label><Num id={`rv-${e.id}`} nullable value={e.resultValue} onCommit={(v) => patch(e.id, { resultValue: v }, "Result recorded")} /></div>
                    <div><label htmlFor={`rn-${e.id}`} className={lab}>Sample size</label><Num id={`rn-${e.id}`} nullable value={e.sample} onCommit={(v) => patch(e.id, { sample: v }, "Sample recorded")} /></div>
                  </div>
                  <p className="text-[12.5px]"><span className="font-medium">{call.call}.</span> {call.why}</p>
                  {e.resultValue !== null && <p><BasisTag basis={e.basis === "simulated" ? "simulated" : "customer"}>{e.basis === "simulated" ? "Simulated result" : "Entered by operator"}</BasisTag></p>}
                </div>
              </div>)}
          </li>); })}</ul>
      </Sec>
    </Page>
  );
}
