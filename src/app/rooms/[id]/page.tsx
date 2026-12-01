"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Copy, Doc, Download, Empty, Note, Page, Pill, Sec, day, field, lab } from "@/components/ui";
import { CRITERION_STATES, type CriterionState, type Room } from "@/lib/types";
import { roomSummary } from "@/lib/rules";
import { evaluationReport } from "@/lib/reports";
import { CASES } from "@/lib/clinic";
import { uid } from "@/lib/reducer";

const STATE_CLS: Record<CriterionState, string> = { unverified: "", passed: "text-go", failed: "text-risk", blocked: "text-risk" };
const GROUPS: [Room["criteria"][number]["group"], string, string][] = [["technical", "Technical", "Judged by the staff and platform engineers"], ["security", "Security", "Judged by whoever approves access"], ["business", "Business", "Judged by the decision owner"]];

export default function RoomPage() {
  const { id } = useParams<{ id: string }>();
  const { ws, mutate, env } = useDb();
  const [crit, setCrit] = useState({ text: "", group: "technical" as Room["criteria"][number]["group"] });
  if (!ws) return null;
  const r = ws.rooms.find((x) => x.id === id);
  if (!r) return <Empty title="No such room in this environment">Switch environment at the top right, or go back to <Link className="text-go underline" href="/rooms">decision rooms</Link>.</Empty>;
  const m = ws.missions.find((x) => x.id === r.missionId);
  const s = roomSummary(r.criteria);
  const patch = (p: Record<string, unknown>, ok = "Saved") => void mutate({ type: "patch", collection: "rooms", id: r.id, patch: p }, ok);
  const sub = (list: string, itemId: string, p: Record<string, unknown>, ok?: string) => void mutate({ type: "sub.patch", collection: "rooms", id: r.id, list, itemId, patch: p }, ok);
  const add = (list: string, item: Record<string, unknown>, ok: string) => mutate({ type: "sub.add", collection: "rooms", id: r.id, list, item }, ok);
  const report = m ? evaluationReport(r, m) : "";
  const text = (key: keyof Room, label: string, rows = 2, ph = "") => (<div><label htmlFor={`r-${key}`} className={lab}>{label}</label><textarea id={`r-${key}`} rows={rows} className={field} placeholder={ph} defaultValue={r[key] as string} onBlur={(e) => e.target.value !== r[key] && patch({ [key]: e.target.value })} /></div>);

  return (
    <Page kicker="Decision room" title={`${m?.company ?? "Evaluation"}: evaluation`} lede="What we agreed to test, who judges it, what has been shown, and what stands between here and a decision."
      actions={m ? <Link href={`/missions/${m.id}`} className="rounded-[5px] border border-line bg-surface px-3 py-1.5 text-[13.5px] font-medium hover:border-ink/50">Mission</Link> : null}>
      <div className="mb-7 grid gap-px overflow-hidden rounded-[6px] border border-line bg-line sm:grid-cols-5">
        <div className={`px-4 py-3 sm:col-span-1 ${s.verdict === "Criteria met" ? "bg-add" : s.failed || s.blocked ? "bg-risk-soft" : "bg-surface"}`}><p className="mono text-[10.5px] uppercase tracking-wide text-muted">Standing</p><p className="font-display text-[19px] font-semibold">{s.verdict}</p></div>
        {([["Passed", s.passed], ["Not met", s.failed], ["Blocked", s.blocked], ["Unverified", s.unverified]] as const).map(([k, v]) => <div key={k} className="bg-surface px-4 py-3"><p className="mono text-[10.5px] uppercase tracking-wide text-muted">{k}</p><p className="num font-display text-[19px] font-semibold">{v}</p></div>)}
      </div>
      {env === "live" && r.evidence.some((e) => e.basis === "proposed") && <div className="mb-6"><Note>This room is a draft prepared from public evidence. Nothing in it has been agreed with the customer.</Note></div>}

      <div className="grid gap-x-10 lg:grid-cols-[1fr_1.15fr]">
        <div className="min-w-0">
          <Sec n="01" title="Scope">
            <div className="space-y-3">
              {text("problem", "Customer problem, in their words", 3, "Not stated yet")}
              <div className="grid gap-3 sm:grid-cols-2"><div><label className={lab}>Representative repository</label><p className="mono rounded-[5px] border border-line bg-quiet/50 px-2.5 py-1.5 text-[12.5px]">{r.repo || "not chosen"}</p></div>{text("decisionOwner", "Decision owner", 1, "A named person")}</div>
              {text("path", "Target deployment path")}{text("scope", "Evaluation scope")}{text("participants", "Participants")}
              <div className="grid gap-3 sm:grid-cols-2">{text("timeline", "Timeline", 1)}{text("nextSteps", "Commercial next steps", 1)}</div>
            </div>
          </Sec>
          <Sec n="02" title="Setup blockers" aside={<span>{r.blockers.filter((b) => !b.resolved).length} open</span>}>
            {r.blockers.length === 0 && <p className="text-[13.5px] text-muted">None recorded.</p>}
            <ul className="space-y-1.5">{r.blockers.map((b) => <li key={b.id} className="flex items-start gap-2 text-[13.5px]"><input aria-label={`Resolved: ${b.text}`} type="checkbox" className="mt-1 accent-[#0c3b26]" checked={b.resolved} onChange={(e) => sub("blockers", b.id, { resolved: e.target.checked }, e.target.checked ? "Blocker resolved" : "Blocker reopened")} /><span className={b.resolved ? "text-muted line-through" : ""}>{b.text}{b.caseId && <> · <Link href={`/clinic?c=${b.caseId}`} className="text-go underline decoration-go/30 underline-offset-2">clinic case</Link></>}</span></li>)}</ul>
            <form className="no-print mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const t = (f.elements.namedItem("bt") as HTMLInputElement), c = (f.elements.namedItem("bc") as HTMLSelectElement); if (!t.value.trim()) return; void add("blockers", { id: uid("b"), text: t.value.trim(), caseId: c.value, resolved: false }, "Blocker recorded"); t.value = ""; }}>
              <input name="bt" aria-label="New blocker" className={`${field} min-w-[160px] flex-1`} placeholder="What is stopping the evaluation" /><select name="bc" aria-label="Related clinic case" className={`${field} !w-auto max-w-[190px]`}><option value="">No clinic case</option>{CASES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><Btn type="submit" small>Add</Btn>
            </form>
          </Sec>
          <Sec n="03" title="Open objections" aside={<span>{r.objections.filter((o) => !o.answer.trim()).length} unanswered</span>}>
            <ul className="space-y-3">{r.objections.map((o) => <li key={o.id}><p className="text-[13.5px] font-medium">&ldquo;{o.text}&rdquo;</p><textarea aria-label={`Answer to: ${o.text}`} rows={2} className={`${field} mt-1`} placeholder="Unanswered" defaultValue={o.answer} onBlur={(e) => e.target.value !== o.answer && sub("objections", o.id, { answer: e.target.value }, "Answer saved")} /></li>)}</ul>
            <form className="no-print mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("ob") as HTMLInputElement; if (!t.value.trim()) return; void add("objections", { id: uid("o"), text: t.value.trim(), answer: "" }, "Objection recorded"); t.value = ""; }}><input name="ob" aria-label="New objection" className={field} placeholder="An objection, as they said it" /><Btn type="submit" small>Add</Btn></form>
          </Sec>
          <Sec n="04" title="Evidence collected">
            <ol className="space-y-2 border-l border-line pl-3 text-[13.5px]">{r.evidence.map((e) => <li key={e.id}><span className="mono text-[11px] text-muted">{day(e.at)}</span> <BasisTag basis={e.basis} /> {e.text}</li>)}</ol>
            <form className="no-print mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("evi") as HTMLInputElement; if (!t.value.trim()) return; void add("evidence", { id: uid("e"), at: new Date().toISOString(), text: t.value.trim(), basis: env === "demo" ? "simulated" : "customer" }, "Evidence recorded"); t.value = ""; }}><input name="evi" aria-label="New evidence" className={field} placeholder="What the customer saw or said" /><Btn type="submit" small>Add</Btn></form>
            <p className="mt-1.5 text-[12px] text-muted">Runs from the <Link href="/lab" className="text-go underline decoration-go/30 underline-offset-2">proof-of-value lab</Link> can be attached here. They are filed as simulated and never change a criterion.</p>
          </Sec>
        </div>

        <div className="min-w-0">
          <Sec n="05" title="Success criteria" aside={<span>Finding a problem does not pass a criterion. A person does.</span>}>
            {r.criteria.length === 0 && <Empty title="No criteria yet">An evaluation without criteria cannot be won or lost. Add the first below.</Empty>}
            {GROUPS.map(([g, label, who]) => { const list = r.criteria.filter((c) => c.group === g); if (!list.length) return null; return (
              <div key={g} className="mb-4"><p className="mb-1 flex items-baseline justify-between"><span className="font-display text-[13.5px] font-semibold">{label}</span><span className="text-[11.5px] text-muted">{who}</span></p>
                <ul className="divide-y divide-line rounded-[6px] border border-line bg-surface">{list.map((c) => (
                  <li key={c.id} className="grid gap-2 px-3 py-2.5 sm:grid-cols-[1fr_128px]">
                    <div className="min-w-0"><p className="text-[13.5px]">{c.text}</p><input aria-label={`Note: ${c.text}`} className="mt-1 w-full border-0 border-b border-dashed border-line bg-transparent px-0 py-0.5 text-[12.5px] text-muted placeholder:text-muted/60 focus:border-go" placeholder="Evidence or reason" defaultValue={c.note} onBlur={(e) => e.target.value !== c.note && sub("criteria", c.id, { note: e.target.value }, "Note saved")} /></div>
                    <select aria-label={`State: ${c.text}`} value={c.state} onChange={(e) => sub("criteria", c.id, { state: e.target.value }, `Marked ${e.target.value}`)} className={`${field} self-start font-medium ${STATE_CLS[c.state]}`}>{CRITERION_STATES.map((x) => <option key={x}>{x}</option>)}</select>
                  </li>))}</ul></div>); })}
            <form className="no-print flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (crit.text.trim().length < 8) return; void add("criteria", { id: uid("c"), group: crit.group, text: crit.text.trim(), state: "unverified", note: "" }, "Criterion added").then((ok) => ok && setCrit({ ...crit, text: "" })); }}>
              <select aria-label="Criterion group" className={`${field} !w-auto`} value={crit.group} onChange={(e) => setCrit({ ...crit, group: e.target.value as typeof crit.group })}><option value="technical">Technical</option><option value="security">Security</option><option value="business">Business</option></select>
              <input aria-label="New criterion" className={`${field} min-w-[180px] flex-1`} value={crit.text} onChange={(e) => setCrit({ ...crit, text: e.target.value })} placeholder="Something a named person can judge true or false" /><Btn type="submit" small disabled={crit.text.trim().length < 8}>Add criterion</Btn>
            </form>
          </Sec>
          <Sec n="06" id="report" title="Customer-ready report" aside={<><Pill>{s.verdict}</Pill><span className="no-print flex gap-1.5"><Copy text={report} /><Download text={report} name={`evaluation-${r.id}.md`} /></span></>}>
            <Doc text={report} />
          </Sec>
        </div>
      </div>
    </Page>
  );
}
