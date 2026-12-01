"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDb } from "@/components/db";
import { useCommand } from "@/components/palette";
import { PageBar } from "@/components/shell";
import { Logo } from "@/components/account";
import { AddBtn, Columns, RINGS, RecordCard, Tag } from "@/components/board";
import { I } from "@/components/icons";
import { roomSummary } from "@/lib/rules";

const COLS = [{ id: "draft", title: "Draft", ring: RINGS.backlog }, { id: "active", title: "Active", ring: RINGS.most }, { id: "decided", title: "Decided", ring: RINGS.done }];
export default function Prove() {
  const { ws } = useDb();
  const cmd = useCommand();
  const router = useRouter();
  if (!ws) return null;
  const company = (id: string) => ws.missions.find((m) => m.id === id);
  return (
    <div className="flex h-full flex-col">
      <PageBar title="Evaluations" count={ws.rooms.length} right={<><Link href="/prove/lab" className="flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2.5 text-[12.5px] text-fg2 hover:bg-hover hover:text-fg"><I.play size={12} />Open lab</Link><AddBtn label="Create an evaluation" onClick={() => cmd.open("Create an evaluation")} /></>} />
      <Columns label="Evaluations board" cols={COLS} items={ws.rooms} of={(r) => r.status} card={(r) => { const s = roomSummary(r.criteria), m = company(r.missionId), blocked = s.blocked + r.blockers.filter((b) => !b.resolved).length; return (
        <RecordCard key={r.id} title={m?.company ?? r.id} label={`${m?.company ?? r.id} evaluation`} onClick={() => router.push(`/prove/lab?room=${r.id}&tab=criteria`)} mark={<Logo name={m?.company ?? "?"} repo={m?.repo} size={20} />}
          chips={<><Tag icon="target">{s.passed}/{r.criteria.length} criteria</Tag>{blocked > 0 && <Tag dot="bg-risk">{blocked} blocked</Tag>}{s.failed > 0 && <Tag dot="bg-risk">{s.failed} not met</Tag>}<Link href={`/rooms/${r.id}`} onClick={(e) => e.stopPropagation()} title="Decision room" aria-label="Decision room" className="ml-auto flex h-[22px] w-6 items-center justify-center rounded-[5px] text-fg3 hover:bg-active hover:text-fg"><I.external size={12} /></Link></>} />); }} />
      {ws.rooms.length === 0 && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-fg3">No evaluations yet. Create one from a company.</p>}
    </div>
  );
}
