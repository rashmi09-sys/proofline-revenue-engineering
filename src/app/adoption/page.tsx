"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Empty, Num, Pill, field, lab } from "@/components/ui";
import { Card, Drawer, Frame, Stat, Tip } from "@/components/kit";
import { JOURNEY, type Org } from "@/lib/types";
import { adoptionFlags, isRetained, measures } from "@/lib/rules";
import { uid } from "@/lib/reducer";

const PHASE = ["Activate", "Activate", "Activate", "Deepen", "Deepen", "Retain", "Expand", "Expand", "Renew"];
export default function Adoption() {
  const { ws, mutate, env } = useDb();
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  if (!ws) return null;
  const m = measures(ws);
  const o = ws.orgs.find((x) => x.id === sel);
  const flags = o ? adoptionFlags(o) : [];
  const patch = (p: Partial<Org>, ok = "Saved") => o && void mutate({ type: "patch", collection: "orgs", id: o.id, patch: p as Record<string, unknown> }, ok);
  const na = env === "live" && ws.orgs.length === 0;
  const four: [string, number, string][] = [["Registered", m.registrations, "GitHub App installed"], ["Evaluating", m.evaluating, "Decision rooms marked active. Drafts do not count"], ["Retained", m.retained, "Reviews in the last 30 days after a first useful review"], ["Paying", m.paying, "Has paid"]];
  const maxR = Math.max(1, ...ws.orgs.flatMap((x) => [x.reviews30, x.reviewsPrev30]));
  return (
    <Frame stage="Convert" title="Adoption and expansion" purpose="Install to renewal, with the rule behind every flag." action={<Btn kind="primary" onClick={() => setAdding(true)}>Track an organisation</Btn>}>
      <div className="mb-4 grid grid-cols-2 gap-4 rounded-[10px] border border-line bg-surface p-4 sm:grid-cols-4">{four.map(([k, v, hint], i) => <Stat key={k} label={k} hint={hint} value={na && i !== 1 ? <span className="text-[13px] font-normal text-muted">unavailable</span> : v} />)}</div>
      {ws.orgs.length === 0 ? <Empty title="No organisations are tracked">No customer telemetry exists here, so nothing is shown and nothing is invented. The demo environment has simulated organisations.</Empty> : (
        <Card title="Lifecycle" action={<span>counts overlap · never summed</span>} pad={false}>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-separate border-spacing-0 text-[13px]">
            <thead><tr>
              <th className="border-b border-line px-4 py-2" />
              {JOURNEY.map((s, i) => <th key={s} className={`border-b border-line px-1 py-2 text-center font-normal ${i > 0 && PHASE[i] !== PHASE[i - 1] ? "border-l border-l-line" : ""}`}><Tip text={s} side="bottom"><span tabIndex={0} className="mono block cursor-help text-[10px] uppercase tracking-wide text-muted">{i === 0 || PHASE[i] !== PHASE[i - 1] ? PHASE[i] : <span aria-hidden>·</span>}</span></Tip></th>)}
              <th className="border-b border-line px-3 py-2 text-left font-normal"><span className="mono text-[10px] uppercase tracking-wide text-muted">Reviews</span></th><th className="border-b border-line px-3 py-2" />
            </tr></thead>
            <tbody>{ws.orgs.map((x) => { const fl = adoptionFlags(x); return (
              <tr key={x.id} onClick={() => setSel(x.id)} className="cursor-pointer hover:bg-page">
                <td className="border-b border-line px-4 py-2.5"><button className="text-left font-medium hover:underline" onClick={() => setSel(x.id)}>{x.name}</button><span className="mt-0.5 flex gap-1">{x.paying && <Pill tone="go">paying</Pill>}{x.evaluating && <Pill tone="lime">evaluating</Pill>}{isRetained(x) && <Pill>retained</Pill>}</span></td>
                {JOURNEY.map((s, i) => <td key={s} className={`relative border-b border-line px-1 py-2.5 text-center ${i > 0 && PHASE[i] !== PHASE[i - 1] ? "border-l border-l-line" : ""}`} title={`${s}${x.events[s] ? `: ${x.events[s].slice(0, 10)}` : ": not reached"}`}>{i > 0 && x.events[s] && x.events[JOURNEY[i - 1]] && <i className="absolute left-0 top-1/2 h-0.5 w-1/2 -translate-y-1/2 bg-accent" />}{i < 8 && x.events[s] && x.events[JOURNEY[i + 1]] && <i className="absolute right-0 top-1/2 h-0.5 w-1/2 -translate-y-1/2 bg-accent" />}<i className={`relative inline-block h-3 w-3 rounded-full ${x.events[s] ? "bg-accent" : "border border-line bg-surface"}`} /></td>)}
                <td className="border-b border-line px-3 py-2.5"><span className="flex items-end gap-1" title={`${x.reviews30} in the last 30 days, ${x.reviewsPrev30} in the 30 before`}><i className="w-2 rounded-sm bg-quiet" style={{ height: 4 + (x.reviewsPrev30 / maxR) * 20 }} /><i className={`w-2 rounded-sm ${x.reviews30 < x.reviewsPrev30 * 0.5 ? "bg-risk" : "bg-go"}`} style={{ height: 4 + (x.reviews30 / maxR) * 20 }} /><span className="num ml-1 text-[12px]">{x.reviews30}</span></span></td>
                <td className="border-b border-line px-3 py-2.5 text-right">{fl.length > 0 && <Pill tone="risk">{fl.length} flag{fl.length > 1 ? "s" : ""}</Pill>}</td>
              </tr>); })}</tbody>
          </table></div>
        </Card>)}

      <Drawer open={Boolean(o)} onClose={() => setSel(null)} title={o?.name ?? ""} kicker="Organisation" wide>
        {o && (<>
          <BasisTag basis={o.basis} />
          <div><h3 className="mb-1.5 text-[13px]">Activation milestones</h3>
            <ol className="space-y-1">{JOURNEY.map((s, i) => (
              <li key={s} className="grid grid-cols-[14px_1fr_140px] items-center gap-2"><i className={`h-2.5 w-2.5 rounded-full ${o.events[s] ? "bg-accent" : "border border-line"}`} /><span className={o.events[s] ? "" : "text-muted"}>{s}{i === 3 && <span className="text-[11.5px] text-muted"> · where available</span>}</span>
                <input aria-label={`Date: ${s}`} type="date" className={`${field} !py-1 text-[12.5px]`} value={(o.events[s] ?? "").slice(0, 10)} onChange={(e) => { const ev = { ...o.events }; if (e.target.value) ev[s] = new Date(e.target.value).toISOString(); else delete ev[s]; patch({ events: ev }, "Journey updated"); }} /></li>))}</ol></div>
          <div><h3 className="mb-1.5 text-[13px]">Retention signals</h3><div className="grid grid-cols-4 gap-2">{([["reviews30", "Reviews, 30d"], ["reviewsPrev30", "Prior 30d"], ["repos", "Repos"], ["reposActive", "Active repos"]] as const).map(([k, l]) => <div key={k}><label htmlFor={`o-${k}`} className={lab}>{l}</label><Num id={`o-${k}`} value={o[k]} onCommit={(v) => patch({ [k]: v ?? 0 }, "Usage updated")} /></div>)}</div></div>
          <div><h3 className="mb-1.5 text-[13px]">Friction and decline</h3>
            {flags.length === 0 ? <p className="text-muted">No rule is triggered.</p> : <ul className="space-y-2.5">{flags.map((f) => (
              <li key={f.rule} className="rounded-[8px] border border-risk/30 px-3 py-2"><p className="font-medium text-risk">{f.text}</p><p className="mono mt-0.5 text-[11px] text-muted">rule: {f.rule}</p><p className="mt-1">{f.intervention}</p>
                <div className="no-print mt-1.5"><Btn small disabled={o.interventions.some((i) => i.text === f.intervention)} onClick={() => void mutate({ type: "sub.add", collection: "orgs", id: o.id, list: "interventions", item: { id: uid("i"), text: f.intervention, done: false } }, "Added to the intervention plan")}>Add to intervention plan</Btn></div></li>))}</ul>}</div>
          <div><h3 className="mb-1.5 text-[13px]">Intervention plan</h3>{o.interventions.length === 0 ? <p className="text-muted">Nothing planned.</p> : <ul className="space-y-1.5">{o.interventions.map((i) => <li key={i.id}><label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1 accent-[#5e6ad2]" checked={i.done} onChange={(e) => void mutate({ type: "sub.patch", collection: "orgs", id: o.id, list: "interventions", itemId: i.id, patch: { done: e.target.checked } }, e.target.checked ? "Done" : "Reopened")} /><span className={i.done ? "text-muted line-through" : ""}>{i.text}</span></label></li>)}</ul>}</div>
          <div><h3 className="mb-1.5 text-[13px]">Expansion hypothesis</h3><textarea aria-label="Expansion hypothesis" rows={2} className={field} placeholder="None yet. What would make a second team want this?" defaultValue={o.expansion} key={o.id} onBlur={(e) => e.target.value !== o.expansion && patch({ expansion: e.target.value })} /></div>
        </>)}
      </Drawer>
      <Drawer open={adding} onClose={() => setAdding(false)} title="Track an organisation">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; const id = uid("org"); void mutate({ type: "add", collection: "orgs", item: { id, name: name.trim(), basis: env === "demo" ? "simulated" : "customer", paying: false, evaluating: false, plan: "", events: {}, reviews30: 0, reviewsPrev30: 0, repos: 0, reposActive: 0, interventions: [], expansion: "" } }, "Organisation added").then((ok) => { if (ok) { setName(""); setAdding(false); setSel(id); } }); }}>
          <input aria-label="Organisation name" className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="An organisation you have real information about" /><Btn type="submit" kind="primary" disabled={!name.trim()}>Add</Btn>
          {env === "live" && <p className="text-[12px] text-muted">In the live workspace, enter only what the customer or the console tells you. Dates default to empty, not to today.</p>}
        </form>
      </Drawer>
    </Frame>
  );
}
