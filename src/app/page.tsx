"use client";
import Link from "next/link";
import { useDb } from "@/components/db";
import { Page, Pill, Sec } from "@/components/ui";
import { adoptionFlags, experimentCall, measures, roomSummary } from "@/lib/rules";
import { CASES } from "@/lib/clinic";

const A = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="text-go underline decoration-go/30 underline-offset-2 hover:decoration-go">{children}</Link>;
const None = ({ children }: { children: React.ReactNode }) => <p className="text-[13.5px] text-muted">{children}</p>;

export default function MissionControl() {
  const { ws, env } = useDb();
  if (!ws) return null;
  const m = measures(ws);
  const noTelemetry = env === "live" && ws.orgs.length === 0;
  const name = (id: string) => ws.missions.find((x) => x.id === id)?.company ?? id;
  const rooms = ws.rooms.map((r) => ({ r, s: roomSummary(r.criteria) }));
  const today = new Date().toISOString().slice(0, 10);
  const attention: { text: React.ReactNode; why: string }[] = [];
  for (const x of ws.missions) if (x.status !== "parked" && x.nextAction) attention.push({ text: <><A href={`/missions/${x.id}`}>{x.company}</A>: {x.nextAction}</>, why: x.nextDue ? (x.nextDue < today ? `Overdue since ${x.nextDue}` : `Due ${x.nextDue}`) : `No date set. Evidence: ${x.nextEvidence || "none recorded"}` });
  for (const d of ws.deals) if (d.approval === "requested") attention.unshift({ text: <><A href={`/desk?d=${d.id}`}>{name(d.missionId)}</A>: packaging request waiting for the founder</>, why: d.stallReason || "Proposal cannot go out until it is decided" });
  const blocked = rooms.filter(({ r, s }) => s.blocked > 0 || r.blockers.some((b) => !b.resolved));
  const openCases = ws.cases.filter((c) => c.status !== "resolved");
  const tech = ws.clusters.filter((c) => c.impact === "blocks evaluation" || c.impact === "slows adoption");
  const unlock = ws.clusters.filter((c) => c.impact.startsWith("blocks") && c.status !== "shipped" && c.status !== "declined").map((c) => ({ c, n: ws.feedback.filter((f) => f.cluster === c.id).length })).sort((a, b) => b.n - a.n);
  const openDecisions = ws.decisions.filter((d) => d.status === "open");
  const learned = ws.missions.flatMap((x) => x.assumptions.filter((a) => a.status !== "unvalidated").map((a) => ({ ...a, company: x.company, id: x.id })));
  const concluded = ws.experiments.filter((e) => e.status === "concluded");
  const flagged = ws.orgs.map((o) => ({ o, f: adoptionFlags(o) })).filter((x) => x.f.length);
  const four: [string, number, string, string, boolean][] = [["Registrations", m.registrations, "GitHub App installed", "/adoption", noTelemetry], ["Active evaluations", m.evaluating, "A decision room is open", "/rooms", false], ["Retained organisations", m.retained, "Reviewing after a first useful review", "/adoption", noTelemetry], ["Paying customers", m.paying, "Has paid", "/desk", noTelemetry]];

  return (
    <Page kicker="Operate" title="Mission control" lede="Seven questions I should be able to answer every morning, answered from the records in this workspace. Where there is nothing to report, it says so.">
      <div className="mb-2 grid gap-px overflow-hidden rounded-[6px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {four.map(([k, v, d, href, na]) => (
          <Link key={k} href={href} className="bg-surface px-4 py-3 transition-colors duration-150 hover:bg-page">
            <p className="mono text-[10.5px] uppercase tracking-wide text-muted">{k}</p>
            <p className="font-display text-[26px] font-semibold leading-tight">{na ? <span className="text-[15px] font-normal text-muted">unavailable</span> : v}</p>
            <p className="text-[11.5px] text-muted">{na ? "Needs Proofline console analytics" : d}</p>
          </Link>))}
      </div>
      <p className="mb-8 text-[12px] text-muted">Four separate measures, as the job description asks. They overlap and are never summed into a funnel total. {env === "demo" ? "All simulated." : "Paying customers also depends on a definition: the pricing page says subscriptions are not active yet."}</p>

      <div className="grid gap-x-10 lg:grid-cols-2">
        <div className="min-w-0">
          <Sec n="Q1" title="What commercial outcome needs attention today?" aside={<span>{attention.length}</span>}>
            {attention.length === 0 ? <None>Nothing has a next action.</None> : <ol className="divide-y divide-line">{attention.slice(0, 6).map((a, i) => <li key={i} className="py-2 text-[13.5px]"><p>{a.text}</p><p className="text-[12px] text-muted">{a.why}</p></li>)}</ol>}
          </Sec>
          <Sec n="Q2" title="Which customers are blocked?" aside={<span>{blocked.length}</span>}>
            {blocked.length === 0 ? <None>No evaluation has an open blocker{ws.rooms.length === 0 ? ", because no evaluation is open" : ""}.</None> : <ul className="divide-y divide-line">{blocked.map(({ r, s }) => <li key={r.id} className="py-2 text-[13.5px]"><A href={`/rooms/${r.id}`}>{name(r.missionId)}</A>: {[s.blocked ? `${s.blocked} criterion blocked` : "", ...r.blockers.filter((b) => !b.resolved).map((b) => b.text.toLowerCase())].filter(Boolean).join("; ")}</li>)}</ul>}
          </Sec>
          <Sec n="Q3" title="Why are evaluations progressing or stalling?">
            {rooms.length === 0 ? <None>No evaluations are open.</None> : <ul className="divide-y divide-line">{rooms.map(({ r, s }) => { const deal = ws.deals.find((d) => d.missionId === r.missionId); return (
              <li key={r.id} className="py-2 text-[13.5px]"><div className="flex flex-wrap items-center gap-2"><A href={`/rooms/${r.id}`}>{name(r.missionId)}</A><Pill tone={s.verdict === "Criteria met" ? "go" : s.failed || s.blocked ? "risk" : "plain"}>{s.verdict}</Pill><span className="mono text-[11px] text-muted">{s.passed} passed · {s.failed} not met · {s.blocked} blocked · {s.unverified} unverified</span></div>
                <p className="text-[12.5px] text-muted">{deal?.stallReason || (r.decisionOwner ? r.nextSteps : "No decision owner named, so it cannot end in a decision.")}</p></li>); })}</ul>}
          </Sec>
          <Sec n="Q4" title="Which technical problems prevent adoption?">
            <ul className="divide-y divide-line">
              {openCases.map((c) => <li key={c.id} className="py-2 text-[13.5px]"><A href={`/clinic?c=${c.id}`}>{CASES.find((x) => x.id === c.id)?.title ?? c.id}</A> <Pill tone={c.status === "escalated" ? "risk" : "plain"}>{c.status}</Pill></li>)}
              {flagged.map(({ o, f }) => <li key={o.id} className="py-2 text-[13.5px]"><A href="/adoption">{o.name}</A>: {f[0].text.toLowerCase()}</li>)}
              {tech.slice(0, 4).map((c) => <li key={c.id} className="py-2 text-[13.5px]"><A href={`/loop?c=${c.id}`}>{c.title}</A> <Pill tone={c.impact.startsWith("blocks") ? "risk" : "plain"}>{c.impact}</Pill></li>)}
            </ul>
          </Sec>
        </div>
        <div className="min-w-0">
          <Sec n="Q5" title="Which decisions need the founder?" aside={<span>{openDecisions.length} open</span>}>
            {openDecisions.length === 0 ? <None>None open.</None> : <ul className="divide-y divide-line">{openDecisions.map((d) => <li key={d.id} className="py-2 text-[13.5px]"><A href={`/founder#${d.id}`}>{d.title}</A><p className="text-[12.5px] text-muted">{d.recommendation}</p></li>)}</ul>}
          </Sec>
          <Sec n="Q6" title="Which product changes could unlock revenue?">
            {unlock.length === 0 ? <None>Nothing is recorded as blocking.</None> : <ul className="divide-y divide-line">{unlock.map(({ c, n }) => <li key={c.id} className="flex items-start justify-between gap-3 py-2 text-[13.5px]"><span><A href={`/loop?c=${c.id}`}>{c.title}</A><span className="block text-[12.5px] text-muted">{c.nextStep}</span></span><span className="num shrink-0 text-right"><span className="font-display text-[16px] font-semibold">{n}</span><span className="block text-[10.5px] text-muted">evidence</span></span></li>)}</ul>}
          </Sec>
          <Sec n="Q7" title="What did we learn this week?">
            {ws.weekly[0] ? <p className="text-[13.5px]">{ws.weekly[0].learned}</p> : null}
            {learned.map((a) => <p key={a.company + a.id + a.text} className="mt-1.5 text-[13.5px]"><A href={`/missions/${a.id}`}>{a.company}</A>: &ldquo;{a.text}&rdquo; <Pill tone={a.status === "confirmed" ? "go" : "risk"}>{a.status}</Pill> {a.note}</p>)}
            {concluded.map((e) => <p key={e.id} className="mt-1.5 text-[13.5px]"><A href="/experiments">{e.title}</A>: {experimentCall(e).call.toLowerCase()}.</p>)}
            {!ws.weekly[0] && learned.length === 0 && concluded.length === 0 && <None>Nothing from customers yet: no conversation has been held and no experiment has concluded. What has been learned so far comes from reading. The largest of those findings is in the <A href="/thesis">market thesis</A>.</None>}
          </Sec>
          <Sec title="Where to go">
            <ul className="grid gap-x-6 gap-y-1 text-[13.5px] sm:grid-cols-2">
              <li><A href="/lab">Proof-of-value lab</A>: five failures, runnable</li><li><A href="/missions">Customer missions</A>: three real accounts</li>
              <li><A href="/clinic">Integration clinic</A>: eleven setup cases</li><li><A href="/trust">Trust center</A>: for a security reviewer</li>
              <li><A href="/playbook">Playbook</A>: days 1 to 90</li><li><A href="/sources">Sources and coverage</A>: what is real</li>
            </ul>
          </Sec>
        </div>
      </div>
    </Page>
  );
}
