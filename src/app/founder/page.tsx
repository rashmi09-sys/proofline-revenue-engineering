"use client";
import Link from "next/link";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Btn, Note, Page, Pill, Sec, day, field, lab } from "@/components/ui";
import { adoptionFlags, experimentCall, measures, roomSummary } from "@/lib/rules";
import { PRICES } from "@/lib/sources";
import { uid } from "@/lib/reducer";
import type { Decision } from "@/lib/types";

const Col = ({ tag, tone, children }: { tag: string; tone: string; children: React.ReactNode }) => <div className="min-w-0"><p className={`mono mb-1.5 inline-block rounded-[3px] px-1.5 text-[10.5px] uppercase tracking-wide ${tone}`}>{tag}</p><div className="space-y-2 text-[13.5px]">{children}</div></div>;

export default function Founder() {
  const { ws, mutate, env, db } = useDb();
  const [d, setD] = useState({ title: "", recommendation: "", kind: "product" as Decision["kind"] });
  const [w, setW] = useState({ happened: "", learned: "", uncertain: "" });
  if (!ws || !db) return null;
  const m = measures(ws);
  const rooms = ws.rooms.map((r) => ({ r, s: roomSummary(r.criteria), name: ws.missions.find((x) => x.id === r.missionId)?.company ?? "" }));
  const needHelp = rooms.filter(({ r, s }) => s.blocked || s.failed || r.blockers.some((b) => !b.resolved) || !r.decisionOwner.trim());
  const open = ws.decisions.filter((x) => x.status === "open");
  const pendingApproval = ws.deals.filter((x) => x.approval === "requested");
  const concluded = ws.experiments.filter((e) => e.status === "concluded");
  const blockers = ws.clusters.filter((c) => c.impact.startsWith("blocks") && c.status !== "shipped" && c.status !== "declined");
  const flagged = ws.orgs.filter((o) => adoptionFlags(o).length);
  const won = ws.deals.filter((x) => x.stage === "won"), lost = ws.deals.filter((x) => x.stage === "lost");
  const untested = ws.missions.flatMap((x) => x.assumptions.filter((a) => a.status === "unvalidated")).length;
  const week = db.audit.filter((a) => a.env === env && Date.now() - new Date(a.at).getTime() < 7 * 86400000).length;
  const latest = ws.weekly[0];

  return (
    <Page kicker="Operate" title="Founder decision room" lede="The weekly operating review I would run with Mohsen. Thirty minutes. Facts first, then what we think they mean, then what I recommend, then the decisions only he can make. Decisions are recorded and their outcomes checked later.">
      <Sec n="01" title="This week" aside={<span>{week} recorded change{week === 1 ? "" : "s"} in the last 7 days · {env}</span>}>
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-4">
          <Col tag="Facts" tone="bg-accent text-white">
            <p>{ws.missions.length} mission{ws.missions.length === 1 ? "" : "s"}, {rooms.length} evaluation{rooms.length === 1 ? "" : "s"} open, {ws.deals.length} commercial case{ws.deals.length === 1 ? "" : "s"}.</p>
            <p>Registered {env === "live" && !ws.orgs.length ? "unavailable" : m.registrations}; evaluating {m.evaluating}; retained {env === "live" && !ws.orgs.length ? "unavailable" : m.retained}; paying {env === "live" && !ws.orgs.length ? "unavailable" : m.paying}. Reported separately.</p>
            <p>{won.length} won, {lost.length} lost. {won.length + lost.length === 0 ? "So there is no evidence yet on why customers buy or decline." : ""}</p>
            {latest && <p><span className="text-muted">Logged {day(latest.at)}:</span> {latest.happened}</p>}
          </Col>
          <Col tag="Hypotheses" tone="bg-risk-soft text-risk">
            <p>{untested} assumption{untested === 1 ? " is" : "s are"} untested across missions.</p>
            <p>{concluded.length === 0 ? "No experiment has concluded, so the segment ranking is still my reading of the documentation." : concluded.map((e) => `${e.title}: ${experimentCall(e).call.toLowerCase()}`).join(". ") + "."}</p>
            {latest && <p><span className="text-muted">Learned:</span> {latest.learned}</p>}
            {latest && <p><span className="text-muted">Uncertain:</span> {latest.uncertain}</p>}
          </Col>
          <Col tag="Recommendations" tone="bg-lime/50 text-ink">
            {needHelp.slice(0, 3).map(({ r, s, name }) => <p key={r.id}><Link className="text-go underline decoration-go/30 underline-offset-2" href={`/rooms/${r.id}`}>{name}</Link>: {s.blocked ? `${s.blocked} criterion blocked` : s.failed ? `${s.failed} criterion not met` : !r.decisionOwner.trim() ? "no decision owner named" : "setup blocker open"}. I need your help here.</p>)}
            {blockers.slice(0, 2).map((c) => <p key={c.id}>Engineering: <Link className="text-go underline decoration-go/30 underline-offset-2" href={`/loop?c=${c.id}`}>{c.title}</Link> ({c.impact}).</p>)}
            {flagged.length > 0 && <p>{flagged.length} organisation{flagged.length === 1 ? "" : "s"} flagged by an <Link className="text-go underline decoration-go/30 underline-offset-2" href="/adoption">adoption rule</Link>.</p>}
            <p>Time: most of mine on the first-ranked segment, a fixed slice on design-partner evaluations, none on segments marked hold.</p>
          </Col>
          <Col tag="Decisions needed" tone="bg-ink text-white">
            {open.length === 0 && pendingApproval.length === 0 && <p className="text-muted">Nothing waiting.</p>}
            {pendingApproval.map((x) => <p key={x.id}><Link className="text-go underline decoration-go/30 underline-offset-2" href={`/desk?d=${x.id}`}>{ws.missions.find((k) => k.id === x.missionId)?.company}</Link>: packaging request against {PRICES[x.plan].label}.</p>)}
            {open.map((x) => <p key={x.id}><a className="text-go underline decoration-go/30 underline-offset-2" href={`#${x.id}`}>{x.title}</a></p>)}
          </Col>
        </div>
      </Sec>

      <div className="grid gap-x-10 lg:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0">
          <Sec n="02" title="Decision register" aside={<span>{open.length} open · {ws.decisions.length - open.length} decided</span>}>
            <ul className="divide-y divide-line border-b border-line">{ws.decisions.map((x) => (
              <li key={x.id} id={x.id} className="scroll-mt-28 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-[15px]">{x.title}</h3><span className="flex gap-1"><Pill>{x.kind}</Pill><Pill tone={x.status === "approved" ? "go" : x.status === "rejected" ? "risk" : x.status === "open" ? "lime" : "plain"}>{x.status}</Pill></span></div>
                <p className="mt-1 text-[13px] text-muted">{x.context}</p>
                <p className="mt-1 text-[13.5px]"><span className="mono text-[10.5px] uppercase tracking-wide text-muted">I recommend</span> {x.recommendation}</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-[150px_1fr_150px]">
                  <div><label htmlFor={`dst-${x.id}`} className={lab}>Decision</label><select id={`dst-${x.id}`} className={field} value={x.status} onChange={(e) => void mutate({ type: "patch", collection: "decisions", id: x.id, patch: { status: e.target.value, decidedAt: e.target.value === "open" ? "" : new Date().toISOString().slice(0, 10) } }, "Decision recorded")}><option>open</option><option>approved</option><option>rejected</option><option>deferred</option></select></div>
                  <div><label htmlFor={`do-${x.id}`} className={lab}>Outcome, once known</label><input id={`do-${x.id}`} className={field} placeholder={x.status === "open" ? "Not decided" : "What actually happened"} defaultValue={x.outcome} onBlur={(e) => e.target.value !== x.outcome && void mutate({ type: "patch", collection: "decisions", id: x.id, patch: { outcome: e.target.value } }, "Outcome recorded")} /></div>
                  <div><label htmlFor={`dr-${x.id}`} className={lab}>Review on</label><input id={`dr-${x.id}`} type="date" className={field} value={x.reviewOn} onChange={(e) => void mutate({ type: "patch", collection: "decisions", id: x.id, patch: { reviewOn: e.target.value } }, "Review date set")} /></div>
                </div>
                {x.status !== "open" && !x.outcome.trim() && <p className="mt-1 text-[12px] text-risk">Decided {x.decidedAt}. No outcome recorded yet.</p>}
              </li>))}</ul>
          </Sec>
        </div>
        <div className="min-w-0">
          <Sec n="03" title="Bring a decision">
            <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (d.title.trim().length < 8 || d.recommendation.trim().length < 8) return; void mutate({ type: "add", collection: "decisions", item: { id: uid("d"), title: d.title.trim(), kind: d.kind, context: "", recommendation: d.recommendation.trim(), status: "open", decidedAt: "", outcome: "", reviewOn: "" } }, "Added to the register").then((ok) => ok && setD({ ...d, title: "", recommendation: "" })); }}>
              <div><label htmlFor="dt" className={lab}>The question</label><input id="dt" className={field} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></div>
              <div><label htmlFor="drc" className={lab}>What I recommend, and why</label><textarea id="drc" rows={2} className={field} value={d.recommendation} onChange={(e) => setD({ ...d, recommendation: e.target.value })} /></div>
              <div className="flex gap-2"><select aria-label="Kind of decision" className={`${field} !w-auto`} value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as Decision["kind"] })}>{["pricing", "packaging", "product", "focus", "process"].map((k) => <option key={k}>{k}</option>)}</select><Btn type="submit" kind="primary" disabled={d.title.trim().length < 8 || d.recommendation.trim().length < 8}>Add to register</Btn></div>
              <p className="text-[12px] text-muted">A question without a recommendation is not ready for the meeting.</p>
            </form>
          </Sec>
          <Sec n="04" title="Log this week">
            <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (!w.happened.trim()) return; void mutate({ type: "add", collection: "weekly", item: { id: uid("w"), at: new Date().toISOString(), ...w } }, "Week logged").then((ok) => ok && setW({ happened: "", learned: "", uncertain: "" })); }}>
              {([["happened", "What happened"], ["learned", "What we learned"], ["uncertain", "What remains uncertain"]] as const).map(([k, l]) => <div key={k}><label htmlFor={`w-${k}`} className={lab}>{l}</label><textarea id={`w-${k}`} rows={2} className={field} value={w[k]} onChange={(e) => setW({ ...w, [k]: e.target.value })} /></div>)}
              <Btn type="submit" disabled={!w.happened.trim()}>Log week</Btn>
            </form>
            {ws.weekly.length > 0 && <ol className="mt-3 space-y-2 border-l border-line pl-3 text-[13px]">{ws.weekly.map((x) => <li key={x.id}><span className="mono text-[11px] text-muted">{day(x.at)}</span> {x.happened}</li>)}</ol>}
          </Sec>
          {env === "live" && <Note>The four columns are computed from this workspace. With no conversations held, the facts column is short. That is the correct picture before day one.</Note>}
        </div>
      </div>
    </Page>
  );
}
