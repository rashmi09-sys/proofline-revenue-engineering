"use client";
import Link from "next/link";
import { useDb } from "@/components/db";
import { Empty, Page, Pill, Sec } from "@/components/ui";
import { roomSummary } from "@/lib/rules";

export default function Rooms() {
  const { ws, env } = useDb();
  if (!ws) return null;
  return (
    <Page kicker="Prove" title="Evaluation decision rooms" lede="No evaluation without written criteria, a decision owner and a path to yes or no. A room is opened from a mission.">
      <Sec title="Rooms" aside={<span>{ws.rooms.length} in the {env} environment</span>}>
        {ws.rooms.length === 0 ? <Empty title="No evaluations are open">Open one from a <Link className="text-go underline" href="/missions">mission</Link>.</Empty> : (
          <ul className="divide-y divide-line border-b border-line">{ws.rooms.map((r) => { const s = roomSummary(r.criteria); const m = ws.missions.find((x) => x.id === r.missionId); return (
            <li key={r.id}><Link href={`/rooms/${r.id}`} className="grid gap-x-8 gap-y-1 py-4 hover:bg-surface md:grid-cols-[220px_1fr_240px] md:px-2">
              <div><p className="font-display text-[17px] font-semibold leading-tight">{m?.company ?? r.missionId}</p><p className="mono mt-0.5 text-[11.5px] text-muted">{r.repo}</p></div>
              <p className="text-[13.5px]">{r.problem || "No problem statement yet."}</p>
              <div className="text-[12.5px]"><Pill tone={s.verdict === "Criteria met" ? "go" : s.verdict === "Not met" || s.verdict === "Blocked" ? "risk" : "plain"}>{s.verdict}</Pill><p className="mono mt-1 text-[11.5px] text-muted">{s.passed} passed · {s.failed} not met · {s.blocked} blocked · {s.unverified} unverified</p><p className="mt-0.5 text-muted">Decision owner: {r.decisionOwner || "not named"}</p></div>
            </Link></li>); })}</ul>)}
      </Sec>
    </Page>
  );
}
