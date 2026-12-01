"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Btn, EvList, Pill, field, lab } from "@/components/ui";
import { Card, Dot, Drawer, Frame, Legend, Tabs, Tip } from "@/components/kit";
import { EVIDENCE_KINDS, FOUNDER_ARGUMENT, POSITIONING, SEGMENTS } from "@/lib/thesis";
import { U } from "@/lib/sources";

const Meter = ({ label, n, tone }: { label: string; n: number; tone: string }) => <div><div className="flex justify-between text-[12px] text-muted"><span>{label}</span><span className="num">{n}/5</span></div><div className="mt-1 grid grid-cols-5 gap-0.5" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={`h-1.5 rounded-full ${i < n ? tone : "bg-quiet"}`} />)}</div></div>;

export default function Thesis() {
  const { ws, mutate } = useDb();
  const [tab, setTab] = useState<"segments" | "positioning" | "founder">("segments");
  const [open, setOpen] = useState(SEGMENTS[0].id);
  const [drawer, setDrawer] = useState<"evidence" | "verdict" | null>(null);
  const [fieldKey, setFieldKey] = useState(SEGMENTS[0].fields[0].key);
  const [pos, setPos] = useState<number | null>(null);
  if (!ws) return null;
  const seg = SEGMENTS.find((s) => s.id === open)!;
  const note = ws.segments.find((s) => s.id === seg.id);
  const f = seg.fields.find((x) => x.key === fieldKey) ?? seg.fields[0];
  const X = (c: number) => 60 + (c - 1) * 105, Y = (fit: number) => 250 - (fit - 1) * 52;
  return (
    <Frame stage="Understand" title="Market thesis" purpose="Where to spend the first weeks, ranked by what can be evaluated today." action={<Btn kind="primary" onClick={() => setDrawer("verdict")}>Record a verdict</Btn>}>
      <a href={U.checks} target="_blank" rel="noreferrer noopener" className="mb-4 flex items-center gap-2.5 rounded-[8px] border border-risk/30 bg-risk-soft px-3 py-2 text-[13px] text-risk hover:border-risk"><span className="h-2 w-2 shrink-0 rounded-full bg-risk" /><span><strong className="font-medium">The constraint:</strong> environment checks are off for new workspaces. What a new customer can use today is exact-commit code review.</span></a>
      <Tabs label="Thesis views" value={tab} onChange={setTab} tabs={[{ id: "segments", label: "Segments", count: SEGMENTS.length }, { id: "positioning", label: "Competitive positioning", count: POSITIONING.length }, { id: "founder", label: "Founder's argument" }]} />

      {tab === "segments" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <Card title="Opportunity map" action={<span>bubble size = strength of evidence</span>} pad={false}>
            <svg viewBox="0 0 520 300" className="w-full" role="img" aria-label="Segments by evaluation effort and fit with what ships today">
              <rect x="40" y="16" width="230" height="130" fill="var(--accent-soft)" opacity="0.6" /><text x="50" y="34" fontSize="10" className="mono" fill="var(--accent)">START HERE</text>
              {[1, 2, 3, 4, 5].map((i) => <g key={i}><line x1="40" x2="500" y1={Y(i)} y2={Y(i)} stroke="var(--hover)" /><line y1="16" y2="270" x1={X(i)} x2={X(i)} stroke="var(--hover)" /></g>)}
              <text x="270" y="292" textAnchor="middle" fontSize="10.5" className="mono" fill="var(--text-2)">evaluation effort →</text>
              <text x="14" y="150" textAnchor="middle" fontSize="10.5" className="mono" fill="var(--text-2)" transform="rotate(-90 14 150)">fit with what ships today →</text>
              {SEGMENTS.map((s) => { const on = s.id === open, hold = s.recommendation === "Hold"; return (
                <g key={s.id} tabIndex={0} role="button" aria-label={`${s.name}: ${s.recommendation}`} aria-pressed={on} onClick={() => setOpen(s.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(s.id)} className="cursor-pointer outline-none">
                  <circle cx={X(s.complexity)} cy={Y(s.fit)} r={10 + s.evidenceStrength * 5} fill={hold ? "var(--risk-soft)" : on ? "var(--accent)" : "var(--accent-solid)"} stroke={on ? "var(--text)" : hold ? "var(--risk)" : "var(--accent)"} strokeWidth={on ? 2.5 : 1} strokeDasharray={hold ? "3 3" : undefined} opacity={on ? 1 : 0.85} />
                  <text x={X(s.complexity)} y={Y(s.fit) + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill={on ? "var(--raised)" : "var(--text)"}>{s.rank}</text>
                </g>); })}
            </svg>
            <div className="flex flex-wrap gap-1.5 border-t border-line p-2.5">{SEGMENTS.map((s) => <button key={s.id} onClick={() => setOpen(s.id)} aria-pressed={s.id === open} className={`rounded-full border px-2.5 py-0.5 text-[12px] ${s.id === open ? "border-ink bg-solid text-white" : "border-line hover:border-ink/50"}`}><span className="mono mr-1">{s.rank}</span>{s.name}</button>)}</div>
          </Card>
          <Card title={`Segment ${seg.rank}`} action={<Pill tone={seg.recommendation === "Hold" ? "risk" : seg.recommendation === "Invest first" ? "go" : "plain"}>{seg.recommendation}</Pill>}>
            <h2 className="text-[18px] leading-snug">{seg.name}</h2>
            <p className="mt-1 text-[13px] text-muted">{seg.oneLine}</p>
            <div className="mt-4 space-y-3"><Meter label="Fit with what ships today" n={seg.fit} tone="bg-go" /><Meter label="Evaluation effort" n={seg.complexity} tone="bg-risk/70" /><Meter label="Strength of evidence" n={seg.evidenceStrength} tone="bg-ink/60" /></div>
            <div className="mt-4 flex flex-wrap items-center gap-2"><Btn onClick={() => setDrawer("evidence")}>Why, with evidence</Btn><Tip text="My judgment on a five-point scale. Not measurements."><span tabIndex={0}><Dot basis="proposed" /></span></Tip><span className="ml-auto text-[12.5px] text-muted">Your verdict: <button className="font-medium text-ink underline underline-offset-2" onClick={() => setDrawer("verdict")}>{note?.verdict ?? "untested"}</button></span></div>
          </Card>
        </div>)}

      {tab === "positioning" && (
        <Card className="mt-4" title="What each review can cite" action={<span>as Proofline&apos;s own comparison pages describe them</span>} pad={false}>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-[13px]">
            <thead><tr className="border-b border-line text-left text-[11px] text-muted"><th className="px-4 py-2 font-normal">Product</th>{EVIDENCE_KINDS.map((k) => <th key={k} className="px-2 py-2 text-center font-normal">{k}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{POSITIONING.map((p, i) => (
              <tr key={p.name} onClick={() => setPos(i)} className={`cursor-pointer hover:bg-page ${p.self ? "bg-add/40" : ""}`}>
                <td className="px-4 py-2"><button className="text-left font-medium underline-offset-2 hover:underline" onClick={() => setPos(i)}>{p.name}</button>{p.self === "partner" && <span className="mono ml-2 text-[10px] uppercase text-risk">design partners only</span>}</td>
                {p.marks.map((v, j) => <td key={j} className="px-2 py-2 text-center"><span aria-label={v ? "yes" : "no"} className={`inline-block h-3 w-3 rounded-full ${v ? (j === 4 ? "bg-lime ring-2 ring-accent" : "bg-accent") : "border border-line"}`} /></td>)}
              </tr>))}</tbody>
          </table></div>
        </Card>)}

      {tab === "founder" && (
        <Card className="mt-4" title="His November essay, in five moves" action={<a className="text-go underline underline-offset-2" href={FOUNDER_ARGUMENT.url} target="_blank" rel="noreferrer noopener">read it</a>}>
          <ol className="grid gap-3 md:grid-cols-5">{FOUNDER_ARGUMENT.points.map((p, i) => <li key={i} className="rounded-[8px] border border-line bg-page p-3 text-[12.5px] leading-snug"><span className="mono mb-1 block text-[10.5px] text-go">{String(i + 1).padStart(2, "0")}</span>{p}</li>)}</ol>
        </Card>)}

      <Drawer open={drawer === "evidence"} onClose={() => setDrawer(null)} title={seg.name} kicker={seg.recommendation} wide>
        <p>{seg.why}</p>
        <div className="flex flex-wrap gap-1">{seg.fields.map((x) => <button key={x.key} onClick={() => setFieldKey(x.key)} aria-pressed={x.key === f.key} className={`rounded-full border px-2 py-0.5 text-[12px] ${x.key === f.key ? "border-ink bg-solid text-white" : "border-line hover:border-ink/50"}`}>{x.label}</button>)}</div>
        <div><EvList items={f.items} /></div>
        <Legend kinds={["documented", "observed", "inferred", "proposed"]} />
      </Drawer>
      <Drawer open={drawer === "verdict"} onClose={() => setDrawer(null)} title="What we have learned" kicker={seg.name}>
        {note && (<div className="space-y-3" key={seg.id}>
          <div><label htmlFor="sf" className={lab}>Evidence for, from customer conversations</label><textarea id="sf" rows={3} className={field} placeholder="Nothing yet" defaultValue={note.evidenceFor} onBlur={(e) => e.target.value !== note.evidenceFor && void mutate({ type: "patch", collection: "segments", id: seg.id, patch: { evidenceFor: e.target.value } }, "Saved")} /></div>
          <div><label htmlFor="sa" className={lab}>Evidence against</label><textarea id="sa" rows={3} className={field} placeholder="Nothing yet" defaultValue={note.evidenceAgainst} onBlur={(e) => e.target.value !== note.evidenceAgainst && void mutate({ type: "patch", collection: "segments", id: seg.id, patch: { evidenceAgainst: e.target.value } }, "Saved")} /></div>
          <div><label htmlFor="sv" className={lab}>Verdict</label><select id="sv" className={field} value={note.verdict} onChange={(e) => void mutate({ type: "patch", collection: "segments", id: seg.id, patch: { verdict: e.target.value } }, "Verdict recorded")}><option>untested</option><option>invest</option><option>hold</option><option>drop</option></select></div>
          <p className="text-[12px] text-muted">The recommendation is where I start. This is where it gets overruled.</p>
        </div>)}
      </Drawer>
      <Drawer open={pos !== null} onClose={() => setPos(null)} title={pos !== null ? POSITIONING[pos].name : ""} kicker="Positioning">
        {pos !== null && <><p>{POSITIONING[pos].note}</p><p className="flex items-center gap-2 text-[12.5px] text-muted"><Dot basis="documented" />Attributed by <a className="text-go underline underline-offset-2" href={POSITIONING[pos].url} target="_blank" rel="noreferrer noopener">Proofline&apos;s page</a>. Not my assessment of quality.</p></>}
      </Drawer>
    </Frame>
  );
}
