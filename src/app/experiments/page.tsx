"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Num, Pill, field, lab } from "@/components/ui";
import { Card, Drawer, Frame, Stat } from "@/components/kit";
import { experimentCall } from "@/lib/rules";

export default function Experiments() {
  const { ws, mutate } = useDb();
  const [open, setOpen] = useState<string | null>(null);
  if (!ws) return null;
  const patch = (id: string, p: Record<string, unknown>, ok = "Saved") => void mutate({ type: "patch", collection: "experiments", id, patch: p }, ok);
  const counts = (s: string) => ws.experiments.filter((e) => e.status === s).length;
  const e = ws.experiments.find((x) => x.id === open);
  const call = e ? experimentCall(e) : null;
  const first = ws.experiments.find((x) => x.status === "running") ?? ws.experiments[0];
  return (
    <Frame stage="Understand" title="Revenue experiments" purpose="Thresholds are set before the result. No result, no recommendation." action={first && <Btn kind="primary" onClick={() => setOpen(first.id)}>Record a result</Btn>}>
      <div className="mb-4 grid grid-cols-4 gap-4 rounded-[10px] border border-line bg-surface p-4">{(["proposed", "running", "concluded", "stopped"] as const).map((s) => <Stat key={s} label={s} value={counts(s)} />)}</div>
      <Card title="Register" action={<span>result against threshold</span>} pad={false}>
        <ul className="divide-y divide-line">{ws.experiments.map((x) => { const c = experimentCall(x); const scale = Math.max(x.threshold * 1.5, x.resultValue ?? 0, 1); return (
          <li key={x.id}><button onClick={() => setOpen(x.id)} className="grid w-full items-center gap-x-4 gap-y-1.5 px-4 py-2.5 text-left hover:bg-page md:grid-cols-[1fr_220px_110px]">
            <span className="min-w-0"><span className="mono block text-[10px] uppercase tracking-[0.08em] text-muted">{x.type}</span><span className="block truncate text-[13.5px] font-medium">{x.title}</span></span>
            <span className="relative block h-5" title={`Threshold ${x.threshold}${x.unit === "%" ? "%" : " " + x.unit}`}>
              <span className="absolute inset-x-0 top-2 h-1.5 rounded-full bg-quiet" />
              {x.resultValue !== null && <span className={`absolute left-0 top-2 h-1.5 rounded-full ${x.resultValue >= x.threshold ? "bg-go" : "bg-risk"}`} style={{ width: `${Math.min(100, (x.resultValue / scale) * 100)}%` }} />}
              <span className="absolute top-0.5 h-4 w-0.5 bg-ink" style={{ left: `${(x.threshold / scale) * 100}%` }} />
              <span className="mono absolute -top-0.5 text-[9.5px] text-muted" style={{ left: `calc(${(x.threshold / scale) * 100}% + 5px)` }}>{x.threshold}{x.unit === "%" ? "%" : ""}</span>
            </span>
            <span className="flex items-center justify-between gap-2 md:justify-end"><Pill tone={x.status === "running" ? "lime" : x.status === "concluded" ? "go" : "plain"}>{x.status}</Pill><span className={`text-[12px] ${c.call === "Double down" ? "font-medium text-go" : c.call === "Stop" ? "font-medium text-risk" : c.call === "Modify" ? "font-medium" : "text-muted"}`}>{c.call === "No evidence yet" ? "—" : c.call}</span></span>
          </button></li>); })}</ul>
      </Card>
      <Drawer open={Boolean(e)} onClose={() => setOpen(null)} title={e?.title ?? ""} kicker={e?.type} wide>
        {e && call && (<>
          <p>{e.hypothesis}</p>
          <div className="grid gap-3 rounded-[8px] border border-line bg-page p-3 sm:grid-cols-3">
            <div><label htmlFor={`st-${e.id}`} className={lab}>Status</label><select id={`st-${e.id}`} className={field} value={e.status} onChange={(ev) => patch(e.id, { status: ev.target.value }, "Status updated")}><option>proposed</option><option>running</option><option>concluded</option><option>stopped</option></select></div>
            <div><label htmlFor={`rv-${e.id}`} className={lab}>Result ({e.unit})</label><Num id={`rv-${e.id}`} nullable value={e.resultValue} onCommit={(v) => patch(e.id, { resultValue: v }, "Result recorded")} /></div>
            <div><label htmlFor={`rn-${e.id}`} className={lab}>Sample size</label><Num id={`rn-${e.id}`} nullable value={e.sample} onCommit={(v) => patch(e.id, { sample: v }, "Sample recorded")} /></div>
            <p className="text-[12.5px] sm:col-span-3"><span className="font-medium">{call.call}.</span> {call.why} {e.resultValue !== null && <BasisTag basis={e.basis === "simulated" ? "simulated" : "customer"}>{e.basis === "simulated" ? "Simulated result" : "Entered by operator"}</BasisTag>}</p>
          </div>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {[["Target audience", e.audience], ["Baseline", e.baseline], ["Measurement method", e.method], ["Decision threshold", `${e.metric}: ${e.threshold}${e.unit === "%" ? "%" : " " + e.unit}`], ["Timeline", e.timeline], ["Why run it", e.why]].map(([k, v]) => <div key={k}><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </>)}
      </Drawer>
    </Frame>
  );
}
