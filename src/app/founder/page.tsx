"use client";
import Link from "next/link";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Btn, Pill, day, field, lab } from "@/components/ui";
import { Card, Drawer, Frame, Stat, Tip } from "@/components/kit";
import { adoptionFlags, experimentCall, measures, roomSummary } from "@/lib/rules";
import { PRICES } from "@/lib/sources";
import { uid } from "@/lib/reducer";
import type { Decision } from "@/lib/types";

const COLS: [Decision["status"], string, string][] = [["open", "Waiting for a decision", "border-t-lime"], ["approved", "Approved", "border-t-go"], ["deferred", "Deferred", "border-t-muted"], ["rejected", "Rejected", "border-t-risk"]];
export default function Founder() {
  const { ws, mutate, env, db } = useDb();
  const [d, setD] = useState({ title: "", recommendation: "", kind: "product" as Decision["kind"] });
  const [w, setW] = useState({ happened: "", learned: "", uncertain: "" });
  const [drawer, setDrawer] = useState<"bring" | "week" | "decision" | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  if (!ws || !db) return null;
  const m = measures(ws);
  const rooms = ws.rooms.map((r) => ({ r, s: roomSummary(r.criteria), name: ws.missions.find((x) => x.id === r.missionId)?.company ?? "" }));
  const needHelp = rooms.filter(({ r, s }) => s.blocked || s.failed || r.blockers.some((b) => !b.resolved) || !r.decisionOwner.trim());
  const pendingApproval = ws.deals.filter((x) => x.approval === "requested");
  const concluded = ws.experiments.filter((e) => e.status === "concluded");
  const blockers = ws.clusters.filter((c) => c.impact.startsWith("blocks") && c.status !== "shipped" && c.status !== "declined");
  const flagged = ws.orgs.filter((o) => adoptionFlags(o).length);
  const won = ws.deals.filter((x) => x.stage === "won"), lost = ws.deals.filter((x) => x.stage === "lost");
  const untested = ws.missions.flatMap((x) => x.assumptions.filter((a) => a.status === "unvalidated")).length;
  const week = db.audit.filter((a) => a.env === env && Date.now() - new Date(a.at).getTime() < 7 * 86400000).length;
  const latest = ws.weekly[0];
  const x = ws.decisions.find((k) => k.id === sel);
  const decide = (id: string, status: Decision["status"]) => void mutate({ type: "patch", collection: "decisions", id, patch: { status, decidedAt: status === "open" ? "" : new Date().toISOString().slice(0, 10) } }, "Decision recorded");
  const na = env === "live" && !ws.orgs.length;

  return (
    <Frame stage="Operate" title="Founder room" purpose="Thirty minutes a week: facts, what they mean, and what only the founder can decide." action={<><Btn onClick={() => setDrawer("week")}>Log this week</Btn><Btn kind="primary" onClick={() => setDrawer("bring")}>Bring a decision</Btn></>}>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Facts" action={<span className="num">{week} changes · 7 days</span>}>
          <div className="grid grid-cols-4 gap-2"><Stat label="Evaluating" value={m.evaluating} hint="Active decision rooms. Drafts do not count" /><Stat label="Paying" value={na ? "—" : m.paying} hint={na ? "Unavailable: needs Proofline console analytics" : "Has paid"} /><Stat label="Won" value={won.length} /><Stat label="Lost" value={lost.length} /></div>
          {won.length + lost.length === 0 && <p className="mt-3 text-[12px] text-muted">No evidence yet on why customers buy or decline.</p>}
        </Card>
        <Card title="Hypotheses" action={<Link href="/experiments" className="underline underline-offset-2">experiments</Link>}>
          <div className="grid grid-cols-2 gap-2"><Stat label="Untested assumptions" value={untested} tone={untested ? "risk" : undefined} /><Stat label="Experiments concluded" value={concluded.length} hint={concluded.map((e) => `${e.title}: ${experimentCall(e).call}`).join(" · ") || "None concluded: the segment ranking is still my reading of the documentation"} /></div>
          {latest && <Tip text={latest.uncertain || "Nothing logged as uncertain"}><p tabIndex={0} className="mt-3 line-clamp-2 text-[12px] text-muted">Learned: {latest.learned}</p></Tip>}
        </Card>
        <Card title="Where I need help" action={<span className="num">{needHelp.length + blockers.length + flagged.length}</span>}>
          <ul className="space-y-1.5 text-[13px]">
            {needHelp.slice(0, 2).map(({ r, s, name }) => <li key={r.id} className="flex items-center justify-between gap-2"><Link className="truncate text-go underline decoration-go/30 underline-offset-2" href={`/rooms/${r.id}`}>{name}</Link><Pill tone="risk">{s.blocked ? "criterion blocked" : s.failed ? "criterion not met" : !r.decisionOwner.trim() ? "no decision owner" : "setup blocker"}</Pill></li>)}
            {blockers.slice(0, 2).map((c) => <li key={c.id} className="flex items-center justify-between gap-2"><Link className="truncate text-go underline decoration-go/30 underline-offset-2" href={`/loop?c=${c.id}`}>{c.title}</Link><Pill tone="risk">{c.impact}</Pill></li>)}
            {flagged.length > 0 && <li className="flex items-center justify-between gap-2"><Link className="text-go underline decoration-go/30 underline-offset-2" href="/adoption">Adoption</Link><Pill tone="risk">{flagged.length} flagged</Pill></li>}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {COLS.map(([status, label, top]) => { const list = ws.decisions.filter((k) => k.status === status); return (
          <section key={status} className={`min-h-[160px] rounded-[10px] border border-t-[3px] border-line bg-quiet/40 p-2.5 ${top}`}>
            <h2 className="mono mb-2 flex justify-between px-1 text-[10.5px] font-normal uppercase tracking-[0.08em] text-muted"><span>{label}</span><span className="num">{list.length + (status === "open" ? pendingApproval.length : 0)}</span></h2>
            <ul className="space-y-2">
              {status === "open" && pendingApproval.map((p) => <li key={p.id} className="rounded-[8px] border border-risk/40 bg-surface p-2.5"><span className="mono text-[10px] uppercase tracking-wide text-risk">packaging · {PRICES[p.plan].label}</span><Link href={`/desk?d=${p.id}`} className="mt-0.5 block text-[13px] font-medium leading-snug hover:underline">{ws.missions.find((k) => k.id === p.missionId)?.company}: request outside the published plans</Link></li>)}
              {list.map((k) => (
                <li key={k.id} id={k.id} className="scroll-mt-24 rounded-[8px] border border-line bg-surface p-2.5">
                  <span className="mono text-[10px] uppercase tracking-wide text-muted">{k.kind}{k.decidedAt ? ` · ${k.decidedAt}` : ""}</span>
                  <button onClick={() => { setSel(k.id); setDrawer("decision"); }} title={k.recommendation} className="mt-0.5 block text-left text-[13px] font-medium leading-snug hover:underline">{k.title}</button>
                  {status === "open" ? <div className="no-print mt-2 flex gap-1"><Btn small onClick={() => decide(k.id, "approved")}>Approve</Btn><Btn small onClick={() => decide(k.id, "deferred")}>Defer</Btn><Btn small kind="danger" onClick={() => decide(k.id, "rejected")}>Reject</Btn></div>
                    : !k.outcome.trim() && <p className="mt-1 text-[11.5px] text-risk">No outcome recorded yet</p>}
                </li>))}
              {list.length === 0 && !(status === "open" && pendingApproval.length) && <li className="px-1 text-[12px] text-muted">None</li>}
            </ul>
          </section>); })}
      </div>

      <Drawer open={drawer === "decision" && Boolean(x)} onClose={() => setDrawer(null)} title={x?.title ?? ""} kicker={x?.kind} wide>
        {x && (<div className="space-y-4" key={x.id}>
          {x.context && <p className="text-muted">{x.context}</p>}
          <p><span className="mono mr-2 text-[10.5px] uppercase tracking-wide text-go">I recommend</span>{x.recommendation}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><label htmlFor={`dst-${x.id}`} className={lab}>Decision</label><select id={`dst-${x.id}`} className={field} value={x.status} onChange={(e) => decide(x.id, e.target.value as Decision["status"])}><option>open</option><option>approved</option><option>rejected</option><option>deferred</option></select></div>
            <div><label htmlFor={`dr-${x.id}`} className={lab}>Review on</label><input id={`dr-${x.id}`} type="date" className={field} value={x.reviewOn} onChange={(e) => void mutate({ type: "patch", collection: "decisions", id: x.id, patch: { reviewOn: e.target.value } }, "Review date set")} /></div>
            <div className="sm:col-span-2"><label htmlFor={`do-${x.id}`} className={lab}>Outcome, once known</label><input id={`do-${x.id}`} className={field} placeholder={x.status === "open" ? "Not decided" : "What actually happened"} defaultValue={x.outcome} onBlur={(e) => e.target.value !== x.outcome && void mutate({ type: "patch", collection: "decisions", id: x.id, patch: { outcome: e.target.value } }, "Outcome recorded")} /></div>
          </div>
        </div>)}
      </Drawer>
      <Drawer open={drawer === "bring"} onClose={() => setDrawer(null)} title="Bring a decision">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (d.title.trim().length < 8 || d.recommendation.trim().length < 8) return; void mutate({ type: "add", collection: "decisions", item: { id: uid("d"), title: d.title.trim(), kind: d.kind, context: "", recommendation: d.recommendation.trim(), status: "open", decidedAt: "", outcome: "", reviewOn: "" } }, "Added to the register").then((ok) => { if (ok) { setD({ ...d, title: "", recommendation: "" }); setDrawer(null); } }); }}>
          <div><label htmlFor="dt" className={lab}>The question</label><input id="dt" className={field} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></div>
          <div><label htmlFor="drc" className={lab}>What I recommend, and why</label><textarea id="drc" rows={3} className={field} value={d.recommendation} onChange={(e) => setD({ ...d, recommendation: e.target.value })} /></div>
          <div className="flex gap-2"><select aria-label="Kind of decision" className={`${field} !w-auto`} value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as Decision["kind"] })}>{["pricing", "packaging", "product", "focus", "process"].map((k) => <option key={k}>{k}</option>)}</select><Btn type="submit" kind="primary" disabled={d.title.trim().length < 8 || d.recommendation.trim().length < 8}>Add to register</Btn></div>
          <p className="text-[12px] text-muted">A question without a recommendation is not ready for the meeting.</p>
        </form>
      </Drawer>
      <Drawer open={drawer === "week"} onClose={() => setDrawer(null)} title="Weekly log">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!w.happened.trim()) return; void mutate({ type: "add", collection: "weekly", item: { id: uid("w"), at: new Date().toISOString(), ...w } }, "Week logged").then((ok) => ok && setW({ happened: "", learned: "", uncertain: "" })); }}>
          {([["happened", "What happened"], ["learned", "What we learned"], ["uncertain", "What remains uncertain"]] as const).map(([k, l]) => <div key={k}><label htmlFor={`w-${k}`} className={lab}>{l}</label><textarea id={`w-${k}`} rows={2} className={field} value={w[k]} onChange={(e) => setW({ ...w, [k]: e.target.value })} /></div>)}
          <Btn type="submit" kind="primary" disabled={!w.happened.trim()}>Log week</Btn>
        </form>
        {ws.weekly.length > 0 && <ol className="space-y-2 border-l border-line pl-3">{ws.weekly.map((k) => <li key={k.id}><span className="mono text-[11px] text-muted">{day(k.at)}</span> {k.happened}</li>)}</ol>}
      </Drawer>
    </Frame>
  );
}
