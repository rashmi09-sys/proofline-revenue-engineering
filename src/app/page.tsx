"use client";
import Link from "next/link";
import { useDb } from "@/components/db";
import { Pill } from "@/components/ui";
import { Card, Frame, Ring, Stat, Tip } from "@/components/kit";
import { adoptionFlags, measures, readiness, roomSummary } from "@/lib/rules";
import { CASES } from "@/lib/clinic";
import { MISSION_STATUS } from "@/lib/types";

const cta = "inline-flex items-center gap-1.5 rounded-[6px] border border-ink bg-ink px-3 py-1.5 text-[13.5px] font-medium text-white transition-colors duration-150 hover:border-accent hover:bg-accent";
export default function MissionControl() {
  const { ws, env } = useDb();
  if (!ws) return null;
  const m = measures(ws);
  const noTelemetry = env === "live" && ws.orgs.length === 0;
  const name = (id: string) => ws.missions.find((x) => x.id === id)?.company ?? id;
  const today = new Date().toISOString().slice(0, 10);
  const attention: { who: string; text: string; why: string; href: string }[] = [];
  for (const x of ws.missions) if (x.status !== "parked" && x.nextAction) attention.push({ who: x.company, text: x.nextAction, href: `/missions/${x.id}`, why: x.nextDue ? (x.nextDue < today ? `Overdue since ${x.nextDue}` : `Due ${x.nextDue}`) : "No date set" });
  for (const d of ws.deals) if (d.approval === "requested") attention.unshift({ who: name(d.missionId), text: "Packaging request is waiting for the founder", href: `/desk?d=${d.id}`, why: d.stallReason || "The proposal cannot go out until it is decided" });
  const now = attention[0];
  const rooms = ws.rooms.map((r) => ({ r, s: roomSummary(r.criteria), ready: readiness(r) }));
  const openCases = ws.cases.filter((c) => c.status !== "resolved");
  const flagged = ws.orgs.map((o) => ({ o, f: adoptionFlags(o) })).filter((x) => x.f.length);
  const unlock = ws.clusters.filter((c) => c.impact.startsWith("blocks") && c.status !== "shipped" && c.status !== "declined").map((c) => ({ c, n: ws.feedback.filter((f) => f.cluster === c.id).length })).sort((a, b) => b.n - a.n).slice(0, 5);
  const max = Math.max(1, ...unlock.map((u) => u.n));
  const openDecisions = ws.decisions.filter((d) => d.status === "open");
  const four: [string, number, string, string][] = [
    ["Registered", m.registrations, "Organisations with the GitHub App installed", "/adoption"], ["Evaluating", m.evaluating, "Decision rooms marked active. A draft room is preparation and does not count", "/rooms"],
    ["Retained", m.retained, "Still reviewing after a first useful review", "/adoption"], ["Paying", m.paying, "Has paid. The pricing page says subscriptions are not active yet", "/desk"]];
  const lanes = MISSION_STATUS.filter((s) => s !== "parked");

  return (
    <Frame stage="Operate" title="Mission control" purpose="What needs a decision today." action={now && <Link href={now.href} className={cta}>Open next action</Link>}>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <section className="rounded-[10px] bg-accent p-5 text-white">
          <p className="mono text-[10.5px] uppercase tracking-[0.1em] text-lime">Now</p>
          {now ? (<>
            <p className="mt-1.5 font-display text-[20px] font-semibold leading-snug">{now.who}</p>
            <p className="mt-0.5 text-[14px] text-white/85">{now.text}</p>
            <p className="mono mt-3 text-[11px] text-white/60">{now.why} · {attention.length - 1} more queued</p>
          </>) : <p className="mt-1.5 text-[15px]">Nothing is queued.</p>}
        </section>
        <Card title="Four measures, never summed" action={env === "demo" ? <span>simulated</span> : null}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            {four.map(([k, v, hint, href], i) => <Link key={k} href={href} className="rounded-[6px] p-1 hover:bg-page"><Stat label={k} hint={hint} value={noTelemetry && i !== 1 ? <Tip text="Needs Proofline console analytics. Not invented here."><span tabIndex={0} className="text-[13px] font-normal text-muted">unavailable</span></Tip> : v} /></Link>)}
          </div>
        </Card>
      </div>

      <Card className="mt-4" title="Customer journey" action={<Link href="/missions" className="underline underline-offset-2">all missions</Link>} pad={false}>
        <div className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-5 sm:divide-y-0">
          {lanes.map((s) => { const here = ws.missions.filter((x) => x.status === s); return (
            <div key={s} className="min-h-[92px] p-3">
              <p className="mono flex justify-between text-[10px] uppercase tracking-[0.08em] text-muted"><span>{s}</span><span className="num">{here.length}</span></p>
              <div className="mt-2 flex flex-col gap-1.5">{here.map((x) => <Link key={x.id} href={`/missions/${x.id}`} title={x.nextAction} className="flex items-center gap-1.5 rounded-[6px] border border-line bg-page px-2 py-1 text-[12.5px] font-medium hover:border-ink/50"><span className={`h-1.5 w-1.5 rounded-full ${x.basis === "simulated" ? "bg-lime ring-1 ring-ink/40" : "bg-go"}`} />{x.company}</Link>)}</div>
            </div>); })}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Evaluation blockers" action={<span className="num">{rooms.length} room{rooms.length === 1 ? "" : "s"}</span>}>
          <ul className="space-y-2.5">
            {rooms.map(({ r, s, ready }) => (
              <li key={r.id}><Link href={`/rooms/${r.id}`} className="flex items-center gap-3 rounded-[6px] p-1 hover:bg-page">
                <Ring value={ready.score} size={42} label="Buying readiness" tone={ready.capped ? "risk" : r.status === "draft" ? "muted" : "go"} />
                <span className="min-w-0"><span className="block truncate text-[13.5px] font-medium">{name(r.missionId)}</span><span className="flex flex-wrap gap-1"><Pill tone={r.status === "active" ? "go" : "plain"}>{r.status}</Pill>{s.blocked > 0 && <Pill tone="risk">{s.blocked} blocked</Pill>}{r.blockers.some((b) => !b.resolved) && <Pill tone="risk">setup</Pill>}</span></span>
              </Link></li>))}
            {openCases.map((c) => <li key={c.id}><Link href={`/clinic?c=${c.id}`} className="flex items-center justify-between gap-2 rounded-[6px] p-1 text-[13px] hover:bg-page"><span className="truncate">{CASES.find((x) => x.id === c.id)?.title ?? c.id}</span><Pill tone={c.status === "escalated" ? "risk" : "plain"}>{c.status}</Pill></Link></li>)}
            {flagged.slice(0, 2).map(({ o, f }) => <li key={o.id}><Link href="/adoption" title={f[0].text} className="flex items-center justify-between gap-2 rounded-[6px] p-1 text-[13px] hover:bg-page"><span className="truncate">{o.name}</span><Pill tone="risk">friction</Pill></Link></li>)}
            {rooms.length + openCases.length + flagged.length === 0 && <li className="text-[13px] text-muted">Nothing is blocked.</li>}
          </ul>
        </Card>
        <Card title="Founder decisions" action={<span className="num">{openDecisions.length} open</span>}>
          <ul className="space-y-1.5">
            {openDecisions.map((d) => <li key={d.id}><Link href={`/founder#${d.id}`} title={d.recommendation} className="flex items-start gap-2 rounded-[6px] p-1 text-[13px] hover:bg-page"><span className="mono mt-0.5 rounded-[3px] bg-quiet px-1 text-[10px] uppercase">{d.kind}</span><span>{d.title}</span></Link></li>)}
            {openDecisions.length === 0 && <li className="text-[13px] text-muted">None open.</li>}
          </ul>
        </Card>
        <Card title="Product changes that unlock revenue" action={<span>evidence</span>}>
          <ul className="space-y-2">
            {unlock.map(({ c, n }) => <li key={c.id}><Link href={`/loop?c=${c.id}`} title={c.nextStep} className="block rounded-[6px] p-1 hover:bg-page"><span className="flex justify-between gap-2 text-[13px]"><span className="truncate">{c.title}</span><span className="num font-medium">{n}</span></span><span className="mt-1 block h-1.5 rounded-full bg-quiet"><span className={`block h-1.5 rounded-full ${c.impact === "blocks purchase" ? "bg-risk" : "bg-go"}`} style={{ width: `${(n / max) * 100}%` }} /></span></Link></li>)}
            {unlock.length === 0 && <li className="text-[13px] text-muted">Nothing is recorded as blocking.</li>}
          </ul>
        </Card>
      </div>
      <p className="mt-4 text-[12.5px] text-muted">{ws.weekly[0] ? <>Learned this week: {ws.weekly[0].learned}</> : <>No customer conversation yet. The largest finding so far is in the <Link href="/thesis" className="text-go underline underline-offset-2">market thesis</Link>.</>}</p>
    </Frame>
  );
}
