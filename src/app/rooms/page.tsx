"use client";
import Link from "next/link";
import { useDb } from "@/components/db";
import { Empty, Pill } from "@/components/ui";
import { Frame, Ring } from "@/components/kit";
import { readiness, roomSummary } from "@/lib/rules";

const SEGC = { passed: "bg-go", failed: "bg-risk", blocked: "hatch-risk bg-risk-soft", unverified: "bg-quiet" } as const;
export default function Rooms() {
  const { ws } = useDb();
  if (!ws) return null;
  const active = ws.rooms.filter((r) => r.status === "active").length;
  return (
    <Frame stage="Prove" title="Evaluation decision rooms" purpose={`${active} active evaluation${active === 1 ? "" : "s"} · ${ws.rooms.filter((r) => r.status === "draft").length} draft. Drafts are preparation and are not counted.`} action={<Link href="/missions" className="rounded-[6px] border border-solid bg-solid px-3 py-1.5 text-[13.5px] font-medium text-white hover:bg-accent">Open a room from a mission</Link>}>
      {ws.rooms.length === 0 ? <Empty title="No rooms">A room is opened from a mission, once there is a problem worth testing.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{ws.rooms.map((r) => { const s = roomSummary(r.criteria), rd = readiness(r); const m = ws.missions.find((x) => x.id === r.missionId); return (
          <Link key={r.id} href={`/rooms/${r.id}`} className="rounded-[10px] border border-line bg-surface p-4 transition-colors duration-150 hover:border-ink/50">
            <div className="flex items-center gap-3"><Ring value={rd.score} size={56} label="Buying readiness" tone={rd.capped ? "risk" : r.status === "draft" ? "muted" : "go"} /><div className="min-w-0"><h2 className="truncate text-[17px] leading-tight">{m?.company ?? r.missionId}</h2><p className="mt-1 flex flex-wrap gap-1"><Pill tone={r.status === "active" ? "go" : r.status === "decided" ? "lime" : "plain"}>{r.status}</Pill><Pill tone={s.failed || s.blocked ? "risk" : s.verdict === "Criteria met" ? "go" : "plain"}>{s.verdict}</Pill></p></div></div>
            <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-label={`${s.passed} passed, ${s.failed} not met, ${s.blocked} blocked, ${s.unverified} unverified`}>{r.criteria.length === 0 ? <i className="flex-1 bg-quiet" /> : r.criteria.map((c) => <i key={c.id} className={`flex-1 ${SEGC[c.state]}`} />)}</div>
            <p className="mono mt-2 text-[11px] text-muted">{s.passed}/{r.criteria.length} criteria passed · owner: {r.decisionOwner || "not named"}</p>
          </Link>); })}</div>)}
    </Frame>
  );
}
