"use client";
import Link from "next/link";
import { useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Pill, day } from "@/components/ui";
import { Card, Drawer, Frame, Tabs } from "@/components/kit";
import { REQUIREMENTS, type Requirement } from "@/lib/jd";
import { INSPECTED, SOURCES } from "@/lib/sources";
import { BASIS_HELP, type Basis } from "@/lib/types";
import { PROSPECTS } from "@/lib/prospects";

const REAL = [["Three customer missions", "Public repositories read at a recorded commit. Counts, paths, workflows and pull requests are exact and linked."], ["Product facts", `From the ${SOURCES.length} pages in the register, read on ${INSPECTED}.`], ["Pull request #75", "Open, one commit, no reviews, by GitHub user harshadbhere. Ownership is not verified, so it is not claimed."], ["Rules and reports", "Adoption flags, the experiment rule, readiness, the return arithmetic and generated documents are tested code."]];
const SIM = [["Proof-of-value lab", "A local simulator on fixtures. Every result is stamped as such; never Proofline or Kian."], ["Integration clinic output", "Reconstructed from documented behaviour, not captured from a real organisation."], ["The demo environment", "One simulated account, four simulated organisations, two simulated experiment results."]];
const BLOCKED = [["Real Proofline CLI or API", "No token. Requesting reviews would spend an organisation's credits."], ["Funnel figures", "Need Proofline's console analytics. Shown as unavailable."], ["Customer conversations", "None held. Customer-stated fields are empty in the live workspace."], ["Contacts, incidents, headcount", "Not researched. Empty, not guessed."], ["Research not read", "14 of 19 comparison pages (index only), LinkedIn, YouTube, and posts on X, which did not render."], ["Durable hosted storage", "Supabase backend is tested against a mock only."], ["Outbound", "Disabled by design. There is no send endpoint."]];
const Col = ({ title, tone, rows }: { title: string; tone: string; rows: string[][] }) => <Card title={<span className="flex items-center gap-2"><i className={`h-2 w-2 rounded-full ${tone}`} />{title}</span>} action={<span className="num">{rows.length}</span>}><ul className="space-y-2.5 text-[12.5px]">{rows.map(([k, v]) => <li key={k}><span className="block font-medium">{k}</span><span className="text-muted">{v}</span></li>)}</ul></Card>;

export default function Sources() {
  const { db } = useDb();
  const [tab, setTab] = useState<"real" | "coverage" | "sources" | "audit">("real");
  const [req, setReq] = useState<Requirement | null>(null);
  const partial = REQUIREMENTS.filter((r) => r.state === "partial").length;
  return (
    <Frame stage="Reference" title="Sources and coverage" purpose="What is real, what is simulated, what is blocked, and where every fact came from.">
      <Tabs label="Reference views" value={tab} onChange={setTab} tabs={[{ id: "real", label: "Real, simulated, blocked" }, { id: "coverage", label: "Job description coverage", count: REQUIREMENTS.length }, { id: "sources", label: "Source register", count: SOURCES.length }, { id: "audit", label: "Audit", count: db?.audit.length ?? 0 }]} />
      {tab === "real" && (<>
        <div className="mt-4 grid gap-4 lg:grid-cols-3"><Col title="Real" tone="bg-go" rows={REAL} /><Col title="Simulated" tone="bg-lime ring-1 ring-ink/40" rows={SIM} /><Col title="Blocked or not done" tone="bg-risk" rows={BLOCKED} /></div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 rounded-[10px] border border-line bg-surface px-4 py-2.5">{(Object.keys(BASIS_HELP) as Basis[]).map((b) => <span key={b} title={BASIS_HELP[b]}><BasisTag basis={b} /></span>)}<span className="ml-auto text-[11.5px] text-muted">hover a label for its meaning</span></div>
      </>)}
      {tab === "coverage" && (
        <Card className="mt-4" title="Each line of the role, and where it is operated" action={<span>{partial} partly covered</span>} pad={false}>
          <ul className="divide-y divide-line">{REQUIREMENTS.map((r) => <li key={r.id}><button onClick={() => setReq(r)} className="grid w-full grid-cols-[38px_1fr_auto] items-center gap-3 px-4 py-2 text-left text-[13px] hover:bg-page"><span className="mono text-[11px] text-muted">{r.id}</span><span className="min-w-0"><span className="block truncate">{r.jd}</span><span className="block truncate text-[11.5px] text-go">{r.workflow}</span></span><Pill tone={r.state === "built" ? "go" : "plain"}>{r.state}</Pill></button></li>)}</ul>
        </Card>)}
      {tab === "sources" && (
        <Card className="mt-4" title={`Read on ${INSPECTED}`} action={<span>{PROSPECTS.length} public repositories in data/prospects.json</span>} pad={false}>
          <ul className="divide-y divide-line">{SOURCES.map((s) => <li key={s.url} className="grid gap-x-4 px-4 py-2 text-[12.5px] md:grid-cols-[230px_1fr]" title={s.used}><span className="font-medium">{s.title}</span><a className="mono truncate text-[11.5px] text-go underline decoration-go/30 underline-offset-2" href={s.url} target="_blank" rel="noreferrer noopener">{s.url.replace("https://", "")}</a></li>)}</ul>
        </Card>)}
      {tab === "audit" && (
        <Card className="mt-4" title="Every change, newest first" pad={false}>
          {!db || db.audit.length === 0 ? <p className="p-4 text-[13px] text-muted">No changes since the workspace was last reset.</p> : <ul className="mono max-h-[520px] divide-y divide-line overflow-auto text-[11.5px]">{db.audit.slice(0, 80).map((a, i) => <li key={i} className="flex justify-between gap-3 px-4 py-1.5"><span>{day(a.at)} {a.at.slice(11, 19)} · {a.env}</span><span className="truncate">{a.type} · {a.target}</span></li>)}</ul>}
        </Card>)}
      <Drawer open={Boolean(req)} onClose={() => setReq(null)} title={req?.jd ?? ""} kicker={`${req?.id} · ${req?.section}`}>
        {req && <dl className="space-y-3">{([["Operational workflow", <Link key="l" href={req.route} className="text-go underline underline-offset-2">{req.workflow}</Link>], ["Deliverable", req.deliverable], ["Acceptance test", req.test], ["State", req.state]] as [string, React.ReactNode][]).map(([k, v]) => <div key={k}><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">{k}</dt><dd>{v}</dd></div>)}</dl>}
      </Drawer>
    </Frame>
  );
}
