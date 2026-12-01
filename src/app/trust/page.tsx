"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Btn, Note, Page, Pill, Sec, field } from "@/components/ui";
import { LIMITS, TRUST_EDGES, TRUST_NODES } from "@/lib/trust";
import { INSPECTED } from "@/lib/sources";
import { uid } from "@/lib/reducer";

const W = 210, H = 50, GX = 270, GY = 92, P = 12;
const ZONE = { customer: { fill: "#ffffff", stroke: "#1b6b45", label: "Yours" }, proofline: { fill: "#eeece9", stroke: "#27272c", label: "Proofline" }, provider: { fill: "#ffffff", stroke: "#626168", label: "Third party" } };
const Src = ({ url }: { url: string }) => <a className="mono text-[11px] text-go underline decoration-go/30 underline-offset-2" href={url} target="_blank" rel="noreferrer noopener">{url.replace("https://", "")}</a>;

export default function Trust() {
  const { ws, mutate } = useDb();
  const [sel, setSel] = useState("aws");
  const [q, setQ] = useState("");
  if (!ws) return null;
  const node = TRUST_NODES.find((n) => n.id === sel)!;
  const by = Object.fromEntries(TRUST_NODES.map((n) => [n.id, n]));
  const pos = (id: string) => ({ x: P + by[id].x * GX, y: P + by[id].y * GY });
  return (
    <Page kicker="Prove" title="Technical trust center" lede={<>What Proofline reads, where it goes and what is not established, for the person who has to approve it. Every statement links to the Proofline page it comes from, read on {INSPECTED}. Where the pages are silent, the question is listed as open.</>}>
      <Note>Prepared by a candidate from public documentation. It is not Proofline&apos;s security documentation and has not been reviewed by Proofline. No certification, retention period or compliance claim appears here unless the linked page states it.</Note>
      <div className="mt-6 grid gap-x-10 lg:grid-cols-[1.25fr_1fr]">
        <div className="min-w-0">
          <Sec n="01" title="Data flow" aside={<span>Select a box</span>}>
            <div className="overflow-x-auto rounded-[6px] border border-line bg-surface">
              <svg viewBox={`0 0 ${P * 2 + 2 * GX + W} ${P * 2 + 2 * GY + H}`} style={{ minWidth: 640, width: "100%" }} role="group" aria-label="Data flow between your systems, Proofline and third parties">
                {TRUST_EDGES.map(([a, b, label], i) => { const A = pos(a), B = pos(b); const x1 = A.x + (B.x > A.x ? W : B.x < A.x ? 0 : W / 2), y1 = A.y + (B.x === A.x ? (B.y > A.y ? H : 0) : H / 2 + (a === "control" && b === "github" ? 12 : 0)), x2 = B.x + (B.x > A.x ? 0 : B.x < A.x ? W : W / 2), y2 = B.y + (B.x === A.x ? (B.y > A.y ? 0 : H) : H / 2 + (a === "control" && b === "github" ? 12 : 0)); const on = a === sel || b === sel; return (
                  <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? "#0c3b26" : "#c9c5c0"} strokeWidth={on ? 1.8 : 1.1} markerEnd="url(#arr)" /><title>{label}</title></g>); })}
                <defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#626168" /></marker></defs>
                {TRUST_NODES.map((n) => { const p = pos(n.id), z = ZONE[n.zone]; return (
                  <g key={n.id} role="button" tabIndex={0} aria-pressed={sel === n.id} aria-label={`${n.label}: ${n.sub}`} onClick={() => setSel(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSel(n.id)} style={{ cursor: "pointer" }}>
                    <rect x={p.x} y={p.y} width={W} height={H} rx="5" fill={z.fill} stroke={sel === n.id ? "#0c3b26" : z.stroke} strokeWidth={sel === n.id ? 2.2 : 1} strokeDasharray={n.zone === "provider" ? "4 3" : undefined} />
                    <text x={p.x + 11} y={p.y + 20} className="mono" fontSize="12.5" fill="#27272c">{n.label}</text><text x={p.x + 11} y={p.y + 36} className="mono" fontSize="9.5" fill="#626168">{n.sub}</text>
                  </g>); })}
              </svg>
            </div>
            <ul className="mono mt-2 space-y-0.5 text-[11.5px]" aria-label="Flows for the selected box">{TRUST_EDGES.filter(([a, b]) => a === sel || b === sel).map(([a, b, label]) => <li key={a + b}><span className="text-ink">{by[a].label}</span> <span className="text-muted">→</span> <span className="text-ink">{by[b].label}</span><span className="text-muted">: {label}</span></li>)}</ul>
            <p className="mt-1.5 flex flex-wrap gap-x-4 text-[11.5px] text-muted"><span><i className="mr-1 inline-block h-2 w-3 border border-go bg-white align-middle" />yours</span><span><i className="mr-1 inline-block h-2 w-3 border border-ink bg-quiet align-middle" />Proofline, hosted on Google Cloud</span><span><i className="mr-1 inline-block h-2 w-3 border border-dashed border-muted bg-white align-middle" />third party</span></p>
          </Sec>
          <Sec n="02" title="Product limits a reviewer should know"><ul className="divide-y divide-line text-[13.5px]">{LIMITS.map((l) => <li key={l.text} className="py-2">{l.text} <Src url={l.url} /></li>)}</ul></Sec>
        </div>
        <div className="min-w-0">
          <Sec n="03" title={node.label} aside={<Pill>{ZONE[node.zone].label}</Pill>}>
            <div className="rise space-y-3 text-[13.5px]" key={node.id}>
              <p>{node.purpose}</p>
              <div><p className="mono text-[10.5px] uppercase tracking-wide text-muted">Documented access</p><ul className="mt-0.5 list-disc space-y-0.5 pl-4">{node.access.map((a) => <li key={a}>{a}</li>)}</ul></div>
              <div><p className="mono text-[10.5px] uppercase tracking-wide text-muted">Credentials</p><p>{node.credentials}</p></div>
              <div><p className="mono text-[10.5px] uppercase tracking-wide text-muted">Not done, or not established</p><ul className="mt-0.5 list-disc space-y-0.5 pl-4">{node.never.map((a) => <li key={a}>{a}</li>)}</ul></div>
              <p>Source: <Src url={node.url} /></p>
            </div>
          </Sec>
          <Sec n="04" title="Unresolved security questions" aside={<span>{ws.secQuestions.filter((x) => x.status === "open").length} open</span>}>
            <ul className="space-y-3">{ws.secQuestions.map((x) => (
              <li key={x.id} className="text-[13.5px]"><div className="flex items-start justify-between gap-2"><p>{x.text}</p><Pill tone={x.status === "open" ? "risk" : "go"}>{x.status}</Pill></div>
                <p className="text-[11.5px] text-muted">Raised by: {x.raisedBy}{x.url && <> · <Src url={x.url} /></>}</p>
                <div className="mt-1 flex gap-2"><input aria-label={`Answer: ${x.text}`} className={field} placeholder="Answer, with where it is stated" defaultValue={x.answer} onBlur={(e) => e.target.value !== x.answer && void mutate({ type: "patch", collection: "secQuestions", id: x.id, patch: { answer: e.target.value, status: e.target.value.trim() ? "answered" : "open" } }, e.target.value.trim() ? "Answer recorded" : "Reopened")} /></div></li>))}</ul>
            <form className="no-print mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim().length < 6) return; void mutate({ type: "add", collection: "secQuestions", item: { id: uid("sq"), text: q.trim(), raisedBy: "Customer security review", status: "open", answer: "", url: "" } }, "Question added to the register").then((ok) => ok && setQ("")); }}>
              <input aria-label="New security question" className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="A question a reviewer asked that we could not answer from a source" /><Btn type="submit" small disabled={q.trim().length < 6}>Add</Btn>
            </form>
          </Sec>
        </div>
      </div>
    </Page>
  );
}
