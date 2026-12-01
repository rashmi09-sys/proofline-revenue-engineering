"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Btn, Pill, field } from "@/components/ui";
import { Card, Drawer, Frame, Tabs, Tip } from "@/components/kit";
import { LIMITS, TRUST_EDGES, TRUST_NODES } from "@/lib/trust";
import { INSPECTED } from "@/lib/sources";
import { uid } from "@/lib/reducer";

const W = 210, H = 50, GX = 270, GY = 92, P = 12;
const ZONE = { customer: { fill: "var(--raised)", stroke: "var(--accent)", label: "Yours" }, proofline: { fill: "var(--hover)", stroke: "var(--text)", label: "Proofline" }, provider: { fill: "var(--raised)", stroke: "var(--text-2)", label: "Third party" } };
const Src = ({ url }: { url: string }) => <a className="mono break-all text-[11px] text-go underline decoration-go/30 underline-offset-2" href={url} target="_blank" rel="noreferrer noopener">{url.replace("https://", "")}</a>;

export default function Trust() {
  const { ws, mutate } = useDb();
  const [sel, setSel] = useState("aws");
  const [tab, setTab] = useState<"access" | "never" | "flows">("access");
  const [drawer, setDrawer] = useState<"questions" | "limits" | null>(null);
  const [q, setQ] = useState("");
  if (!ws) return null;
  const node = TRUST_NODES.find((n) => n.id === sel)!;
  const by = Object.fromEntries(TRUST_NODES.map((n) => [n.id, n]));
  const pos = (id: string) => ({ x: P + by[id].x * GX, y: P + by[id].y * GY });
  const open = ws.secQuestions.filter((x) => x.status === "open").length;
  const flows = TRUST_EDGES.filter(([a, b]) => a === sel || b === sel);
  return (
    <Frame stage="Prove" title="Trust center" purpose="What is read, where it goes, and what the public pages leave unanswered." action={<><Btn onClick={() => setDrawer("limits")}>Product limits · {LIMITS.length}</Btn><Btn kind="primary" onClick={() => setDrawer("questions")}>Open questions · {open}</Btn></>}>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card title="Data flow" action={<span>click a box</span>} pad={false}>
          <div className="overflow-x-auto p-2">
            <svg viewBox={`0 0 ${P * 2 + 2 * GX + W} ${P * 2 + 2 * GY + H}`} style={{ minWidth: 600, width: "100%" }} role="group" aria-label="Data flow between your systems, Proofline and third parties">
              <defs><marker id="tarr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="var(--text-2)" /></marker></defs>
              {TRUST_EDGES.map(([a, b, label], i) => { const A = pos(a), B = pos(b); const off = a === "control" && b === "github" ? 12 : 0; const x1 = A.x + (B.x > A.x ? W : B.x < A.x ? 0 : W / 2), y1 = A.y + (B.x === A.x ? (B.y > A.y ? H : 0) : H / 2 + off), x2 = B.x + (B.x > A.x ? 0 : B.x < A.x ? W : W / 2), y2 = B.y + (B.x === A.x ? (B.y > A.y ? 0 : H) : H / 2 + off); const on = a === sel || b === sel; return (
                <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? "var(--accent)" : "var(--line-2)"} strokeWidth={on ? 2 : 1.1} className={on ? "flow" : ""} markerEnd="url(#tarr)" /><title>{label}</title></g>); })}
              {TRUST_NODES.map((n) => { const p = pos(n.id), z = ZONE[n.zone]; return (
                <g key={n.id} role="button" tabIndex={0} aria-pressed={sel === n.id} aria-label={`${n.label}: ${n.sub}`} onClick={() => setSel(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSel(n.id)} style={{ cursor: "pointer" }}>
                  <rect x={p.x} y={p.y} width={W} height={H} rx="8" fill={sel === n.id ? "var(--accent-soft)" : z.fill} stroke={sel === n.id ? "var(--accent)" : z.stroke} strokeWidth={sel === n.id ? 2.2 : 1} strokeDasharray={n.zone === "provider" ? "4 3" : undefined} />
                  <text x={p.x + 11} y={p.y + 21} fontSize="12.5" fontWeight="600" fill="var(--text)">{n.label}</text><text x={p.x + 11} y={p.y + 37} className="mono" fontSize="9.5" fill="var(--text-2)">{n.sub}</text>
                </g>); })}
            </svg>
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[11.5px] text-muted"><span><i className="mr-1 inline-block h-2 w-3 border border-go bg-white align-middle" />yours</span><span><i className="mr-1 inline-block h-2 w-3 border border-ink bg-quiet align-middle" />Proofline</span><span><i className="mr-1 inline-block h-2 w-3 border border-dashed border-muted bg-white align-middle" />third party</span><Tip text={`Prepared by a candidate from public documentation read on ${INSPECTED}. Not Proofline's security documentation and not reviewed by Proofline.`}><span tabIndex={0} className="ml-auto underline decoration-dotted">unofficial · from public pages</span></Tip></p>
        </Card>
        <Card pad={false} title={node.label} action={<Pill>{ZONE[node.zone].label}</Pill>}>
          <div className="px-4 pt-3"><p className="mb-3 text-[13.5px]">{node.purpose}</p><Tabs label="Selected box" value={tab} onChange={setTab} tabs={[{ id: "access", label: "Reads", count: node.access.length }, { id: "never", label: "Never, or not established", count: node.never.length }, { id: "flows", label: "Flows", count: flows.length }]} /></div>
          <div className="rise p-4 text-[13px]" key={node.id + tab}>
            {tab === "access" && <><ul className="list-disc space-y-1 pl-4">{node.access.map((a) => <li key={a}>{a}</li>)}</ul><p className="mt-3"><span className="mono mr-2 text-[10px] uppercase tracking-[0.08em] text-go">Credentials</span>{node.credentials}</p></>}
            {tab === "never" && <ul className="list-disc space-y-1 pl-4">{node.never.map((a) => <li key={a}>{a}</li>)}</ul>}
            {tab === "flows" && <ul className="mono space-y-1 text-[11.5px]" aria-label="Flows for the selected box">{flows.map(([a, b, label]) => <li key={a + b}>{by[a].label} <span className="text-muted">→</span> {by[b].label}<span className="block font-sans text-[12px] text-muted">{label}</span></li>)}</ul>}
            <p className="mt-3 border-t border-line pt-2"><Src url={node.url} /></p>
          </div>
        </Card>
      </div>

      <Drawer open={drawer === "limits"} onClose={() => setDrawer(null)} title="Product limits a reviewer should know" kicker={`Read on ${INSPECTED}`} wide>
        <ul className="divide-y divide-line">{LIMITS.map((l) => <li key={l.text} className="py-2">{l.text} <Src url={l.url} /></li>)}</ul>
        <p className="text-[12px] text-muted">No certification, retention period or compliance claim appears here unless the linked page states it.</p>
      </Drawer>
      <Drawer open={drawer === "questions"} onClose={() => setDrawer(null)} title="Unresolved security questions" kicker={`${open} open`} wide>
        <ul className="space-y-3">{ws.secQuestions.map((x) => (
          <li key={x.id}><div className="flex items-start justify-between gap-2"><p>{x.text}</p><Pill tone={x.status === "open" ? "risk" : "go"}>{x.status}</Pill></div>
            <p className="text-[11.5px] text-muted">Raised by: {x.raisedBy}{x.url && <> · <Src url={x.url} /></>}</p>
            <input aria-label={`Answer: ${x.text}`} className={`${field} mt-1`} placeholder="Answer, with where it is stated" defaultValue={x.answer} onBlur={(e) => e.target.value !== x.answer && void mutate({ type: "patch", collection: "secQuestions", id: x.id, patch: { answer: e.target.value, status: e.target.value.trim() ? "answered" : "open" } }, e.target.value.trim() ? "Answer recorded" : "Reopened")} /></li>))}</ul>
        <form className="no-print flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim().length < 6) return; void mutate({ type: "add", collection: "secQuestions", item: { id: uid("sq"), text: q.trim(), raisedBy: "Customer security review", status: "open", answer: "", url: "" } }, "Question added to the register").then((ok) => ok && setQ("")); }}>
          <input aria-label="New security question" className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="A question a reviewer asked that no source answers" /><Btn type="submit" disabled={q.trim().length < 6}>Add</Btn>
        </form>
      </Drawer>
    </Frame>
  );
}
