"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Empty, Note, Num, Page, Pill, Sec, day, field, lab } from "@/components/ui";
import { JOURNEY, type Org } from "@/lib/types";
import { adoptionFlags, isRetained, measures, stageIndex } from "@/lib/rules";
import { uid } from "@/lib/reducer";

export default function Adoption() {
  const { ws, mutate, env } = useDb();
  const [sel, setSel] = useState<string | null>(null);
  const [name, setName] = useState("");
  if (!ws) return null;
  const m = measures(ws);
  const o = ws.orgs.find((x) => x.id === sel) ?? ws.orgs[0];
  const flags = o ? adoptionFlags(o) : [];
  const patch = (p: Partial<Org>, ok = "Saved") => o && void mutate({ type: "patch", collection: "orgs", id: o.id, patch: p as Record<string, unknown> }, ok);
  const four: [string, number, string][] = [["Registered", m.registrations, "GitHub App installed"], ["Evaluating", m.evaluating, "A decision room is open"], ["Retained", m.retained, "Reviews in the last 30 days after a first useful review"], ["Paying", m.paying, "Has paid"]];
  return (
    <Page kicker="Convert" title="Adoption and expansion" lede="Ownership continues after the signature. Nine stages from install to a renewal decision, with rules that say plainly why an organisation is flagged. Only what telemetry or the customer supplies is tracked.">
      <div className="mb-2 grid gap-px overflow-hidden rounded-[6px] border border-line bg-line sm:grid-cols-4">{four.map(([k, v, d]) => <div key={k} className="bg-surface px-4 py-3"><p className="mono text-[10.5px] uppercase tracking-wide text-muted">{k}</p><p className="num font-display text-[24px] font-semibold leading-tight">{env === "live" && ws.orgs.length === 0 && k !== "Evaluating" ? <span className="text-[15px] font-normal text-muted">unavailable</span> : v}</p><p className="text-[11.5px] text-muted">{d}</p></div>)}</div>
      <p className="mb-7 text-[12px] text-muted">Four separate counts. An organisation can be in more than one, and they are never added together. {env === "live" ? "In the live workspace three are unavailable: they need Proofline's console analytics, which I do not have." : "Simulated."}</p>

      {ws.orgs.length === 0 ? (
        <Empty title="No organisations are being tracked">There is no customer telemetry in the live workspace, so there is nothing to show and nothing has been invented. Switch to the demo environment to see the journey with simulated organisations, or add one you are told about below.</Empty>
      ) : (
        <div className="grid gap-x-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="min-w-0">
            <Sec n="01" title="Organisations by stage reached">
              <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-[13px]">
                <thead className="text-left text-[11.5px] text-muted"><tr className="border-b border-line"><th className="py-2 pr-2 font-normal">Organisation</th><th className="px-2 py-2 font-normal">Journey</th><th className="px-2 py-2 font-normal">Reviews 30d</th><th className="py-2 pl-2 font-normal">Flags</th></tr></thead>
                <tbody className="divide-y divide-line">{ws.orgs.map((x) => { const idx = stageIndex(x), fl = adoptionFlags(x); return (
                  <tr key={x.id} onClick={() => setSel(x.id)} className={`cursor-pointer align-top hover:bg-surface ${o?.id === x.id ? "bg-surface shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}>
                    <td className="py-2 pr-2 pl-2"><button className="text-left font-medium hover:underline" onClick={() => setSel(x.id)}>{x.name}</button><div className="mt-0.5 flex flex-wrap gap-1">{x.paying && <Pill tone="go">paying</Pill>}{x.evaluating && <Pill tone="lime">evaluating</Pill>}{isRetained(x) && <Pill>retained</Pill>}</div></td>
                    <td className="px-2 py-2"><span className="flex gap-0.5" aria-label={`Stage ${idx + 1} of ${JOURNEY.length}`}>{JOURNEY.map((s, i) => <i key={s} title={s} className={`h-3 w-3 rounded-[2px] ${x.events[s] ? "bg-accent" : "bg-quiet"}`} />)}</span><span className="mt-0.5 block text-[11.5px] text-muted">{idx >= 0 ? JOURNEY[idx] : "not started"}</span></td>
                    <td className="num px-2 py-2">{x.reviews30}<span className="text-muted"> / {x.reviewsPrev30} before</span></td>
                    <td className="py-2 pl-2">{fl.length ? <Pill tone="risk">{fl.length}</Pill> : <span className="text-muted">none</span>}</td>
                  </tr>); })}</tbody>
              </table></div>
            </Sec>
          </div>
          {o && (
            <div className="min-w-0">
              <Sec n="02" title={o.name} aside={<BasisTag basis={o.basis} />}>
                <ol className="space-y-1">{JOURNEY.map((s, i) => (
                  <li key={s} className="grid grid-cols-[18px_1fr_150px] items-center gap-2 text-[13.5px]"><span className={`mono text-[11px] ${o.events[s] ? "text-go" : "text-muted"}`}>{o.events[s] ? "●" : "○"}</span><span className={o.events[s] ? "" : "text-muted"}>{s}{i === 3 && <span className="text-[11.5px] text-muted"> · where available</span>}</span>
                    <input aria-label={`Date: ${s}`} type="date" className={`${field} !py-1 text-[12.5px]`} value={(o.events[s] ?? "").slice(0, 10)} onChange={(e) => { const ev = { ...o.events }; if (e.target.value) ev[s] = new Date(e.target.value).toISOString(); else delete ev[s]; patch({ events: ev }, "Journey updated"); }} /></li>))}</ol>
                <div className="mt-3 grid grid-cols-4 gap-2">{([["reviews30", "Reviews, 30d"], ["reviewsPrev30", "Prior 30d"], ["repos", "Repos"], ["reposActive", "Active repos"]] as const).map(([k, l]) => <div key={k}><label htmlFor={`o-${k}`} className={lab}>{l}</label><Num id={`o-${k}`} value={o[k]} onCommit={(v) => patch({ [k]: v ?? 0 }, "Usage updated")} /></div>)}</div>
              </Sec>
              <Sec n="03" title="Friction and decline" aside={<span>Each flag shows its rule</span>}>
                {flags.length === 0 ? <p className="text-[13.5px] text-muted">No rule is triggered.</p> : <ul className="space-y-2.5">{flags.map((f) => (
                  <li key={f.rule} className="rounded-[6px] border border-risk/30 bg-surface px-3 py-2 text-[13.5px]"><p className="font-medium text-risk">{f.text}</p><p className="mono mt-0.5 text-[11px] text-muted">rule: {f.rule}</p><p className="mt-1">{f.intervention}</p>
                    <div className="no-print mt-1.5"><Btn small disabled={o.interventions.some((i) => i.text === f.intervention)} onClick={() => void mutate({ type: "sub.add", collection: "orgs", id: o.id, list: "interventions", item: { id: uid("i"), text: f.intervention, done: false } }, "Added to the intervention plan")}>Add to intervention plan</Btn></div></li>))}</ul>}
              </Sec>
              <Sec n="04" title="Intervention plan">
                {o.interventions.length === 0 ? <p className="text-[13.5px] text-muted">Nothing planned.</p> : <ul className="space-y-1.5">{o.interventions.map((i) => <li key={i.id}><label className="flex cursor-pointer items-start gap-2 text-[13.5px]"><input type="checkbox" className="mt-1 accent-[#0c3b26]" checked={i.done} onChange={(e) => void mutate({ type: "sub.patch", collection: "orgs", id: o.id, list: "interventions", itemId: i.id, patch: { done: e.target.checked } }, e.target.checked ? "Done" : "Reopened")} /><span className={i.done ? "text-muted line-through" : ""}>{i.text}</span></label></li>)}</ul>}
              </Sec>
              <Sec n="05" title="Expansion hypothesis"><textarea aria-label="Expansion hypothesis" rows={2} className={field} placeholder="None yet. What would make a second team want this?" defaultValue={o.expansion} key={o.id} onBlur={(e) => e.target.value !== o.expansion && patch({ expansion: e.target.value })} /></Sec>
            </div>)}
        </div>)}

      <Sec title="Track an organisation">
        <form className="flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; const id = uid("org"); void mutate({ type: "add", collection: "orgs", item: { id, name: name.trim(), basis: env === "demo" ? "simulated" : "customer", paying: false, evaluating: false, plan: "", events: {}, reviews30: 0, reviewsPrev30: 0, repos: 0, reposActive: 0, interventions: [], expansion: "" } }, "Organisation added").then((ok) => { if (ok) { setName(""); setSel(id); } }); }}>
          <input aria-label="Organisation name" className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of an organisation you have real information about" /><Btn type="submit" disabled={!name.trim()}>Add</Btn>
        </form>
        {env === "live" && <p className="mt-1.5 text-[12px] text-muted">In the live workspace, enter only what the customer or the console tells you. Dates default to empty, not to today.</p>}
      </Sec>
      {env === "demo" && <Note>Sample organisations and their numbers are simulated. Friction rules are real code and would run unchanged on real data. {day(new Date().toISOString())}</Note>}
    </Page>
  );
}
