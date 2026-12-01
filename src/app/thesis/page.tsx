"use client";
import { useState } from "react";
import { useDb } from "@/components/db";
import { EvList, Note, Page, Pill, Sec, field, lab } from "@/components/ui";
import { SEGMENTS } from "@/lib/thesis";
import { INSPECTED } from "@/lib/sources";

const Dots = ({ n, of = 5, tone = "bg-accent" }: { n: number; of?: number; tone?: string }) => <span className="inline-flex gap-0.5 align-middle" aria-label={`${n} of ${of}`}>{Array.from({ length: of }).map((_, i) => <i key={i} className={`h-2 w-2 rounded-[1px] ${i < n ? tone : "bg-quiet"}`} />)}</span>;

export default function Thesis() {
  const { ws, mutate } = useDb();
  const [open, setOpen] = useState(SEGMENTS[0].id);
  if (!ws) return null;
  const seg = SEGMENTS.find((s) => s.id === open)!;
  const note = ws.segments.find((s) => s.id === seg.id);
  return (
    <Page kicker="Understand" title="Market thesis" lede={<>Where a founding revenue lead should spend the first weeks, and why. Built from what Proofline documents about its product and customers, read on {INSPECTED}, and from 26 public repositories. The ranking is my proposal; every reason is shown so it can be argued with.</>}>
      <div className="mb-7"><Note tone="risk"><strong className="font-medium">The finding that shapes everything below.</strong> Proofline&apos;s mission is review against production evidence. Its own pages say AWS environment reviews are currently off and environment checks are unavailable to new workspaces. What a new customer can use today is exact-commit code review. The segments are ranked by what can be evaluated honestly now, not by where the mission points.</Note></div>

      <Sec n="01" title="Segments compared" aside={<span>Select a row</span>}>
        <div className="mt-1 overflow-x-auto">
          <table className="w-full min-w-[820px] text-[13px]">
            <thead className="text-left text-[11.5px] text-muted"><tr className="border-b border-line"><th className="py-2 pr-3 font-normal">Segment</th><th className="px-2 py-2 font-normal">Fit with what ships today</th><th className="px-2 py-2 font-normal">Evaluation effort</th><th className="px-2 py-2 font-normal">Strength of evidence</th><th className="px-2 py-2 font-normal">Recommendation</th><th className="py-2 pl-2 font-normal">Your verdict</th></tr></thead>
            <tbody className="divide-y divide-line">{SEGMENTS.map((s) => (
              <tr key={s.id} onClick={() => setOpen(s.id)} className={`cursor-pointer align-top transition-colors duration-150 hover:bg-surface ${open === s.id ? "bg-surface shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}>
                <td className="py-2.5 pr-3 pl-2"><button className="text-left font-medium hover:underline" onClick={() => setOpen(s.id)}><span className="mono mr-1.5 text-[11px] text-muted">{s.rank}</span>{s.name}</button><p className="pl-4 text-[12px] text-muted">{s.oneLine}</p></td>
                <td className="px-2 py-2.5"><Dots n={s.fit} /></td><td className="px-2 py-2.5"><Dots n={s.complexity} tone="bg-risk/70" /></td><td className="px-2 py-2.5"><Dots n={s.evidenceStrength} tone="bg-ink/60" /></td>
                <td className="px-2 py-2.5"><Pill tone={s.recommendation === "Hold" ? "risk" : s.recommendation === "Invest first" ? "go" : "plain"}>{s.recommendation}</Pill></td>
                <td className="py-2.5 pl-2 text-muted">{ws.segments.find((x) => x.id === s.id)?.verdict}</td>
              </tr>))}</tbody>
          </table>
        </div>
        <p className="mt-1.5 text-[12px] text-muted">The marks are my judgment, on a five-point scale, from the evidence listed under each segment. They are not measurements.</p>
      </Sec>

      <div id={seg.id} className="grid scroll-mt-28 gap-x-10 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <Sec n="02" title={seg.name} aside={<Pill tone={seg.recommendation === "Hold" ? "risk" : "go"}>{seg.recommendation}</Pill>}>
            <p className="mb-4 max-w-[75ch] text-[14.5px]"><span className="mono mr-1 text-[10.5px] uppercase tracking-wide text-muted">Why</span>{seg.why}</p>
            <div className="grid gap-x-8 md:grid-cols-2">{seg.fields.map((f) => <div key={f.key} className="mb-4 break-inside-avoid"><h3 className="mb-0.5 border-b border-line pb-1 text-[13px]">{f.label}</h3><EvList items={f.items} /></div>)}</div>
          </Sec>
        </div>
        <aside className="min-w-0">
          <Sec n="03" title="What we have learned">
            {note && (<div className="space-y-3" key={seg.id}>
              <div><label htmlFor="sf" className={lab}>Evidence for, from customer conversations</label><textarea id="sf" rows={3} className={field} placeholder="Nothing yet" defaultValue={note.evidenceFor} onBlur={(e) => e.target.value !== note.evidenceFor && void mutate({ type: "patch", collection: "segments", id: seg.id, patch: { evidenceFor: e.target.value } }, "Saved")} /></div>
              <div><label htmlFor="sa" className={lab}>Evidence against</label><textarea id="sa" rows={3} className={field} placeholder="Nothing yet" defaultValue={note.evidenceAgainst} onBlur={(e) => e.target.value !== note.evidenceAgainst && void mutate({ type: "patch", collection: "segments", id: seg.id, patch: { evidenceAgainst: e.target.value } }, "Saved")} /></div>
              <div><label htmlFor="sv" className={lab}>Verdict</label><select id="sv" className={field} value={note.verdict} onChange={(e) => void mutate({ type: "patch", collection: "segments", id: seg.id, patch: { verdict: e.target.value } }, "Verdict recorded")}><option>untested</option><option>invest</option><option>hold</option><option>drop</option></select></div>
              <p className="text-[12px] text-muted">The recommendation on the left is where I start. This is where it gets overruled.</p>
            </div>)}
          </Sec>
        </aside>
      </div>
    </Page>
  );
}
