"use client";
import Link from "next/link";
import { useDb } from "@/components/db";
import { BasisTag, Note, Page, Pill, Sec, day } from "@/components/ui";
import { REQUIREMENTS } from "@/lib/jd";
import { INSPECTED, SOURCES } from "@/lib/sources";
import { BASIS_HELP, type Basis } from "@/lib/types";
import { PROSPECTS } from "@/lib/prospects";

const REAL = [["Three customer missions", "Built from public repositories read at a recorded commit. Counts, file paths, workflow names and pull requests are exact and linked."], ["Product facts", `Everything said about Proofline comes from the ${SOURCES.length} pages listed below, read on ${INSPECTED}.`], ["Pull request #75", "Verified open, one commit, no reviews. Not described as merged or accepted."], ["Rules and reports", "Adoption flags, the experiment decision rule, criteria summaries, the ROI arithmetic and the generated documents are working code with tests."]];
const SIM = [["Proof-of-value lab", "A local simulator. The repository, commits, snapshot and findings are fixtures. It is never presented as Proofline or Kian."], ["Integration clinic output", "Reconstructed from documented behaviour, not captured from a real organisation."], ["The demo environment", "One simulated account with its evaluation, commercial case and adoption record, four simulated organisations, two simulated experiment results."]];
const BLOCKED = [["Real Proofline CLI or API in the lab", "No token. A read-only client exists; requesting reviews would spend an organisation's credits."], ["Funnel figures", "Registrations, retained and paying need Proofline's console analytics. Shown as unavailable."], ["Customer conversations", "None held. Every 'customer-stated' field is empty in the live workspace."], ["Named contacts, incidents, headcount", "Not researched. Fields are empty, not guessed."], ["Durable hosted storage", "Supabase backend is written and unit-tested against a mock; no project was available."], ["Outbound", "Disabled by design. There is no send endpoint."]];
const List = ({ rows }: { rows: string[][] }) => <ul className="divide-y divide-line text-[13.5px]">{rows.map(([k, v]) => <li key={k} className="grid gap-x-6 py-2 md:grid-cols-[230px_1fr]"><span className="font-medium">{k}</span><span>{v}</span></li>)}</ul>;

export default function Sources() {
  const { db } = useDb();
  return (
    <Page kicker="Reference" title="Sources and coverage" lede="What this workspace rests on, how each line of the job description is covered, and what is real, simulated or blocked. Built by a candidate; not a Proofline product and not reviewed by Proofline.">
      <Sec n="01" title="How to read the labels">
        <ul className="grid gap-x-8 gap-y-2 text-[13.5px] md:grid-cols-2">{(Object.keys(BASIS_HELP) as Basis[]).map((b) => <li key={b} className="flex items-start gap-2"><BasisTag basis={b} /><span>{BASIS_HELP[b]}</span></li>)}</ul>
      </Sec>
      <div className="grid gap-x-10 lg:grid-cols-3"><Sec n="02" title="Real"><List rows={REAL} /></Sec><Sec n="03" title="Simulated"><List rows={SIM} /></Sec><Sec n="04" title="Blocked or not done"><List rows={BLOCKED} /></Sec></div>

      <Sec n="05" title="Job description to workflow" aside={<span>{REQUIREMENTS.length} lines · {REQUIREMENTS.filter((r) => r.state === "partial").length} partly covered</span>}>
        <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-[13px]">
          <thead className="text-left text-[11.5px] text-muted"><tr className="border-b border-line"><th className="py-2 pr-2 font-normal">ID</th><th className="px-2 py-2 font-normal">The role asks for</th><th className="px-2 py-2 font-normal">Operational workflow</th><th className="px-2 py-2 font-normal">Deliverable</th><th className="px-2 py-2 font-normal">Acceptance test</th><th className="py-2 pl-2 font-normal">State</th></tr></thead>
          <tbody className="divide-y divide-line align-top">{REQUIREMENTS.map((r) => <tr key={r.id}><td className="mono py-2 pr-2 text-[11.5px] text-muted">{r.id}</td><td className="max-w-[250px] px-2 py-2">{r.jd}</td><td className="px-2 py-2"><Link href={r.route} className="text-go underline decoration-go/30 underline-offset-2">{r.workflow}</Link></td><td className="px-2 py-2">{r.deliverable}</td><td className="px-2 py-2 text-muted">{r.test}</td><td className="py-2 pl-2"><Pill tone={r.state === "built" ? "go" : "plain"}>{r.state}</Pill></td></tr>)}</tbody>
        </table></div>
      </Sec>

      <Sec n="06" title="Source register" aside={<span>All read on {INSPECTED}</span>}>
        <ul className="divide-y divide-line text-[13.5px]">{SOURCES.map((s) => <li key={s.url} className="grid gap-x-6 py-2 md:grid-cols-[300px_1fr]"><a className="mono text-[12px] text-go underline decoration-go/30 underline-offset-2" href={s.url} target="_blank" rel="noreferrer noopener">{s.url.replace("https://", "")}</a><span><span className="font-medium">{s.title}.</span> {s.used}.</span></li>)}</ul>
        <p className="mt-2 text-[12.5px] text-muted">Account evidence: {PROSPECTS.length} public repositories cloned and read on 29 November 2026; three were developed into missions. The full dataset is in <span className="mono">data/prospects.json</span>.</p>
      </Sec>

      <Sec n="07" title="Audit history" aside={<span>{db?.audit.length ?? 0} changes recorded</span>}>
        {!db || db.audit.length === 0 ? <Note>No changes have been made since the workspace was last reset.</Note> : <ul className="mono max-h-64 divide-y divide-line overflow-auto rounded-[6px] border border-line bg-surface text-[11.5px]">{db.audit.slice(0, 60).map((a, i) => <li key={i} className="flex justify-between gap-3 px-3 py-1"><span>{day(a.at)} {a.at.slice(11, 19)} · {a.env}</span><span className="truncate">{a.type} · {a.target}</span></li>)}</ul>}
      </Sec>
    </Page>
  );
}
