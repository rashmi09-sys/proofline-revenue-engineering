"use client";
import { useRouter } from "next/navigation";
import { useDb } from "@/components/db";
import { useCommand } from "@/components/palette";
import { PageBar } from "@/components/shell";
import { Logo } from "@/components/account";
import { AddBtn, Columns, RINGS, RecordCard, Tag } from "@/components/board";
import { DEAL_STAGES } from "@/lib/types";
import { PRICES } from "@/lib/sources";

const R = [RINGS.backlog, RINGS.todo, RINGS.started, RINGS.review, RINGS.done, RINGS.lost];
export default function Convert() {
  const { ws } = useDb();
  const cmd = useCommand();
  const router = useRouter();
  if (!ws) return null;
  const cols = DEAL_STAGES.map((s, i) => ({ id: s, title: s[0].toUpperCase() + s.slice(1), ring: R[Math.min(i, R.length - 1)] }));
  const company = (id: string) => ws.missions.find((m) => m.id === id);
  return (
    <div className="flex h-full flex-col">
      <PageBar title="Commercial pipeline" count={ws.deals.length} right={<AddBtn label="Open a commercial case" onClick={() => cmd.open("Generate a commercial proposal")} />} />
      <Columns label="Commercial pipeline" cols={cols} items={ws.deals} of={(d) => d.stage} card={(d) => { const m = company(d.missionId); return (
        <RecordCard key={d.id} title={m?.company ?? d.id} label={`${m?.company ?? d.id} commercial case`} onClick={() => router.push(`/desk?d=${d.id}`)} mark={<Logo name={m?.company ?? "?"} repo={m?.repo} size={20} />}
          chips={<><Tag icon="doc">{PRICES[d.plan].label}</Tag>{d.approval === "requested" && <Tag dot="bg-warn">Needs founder</Tag>}{d.approval === "approved" && <Tag dot="bg-ok">Approved</Tag>}{d.objections.filter((o) => !o.answer.trim()).length > 0 && <Tag dot="bg-risk">{d.objections.filter((o) => !o.answer.trim()).length} open</Tag>}</>} />); }} />
      {ws.deals.length === 0 && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-fg3">No commercial cases yet. Nothing is forecast.</p>}
    </div>
  );
}
