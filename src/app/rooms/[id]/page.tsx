"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Copy, Doc, Download, Empty, Pill, day, field, lab } from "@/components/ui";
import { Card, Drawer, Frame, Ring, Tip } from "@/components/kit";
import { CRITERION_STATES, PERSONAS, ROOM_STATUS, type CriterionState, type Room } from "@/lib/types";
import { readiness, roomSummary } from "@/lib/rules";
import { evaluationReport } from "@/lib/reports";
import { CASES } from "@/lib/clinic";
import { uid } from "@/lib/reducer";

const TILE: Record<CriterionState, string> = { unverified: "border-line bg-surface", passed: "border-go/50 bg-add/60", failed: "border-risk/50 bg-risk-soft/70", blocked: "border-risk/50 bg-risk-soft/40 hatch" };
const MARK: Record<CriterionState, string> = { unverified: "border border-muted/50", passed: "bg-go", failed: "bg-risk", blocked: "bg-risk ring-2 ring-risk/30" };
const SEGC: Record<CriterionState, string> = { passed: "bg-go", failed: "bg-risk", blocked: "hatch-risk bg-risk-soft", unverified: "bg-quiet" };
const GROUPS: [Room["criteria"][number]["group"], string, string][] = [["technical", "Technical", "Judged by the staff and platform engineers"], ["security", "Security", "Judged by whoever approves access"], ["business", "Business", "Judged by the decision owner"]];
const ALIGN = { supportive: "bg-go text-white", neutral: "bg-quiet text-ink", opposed: "bg-risk text-white", unknown: "border border-dashed border-muted/60 text-muted" } as const;
type D = "scope" | "blockers" | "objections" | "evidence" | "report" | "criterion" | null;

export default function RoomPage() {
  const { id } = useParams<{ id: string }>();
  const { ws, mutate, env } = useDb();
  const [crit, setCrit] = useState({ text: "", group: "technical" as Room["criteria"][number]["group"] });
  const [drawer, setDrawer] = useState<D>(null);
  const [critId, setCritId] = useState<string | null>(null);
  useEffect(() => { if (window.location.hash === "#report") setDrawer("report"); }, [id]);
  if (!ws) return null;
  const r = ws.rooms.find((x) => x.id === id);
  if (!r) return <Empty title="No such room in this environment">Switch environment in the sidebar, or go back to <Link className="text-go underline" href="/rooms">decision rooms</Link>.</Empty>;
  const m = ws.missions.find((x) => x.id === r.missionId);
  const deal = ws.deals.find((d) => d.missionId === r.missionId);
  const s = roomSummary(r.criteria), rd = readiness(r);
  const patch = (p: Record<string, unknown>, ok = "Saved") => void mutate({ type: "patch", collection: "rooms", id: r.id, patch: p }, ok);
  const sub = (list: string, itemId: string, p: Record<string, unknown>, ok?: string) => void mutate({ type: "sub.patch", collection: "rooms", id: r.id, list, itemId, patch: p }, ok);
  const add = (list: string, item: Record<string, unknown>, ok: string) => mutate({ type: "sub.add", collection: "rooms", id: r.id, list, item }, ok);
  const report = m ? evaluationReport(r, m) : "";
  const text = (key: keyof Room, label: string, rows = 2, ph = "") => (<div><label htmlFor={`r-${key}`} className={lab}>{label}</label><textarea id={`r-${key}`} rows={rows} className={field} placeholder={ph} defaultValue={r[key] as string} onBlur={(e) => e.target.value !== r[key] && patch({ [key]: e.target.value })} /></div>);
  const openB = r.blockers.filter((b) => !b.resolved).length, openO = r.objections.filter((o) => !o.answer.trim()).length;
  const sel = r.criteria.find((c) => c.id === critId);
  const chips: [D, string, number, boolean][] = [["scope", "Scope", [r.problem, r.decisionOwner, r.path, r.timeline].filter((x) => x.trim()).length, !r.decisionOwner.trim()], ["blockers", "Setup blockers", openB, openB > 0], ["objections", "Objections", openO, openO > 0], ["evidence", "Evidence", r.evidence.length, false]];

  return (
    <Frame stage={`Decision room · ${r.repo || "no repository"}`} title={m?.company ?? "Evaluation"} purpose={r.status === "draft" ? "Draft prepared from public evidence. Nothing here is agreed with the customer, and it does not count as an evaluation." : r.status === "active" ? "An evaluation in progress, with criteria the customer agreed." : "Decided."}
      action={<><select aria-label="Room status" className={`${field} !w-auto`} value={r.status} onChange={(e) => patch({ status: e.target.value }, `Room marked ${e.target.value}`)}>{ROOM_STATUS.map((x) => <option key={x}>{x}</option>)}</select>
        {r.status === "draft" ? <Tip text="Only once the customer has agreed the criteria. An active room counts as an evaluation." side="bottom"><Btn kind="primary" onClick={() => patch({ status: "active" }, "Evaluation started")}>Start evaluation</Btn></Tip> : <Btn kind="primary" onClick={() => setDrawer("report")}>Customer-ready report</Btn>}</>}>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card title="Buying readiness" action={<Pill tone={s.failed || s.blocked ? "risk" : s.verdict === "Criteria met" ? "go" : "plain"}>{s.verdict}</Pill>}>
          <div className="flex items-center gap-4"><Ring value={rd.score} size={92} label="Buying readiness" tone={rd.capped ? "risk" : r.status === "draft" ? "muted" : "go"} />
            <ul className="min-w-0 flex-1 space-y-2">{rd.parts.map((p) => <li key={p.label}><Tip text={p.detail}><span tabIndex={0} className="block w-full"><span className="flex justify-between gap-2 text-[11.5px] text-muted"><span className="truncate">{p.label}</span></span><span className="mt-0.5 block h-1.5 w-[150px] max-w-full rounded-full bg-quiet"><span className="block h-1.5 rounded-full bg-go" style={{ width: `${p.value * 100}%` }} /></span></span></Tip></li>)}</ul></div>
          <p className="mt-3 text-[11.5px] text-muted">Four visible parts, 25 points each. A count, not a forecast.</p>
        </Card>
        <div className="min-w-0 space-y-4">
          <Card title="Evaluation progress" action={<span className="mono">{s.passed} passed · {s.failed} not met · {s.blocked} blocked · {s.unverified} unverified</span>}>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">{r.criteria.length === 0 ? <i className="flex-1 bg-quiet" /> : r.criteria.map((c) => <i key={c.id} title={c.text} className={`flex-1 ${SEGC[c.state]}`} />)}</div>
            <div className="mt-4 flex flex-wrap gap-2">{chips.map(([k, label, n, warn]) => <button key={k} onClick={() => setDrawer(k)} className={`flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[13px] hover:border-ink/60 ${warn ? "border-risk/40 bg-risk-soft/50" : "border-line bg-page"}`}>{label}<span className={`num rounded-full px-1.5 text-[11px] ${warn ? "bg-risk text-white" : "bg-quiet"}`}>{n}</span></button>)}</div>
          </Card>
          <Card title="Stakeholder alignment" action={deal ? <Link href={`/desk?d=${deal.id}`} className="underline underline-offset-2">set on the commercial desk</Link> : <span>no business case yet</span>}>
            <div className="grid grid-cols-5 gap-2">{PERSONAS.map((p) => { const a = deal?.alignment[p] ?? "unknown"; const who = m?.stakeholders.find((x) => x.persona === p)?.name; return (
              <Tip key={p} text={`${p}: ${a}${who ? ` · ${who}` : " · not identified"}`}><div tabIndex={0} className="text-center"><span className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-[12px] font-semibold ${ALIGN[a]}`}>{a === "unknown" ? "?" : a === "supportive" ? "✓" : a === "opposed" ? "✕" : "–"}</span><span className="mt-1 block truncate text-[11px] text-muted">{p.replace(" engineer", "").replace("Engineering", "Eng")}</span></div></Tip>); })}</div>
          </Card>
        </div>
      </div>

      <Card className="mt-4" title="Success criteria" action={<span>a person passes a criterion; a finding does not</span>}>
        {r.criteria.length === 0 && <Empty title="No criteria yet">An evaluation without criteria cannot be won or lost.</Empty>}
        <div className="grid gap-4 lg:grid-cols-3">{GROUPS.map(([g, label, who]) => { const list = r.criteria.filter((c) => c.group === g); return (
          <div key={g} className="min-w-0"><Tip text={who}><p tabIndex={0} className="mb-2 flex items-baseline gap-2 text-[13px] font-medium">{label}<span className="num text-[11px] font-normal text-muted">{list.filter((c) => c.state === "passed").length}/{list.length}</span></p></Tip>
            <ul className="space-y-2">{list.map((c) => (
              <li key={c.id} className={`rounded-[8px] border p-2.5 ${TILE[c.state]}`}>
                <button className="flex w-full items-start gap-2 text-left" onClick={() => { setCritId(c.id); setDrawer("criterion"); }}><i className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${MARK[c.state]}`} /><span className="line-clamp-2 text-[12.5px] leading-snug">{c.text}</span></button>
                <select aria-label={`State: ${c.text}`} value={c.state} onChange={(e) => sub("criteria", c.id, { state: e.target.value }, `Marked ${e.target.value}`)} className={`mono mt-1.5 ml-[18px] rounded-[4px] border border-line bg-surface px-1 py-0.5 text-[10.5px] uppercase ${c.state === "passed" ? "text-go" : c.state === "unverified" ? "text-muted" : "text-risk"}`}>{CRITERION_STATES.map((x) => <option key={x}>{x}</option>)}</select>
              </li>))}{list.length === 0 && <li className="rounded-[8px] border border-dashed border-line p-2.5 text-[12px] text-muted">None</li>}</ul></div>); })}</div>
        <form className="no-print mt-4 flex flex-wrap gap-2 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); if (crit.text.trim().length < 8) return; void add("criteria", { id: uid("c"), group: crit.group, text: crit.text.trim(), state: "unverified", note: "" }, "Criterion added").then((ok) => ok && setCrit({ ...crit, text: "" })); }}>
          <select aria-label="Criterion group" className={`${field} !w-auto`} value={crit.group} onChange={(e) => setCrit({ ...crit, group: e.target.value as typeof crit.group })}><option value="technical">Technical</option><option value="security">Security</option><option value="business">Business</option></select>
          <input aria-label="New criterion" className={`${field} min-w-[180px] flex-1`} value={crit.text} onChange={(e) => setCrit({ ...crit, text: e.target.value })} placeholder="Something a named person can judge true or false" /><Btn type="submit" disabled={crit.text.trim().length < 8}>Add criterion</Btn>
        </form>
      </Card>

      <Drawer open={drawer === "criterion" && Boolean(sel)} onClose={() => setDrawer(null)} title="Criterion" kicker={sel?.group}>
        {sel && (<><p className="text-[14px]">{sel.text}</p>
          <div><label htmlFor="cs" className={lab}>State</label><select id="cs" value={sel.state} onChange={(e) => sub("criteria", sel.id, { state: e.target.value }, `Marked ${e.target.value}`)} className={field}>{CRITERION_STATES.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div><label htmlFor="cn" className={lab}>Evidence or reason</label><textarea id="cn" key={sel.id} rows={3} aria-label={`Note: ${sel.text}`} className={field} defaultValue={sel.note} onBlur={(e) => e.target.value !== sel.note && sub("criteria", sel.id, { note: e.target.value }, "Note saved")} /></div></>)}
      </Drawer>
      <Drawer open={drawer === "scope"} onClose={() => setDrawer(null)} title="Scope" kicker={m?.company} wide>
        {text("problem", "Customer problem, in their words", 3, "Not stated yet")}
        <div className="grid gap-3 sm:grid-cols-2"><div><label className={lab}>Representative repository</label><p className="mono rounded-[5px] border border-line bg-quiet/50 px-2.5 py-1.5 text-[12.5px]">{r.repo || "not chosen"}</p></div>{text("decisionOwner", "Decision owner", 1, "A named person")}</div>
        {text("path", "Target deployment path")}{text("scope", "Evaluation scope")}{text("participants", "Participants")}
        <div className="grid gap-3 sm:grid-cols-2">{text("timeline", "Timeline", 1)}{text("nextSteps", "Commercial next steps", 1)}</div>
        {m && <Link href={`/missions/${m.id}`} className="text-go underline underline-offset-2">Open the mission</Link>}
      </Drawer>
      <Drawer open={drawer === "blockers"} onClose={() => setDrawer(null)} title="Setup blockers" kicker={`${openB} open`}>
        {r.blockers.length === 0 && <p className="text-muted">None recorded.</p>}
        <ul className="space-y-2">{r.blockers.map((b) => <li key={b.id} className="flex items-start gap-2"><input aria-label={`Resolved: ${b.text}`} type="checkbox" className="mt-1 accent-[#5e6ad2]" checked={b.resolved} onChange={(e) => sub("blockers", b.id, { resolved: e.target.checked }, e.target.checked ? "Blocker resolved" : "Blocker reopened")} /><span className={b.resolved ? "text-muted line-through" : ""}>{b.text}{b.caseId && <> · <Link href={`/clinic?c=${b.caseId}`} className="text-go underline decoration-go/30 underline-offset-2">clinic case</Link></>}</span></li>)}</ul>
        <form className="no-print space-y-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const t = (f.elements.namedItem("bt") as HTMLInputElement), c = (f.elements.namedItem("bc") as HTMLSelectElement); if (!t.value.trim()) return; void add("blockers", { id: uid("b"), text: t.value.trim(), caseId: c.value, resolved: false }, "Blocker recorded"); t.value = ""; }}>
          <input name="bt" aria-label="New blocker" className={field} placeholder="What is stopping the evaluation" /><select name="bc" aria-label="Related clinic case" className={field}><option value="">No clinic case</option>{CASES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><Btn type="submit">Add blocker</Btn>
        </form>
      </Drawer>
      <Drawer open={drawer === "objections"} onClose={() => setDrawer(null)} title="Objections" kicker={`${openO} unanswered`}>
        <ul className="space-y-3">{r.objections.map((o) => <li key={o.id}><p className="font-medium">&ldquo;{o.text}&rdquo;</p><textarea aria-label={`Answer to: ${o.text}`} rows={2} className={`${field} mt-1`} placeholder="Unanswered" defaultValue={o.answer} onBlur={(e) => e.target.value !== o.answer && sub("objections", o.id, { answer: e.target.value }, "Answer saved")} /></li>)}</ul>
        <form className="no-print flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("ob") as HTMLInputElement; if (!t.value.trim()) return; void add("objections", { id: uid("o"), text: t.value.trim(), answer: "" }, "Objection recorded"); t.value = ""; }}><input name="ob" aria-label="New objection" className={field} placeholder="An objection, as they said it" /><Btn type="submit">Add</Btn></form>
      </Drawer>
      <Drawer open={drawer === "evidence"} onClose={() => setDrawer(null)} title="Evidence collected" kicker={`${r.evidence.length} entries`} wide>
        <ol className="space-y-2.5 border-l border-line pl-3">{r.evidence.map((e) => <li key={e.id}><span className="mono text-[11px] text-muted">{day(e.at)}</span> <BasisTag basis={e.basis} /> {e.text}</li>)}</ol>
        <form className="no-print flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("evi") as HTMLInputElement; if (!t.value.trim()) return; void add("evidence", { id: uid("e"), at: new Date().toISOString(), text: t.value.trim(), basis: env === "demo" ? "simulated" : "customer" }, "Evidence recorded"); t.value = ""; }}><input name="evi" aria-label="New evidence" className={field} placeholder="What the customer saw or said" /><Btn type="submit">Add</Btn></form>
        <p className="text-[12px] text-muted">Runs from the <Link href="/lab" className="text-go underline decoration-go/30 underline-offset-2">proof-of-value lab</Link> can be attached here. They are filed as simulated and never change a criterion.</p>
      </Drawer>
      <Drawer open={drawer === "report"} onClose={() => setDrawer(null)} title="Customer-ready report" kicker={s.verdict} wide>
        <div className="no-print flex gap-1.5"><Copy text={report} /><Download text={report} name={`evaluation-${r.id}.md`} /></div>
        <div id="report"><Doc text={report} /></div>
      </Drawer>
    </Frame>
  );
}
