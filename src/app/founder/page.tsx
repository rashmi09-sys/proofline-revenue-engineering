"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDb } from "@/components/db";
import { PageBar } from "@/components/shell";
import { AddBtn, Columns, RINGS, RecordCard, Side, Tag, sideBtn, sideInput } from "@/components/board";
import { I, type IconName } from "@/components/icons";
import { uid } from "@/lib/reducer";
import type { Decision } from "@/lib/types";

const COLS = [{ id: "pending", title: "Pending", ring: RINGS.todo }, { id: "progress", title: "In progress", ring: RINGS.started }, { id: "resolved", title: "Resolved", ring: RINGS.done }];
const KIND: Record<string, IconName> = { pricing: "doc", packaging: "box", product: "prove", focus: "target", process: "list" };
type Rec = { id: string; title: string; col: string; kind: string; d?: Decision; href?: string; urgent?: boolean };

export default function Founder() {
  const { ws, mutate } = useDb();
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", recommendation: "", kind: "product" as Decision["kind"] });
  useEffect(() => { const h = window.location.hash.slice(1); if (h) setOpen(h); }, []);
  if (!ws) return null;
  const recs: Rec[] = [
    ...ws.deals.filter((x) => x.approval === "requested").map((x) => ({ id: `deal:${x.id}`, title: `${ws.missions.find((m) => m.id === x.missionId)?.company ?? ""}: packaging outside the published plans`, col: "pending", kind: "packaging", href: `/desk?d=${x.id}`, urgent: true })),
    ...ws.decisions.map((d) => ({ id: d.id, title: d.title, col: d.status === "open" ? "pending" : d.status === "deferred" ? "progress" : "resolved", kind: d.kind, d })),
  ];
  const d = ws.decisions.find((x) => x.id === open);
  const decide = (id: string, status: Decision["status"]) => void mutate({ type: "patch", collection: "decisions", id, patch: { status, decidedAt: status === "open" ? "" : new Date().toISOString().slice(0, 10) } }, "Decision recorded");
  const valid = form.title.trim().length >= 8 && form.recommendation.trim().length >= 8;

  return (
    <div className="flex h-full flex-col">
      <PageBar title="Decisions" count={recs.filter((r) => r.col === "pending").length} right={<><Link href="/playbook" className="flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2.5 text-[12.5px] text-fg2 hover:bg-hover hover:text-fg"><I.map size={12} />Roadmap</Link><AddBtn label="Bring a decision" onClick={() => setOpen("new")} /></>} />
      <Columns label="Decision board" cols={COLS} items={recs} of={(r) => r.col} card={(r) => (
        <RecordCard key={r.id} title={r.title} onClick={() => (r.href ? router.push(r.href) : setOpen(r.id))}
          chips={<><Tag icon={KIND[r.kind] ?? "doc"}>{r.kind[0].toUpperCase() + r.kind.slice(1)}</Tag>{r.urgent && <Tag dot="bg-warn">Blocks a proposal</Tag>}{r.d?.status === "approved" && <Tag dot="bg-ok">Approved</Tag>}{r.d?.status === "rejected" && <Tag dot="bg-risk">Rejected</Tag>}{r.d?.status === "deferred" && r.d.reviewOn && <Tag icon="clock">{r.d.reviewOn}</Tag>}</>} />)} />

      {d && (
        <Side title={d.title} onClose={() => setOpen(null)} kicker={<>{d.kind}<span>·</span>{d.status}{d.decidedAt && <><span>·</span>{d.decidedAt}</>}</>}
          actions={<><button className={`${sideBtn} ${d.status === "approved" ? "!border-ok !text-ok" : ""}`} onClick={() => decide(d.id, "approved")}><I.check size={13} />Approve</button><button className={sideBtn} onClick={() => decide(d.id, "deferred")}><I.clock size={13} />Defer</button><button className={`${sideBtn} ${d.status === "rejected" ? "!border-risk !text-risk" : ""}`} onClick={() => decide(d.id, "rejected")}><I.x size={13} />Reject</button>{d.status !== "open" && <button className={sideBtn} onClick={() => decide(d.id, "open")}>Reopen</button>}</>}>
          <div key={d.id}>
            <p className="text-[11.5px] text-fg3">Recommendation</p><p className="mt-0.5">{d.recommendation}</p>
            {d.context && <><p className="mt-5 text-[11.5px] text-fg3">Evidence and commercial implication</p><p className="mt-0.5 text-fg2">{d.context}</p></>}
            <label htmlFor="dr" className="mb-1 mt-5 block text-[11.5px] text-fg3">Review on</label>
            <input id="dr" type="date" className={sideInput} value={d.reviewOn} onChange={(e) => void mutate({ type: "patch", collection: "decisions", id: d.id, patch: { reviewOn: e.target.value } }, "Review date set")} />
            <label htmlFor="do" className="mb-1 mt-4 block text-[11.5px] text-fg3">Outcome, once known</label>
            <input id="do" className={sideInput} placeholder={d.status === "open" ? "Not decided" : "What actually happened"} defaultValue={d.outcome} onBlur={(e) => e.target.value !== d.outcome && void mutate({ type: "patch", collection: "decisions", id: d.id, patch: { outcome: e.target.value } }, "Outcome recorded")} />
          </div>
        </Side>)}
      {open === "new" && (
        <Side title="Bring a decision" onClose={() => setOpen(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (!valid) return; void mutate({ type: "add", collection: "decisions", item: { id: uid("d"), title: form.title.trim(), kind: form.kind, context: "", recommendation: form.recommendation.trim(), status: "open", decidedAt: "", outcome: "", reviewOn: "" } }, "Added to the board").then((ok) => { if (ok) { setForm({ ...form, title: "", recommendation: "" }); setOpen(null); } }); }}>
            <label htmlFor="nt" className="mb-1 block text-[11.5px] text-fg3">The question</label><input id="nt" className={sideInput} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <label htmlFor="nr" className="mb-1 mt-4 block text-[11.5px] text-fg3">What I recommend, and why</label><textarea id="nr" rows={4} className={sideInput} value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} />
            <div className="mt-4 flex gap-1.5"><select aria-label="Kind" className={`${sideInput} !w-auto`} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Decision["kind"] })}>{["pricing", "packaging", "product", "focus", "process"].map((k) => <option key={k}>{k}</option>)}</select><button type="submit" disabled={!valid} className="h-8 rounded-[7px] bg-accent px-3 text-[13px] font-medium text-white disabled:opacity-40">Add to board</button></div>
          </form>
        </Side>)}
    </div>
  );
}
