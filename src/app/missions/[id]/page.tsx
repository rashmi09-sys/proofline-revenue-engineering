"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Empty, EvList, Pill, day, field, lab } from "@/components/ui";
import { Card, Dot, Drawer, Frame, Tabs, Tip } from "@/components/kit";
import { MISSION_STATUS, PERSONAS, type Ev, type Persona } from "@/lib/types";
import { SEGMENTS } from "@/lib/thesis";
import { fit } from "@/lib/scan";
import { U } from "@/lib/sources";
import { uid } from "@/lib/reducer";

const NAME: Record<string, string> = { ecs: "ECS", eks: "EKS", lambda: "Lambda", instance: "EC2 instances", autoscaling: "autoscaling", appautoscaling: "app autoscaling", launch: "launch templates", rds: "Aurora", db: "RDS", elasticache: "ElastiCache", opensearch: "OpenSearch", dynamodb: "DynamoDB", docdb: "DocumentDB", s3: "S3", efs: "EFS", lb: "load balancers", security: "security groups", vpc: "VPC", subnet: "subnets", route53: "Route 53", nat: "NAT", route: "routes", iam: "IAM", secretsmanager: "Secrets Manager", kms: "KMS", ssm: "SSM", acm: "ACM" };
const GROUPS: { id: string; label: string; fams: string[]; risk: RegExp }[] = [
  { id: "compute", label: "Compute", fams: ["ecs", "eks", "lambda", "instance", "autoscaling", "appautoscaling", "launch"], risk: /ECS resources|EKS|node group|autoscal|task start/i },
  { id: "data", label: "Data", fams: ["rds", "db", "elasticache", "opensearch", "dynamodb", "docdb", "s3", "efs"], risk: /Postgres|OpenSearch|Redis|database|Aurora/i },
  { id: "network", label: "Network", fams: ["lb", "security", "vpc", "subnet", "route53", "nat", "route"], risk: /security group|load balancer|ingress/i },
  { id: "identity", label: "Identity and secrets", fams: ["iam", "secretsmanager", "kms", "ssm", "acm"], risk: /IAM|secret|permission|execution role/i },
];
type Panel = { title: string; kicker: string; sections: { label: string; items: Ev[] }[]; list?: { name: string; href: string }[]; note?: string };

export default function MissionPage() {
  const { id } = useParams<{ id: string }>();
  const { ws, mutate, env } = useDb();
  const router = useRouter();
  const [tab, setTab] = useState<"arch" | "committee" | "timeline" | "discovery">("arch");
  const [lens, setLens] = useState<Persona | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [next, setNext] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => { const h = window.location.hash; if (h === "#committee") setTab("committee"); else if (h === "#timeline") setTab("timeline"); else if (h === "#discovery") setTab("discovery"); }, [id]);
  if (!ws) return null;
  const m = ws.missions.find((x) => x.id === id);
  if (!m) return <Empty title="No such mission in this environment">It may exist in the other environment. Switch in the sidebar, or go back to <Link className="text-go underline" href="/missions">missions</Link>.</Empty>;
  const room = ws.rooms.find((r) => r.missionId === m.id);
  const seg = SEGMENTS.find((s) => s.id === m.segment);
  const sc = m.scan;
  const patch = (pt: Record<string, unknown>, ok?: string) => void mutate({ type: "patch", collection: "missions", id: m.id, patch: pt }, ok);
  const sub = (list: string, itemId: string, pt: Record<string, unknown>, ok?: string) => void mutate({ type: "sub.patch", collection: "missions", id: m.id, list, itemId, patch: pt }, ok);
  const who = lens ? m.stakeholders.find((s) => s.persona === lens)! : null;
  const openRoom = async () => {
    if (room) return router.push(`/rooms/${room.id}`);
    const rid = `room-${m.id}`;
    const ok = await mutate({ type: "add", collection: "rooms", item: { id: rid, missionId: m.id, status: "draft", problem: "", repo: m.repo, path: "", scope: "One repository, one environment, one deployment path, two weeks.", participants: "", timeline: "", decisionOwner: "", nextSteps: "", criteria: [], evidence: [], objections: [], blockers: [] } }, "Draft decision room opened");
    if (ok) router.push(`/rooms/${rid}`);
  };
  const fam = (f: string) => sc?.families.find(([k]) => k === f)?.[1] ?? 0;
  const blob = (f: string) => `${m.repoUrl}/blob/${m.headSha}/${f}`;
  const groups = GROUPS.map((g) => {
    const parts = g.fams.map((f) => [fam(f), NAME[f] ?? f] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]);
    const risks = m.risks.filter((r) => g.risk.test(r.text));
    const eks = g.id === "compute" && fam("eks") > 0;
    return { ...g, parts, total: parts.reduce((a, [n]) => a + n, 0), risks, eks, resources: (sc?.resources ?? []).filter((r) => g.fams.includes(r.type.split("_")[1])) };
  });
  const applies = sc?.applies ?? [];
  const verdict = sc ? fit(sc) : null;
  const unknownOpen = m.unknowns.filter((u) => !u.answer.trim()).length;
  const events = [...m.changes.map((c) => ({ at: c.date, kind: "change" as const, c })), ...m.log.map((l) => ({ at: l.at, kind: "log" as const, l }))].sort((a, b) => b.at.localeCompare(a.at));
  const node = "group relative w-full rounded-[8px] border bg-surface p-3 text-left transition-colors duration-150 hover:border-ink/60";

  return (
    <Frame stage={`Mission · ${seg ? seg.name : "no segment"}`} title={m.company} purpose={m.repo ? `${m.repo}${m.headSha ? ` @ ${m.headSha.slice(0, 7)}` : ""}` : "No repository recorded"}
      action={<><select aria-label="Mission status" className={`${field} !w-auto`} value={m.status} onChange={(e) => patch({ status: e.target.value }, "Status updated")}>{MISSION_STATUS.map((s) => <option key={s}>{s}</option>)}</select><Btn kind="primary" onClick={() => void openRoom()}>{room ? "Open decision room" : "Open a decision room"}</Btn></>}>
      <section className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border border-accent/25 bg-add/50 px-4 py-3">
        {verdict && <Tip text={`Rule: ${verdict.why}`} side="bottom"><span tabIndex={0}><Pill tone={verdict.tone}>{verdict.label}</Pill></span></Tip>}<span className="mono text-[10.5px] uppercase tracking-[0.1em] text-go">Recommended next</span>
        <p className="min-w-0 flex-1 basis-[280px] text-[14px] font-medium">{m.nextAction || "Not set"}</p>
        <span className="flex items-center gap-2 text-[12px] text-muted">{m.nextDue ? `due ${m.nextDue}` : "no date"}{!m.nextEvidence.trim() && <Pill tone="risk">no evidence</Pill>}<Btn small onClick={() => setNext(true)}>Edit</Btn></span>
      </section>
      <Tabs label="Mission views" value={tab} onChange={setTab} tabs={[{ id: "arch", label: "Architecture" }, { id: "committee", label: "Buying committee", count: m.stakeholders.filter((s) => s.name).length }, { id: "timeline", label: "Evidence timeline", count: events.length }, { id: "discovery", label: "Discovery", count: unknownOpen }]} />

      {tab === "arch" && (<>
        <Card className="mt-4" title="Deployment topology" action={<><Dot basis={m.basis} /><span>{m.basis === "simulated" ? "simulated account" : sc?.source === "live" ? `read automatically from GitHub · ${sc.scannedAt.slice(0, 10)}` : sc ? `from the repository scan · ${sc.scannedAt.slice(0, 10)}` : "entered by hand · not scanned"}</span>{sc && sc.limits.length > 0 && <Tip text={sc.limits.join(" ")}><span tabIndex={0} className="underline decoration-dotted">limits</span></Tip>}</>}>
          <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_2.2fr]">
            <button className={`${node} border-line`} onClick={() => setPanel({ kicker: "Repository", title: m.repo || m.company, sections: [{ label: "Technical environment", items: m.environment }] })}>
              <span className="mono text-[10px] uppercase tracking-[0.08em] text-muted">Repository</span>
              <span className="mt-1 block font-display text-[22px] font-semibold leading-none">{sc ? sc.tfFiles : "—"}</span><span className="text-[12px] text-muted">Terraform files</span>
              {sc && <span className="mono mt-2 block text-[11px] text-muted">{sc.tfCommits90d} infra commits · 90 days</span>}
            </button>
            <span className="hidden items-center text-muted lg:flex" aria-hidden>→</span>
            <button className={`${node} border-line`} onClick={() => setPanel({ kicker: "Delivery", title: "Release and deployment workflow", sections: [{ label: "Workflow", items: m.workflow }], list: applies.map((w) => ({ name: w.file, href: blob(w.file) })) })}>
              <span className="mono text-[10px] uppercase tracking-[0.08em] text-muted">Delivery</span>
              <span className="mt-1 block font-display text-[22px] font-semibold leading-none">{sc ? applies.length : "—"}</span><span className="text-[12px] text-muted">workflows apply Terraform</span>
              {sc && <span className="mono mt-2 block text-[11px] text-muted">{sc.workflows} workflows found</span>}
            </button>
            <span className="hidden items-center text-muted lg:flex" aria-hidden>→</span>
            <div className="rounded-[8px] border border-dashed border-line bg-page p-2.5">
              <p className="mono mb-2 flex justify-between text-[10px] uppercase tracking-[0.08em] text-muted"><span>AWS, as declared</span><span>click a tile</span></p>
              <div className="grid grid-cols-2 gap-2">
                {groups.map((g) => (
                  <button key={g.id} className={`${node} ${g.risks.length ? "border-risk/50" : "border-line"} ${g.total === 0 ? "opacity-60" : ""}`} onClick={() => setPanel({ kicker: "Declared resources", title: g.label, sections: [...(g.risks.length ? [{ label: "Potential risks (hypotheses)", items: g.risks }] : []), ...(g.eks ? [{ label: "Product limit", items: [{ text: "EKS cluster workloads are not read, so a deploy check on this runtime ends incomplete.", basis: "documented" as const, url: U.loop }] }] : [])], list: g.resources.map((r) => ({ name: `${r.type}.${r.name}`, href: blob(r.file) })), note: g.parts.map(([n, l]) => `${n} ${l}`).join(" · ") || "Nothing declared directly in this repository." })}>
                    <span className="flex items-center justify-between"><span className="text-[12.5px] font-medium">{g.label}</span><span className="flex gap-1">{g.risks.length > 0 && <Tip text={`${g.risks.length} potential risk${g.risks.length > 1 ? "s" : ""}, inferred. No failure is known.`}><span tabIndex={-1} className="h-2 w-2 rounded-full bg-risk" /></Tip>}{g.eks && <Tip text="EKS workloads are not read by Proofline today."><span tabIndex={-1} className="mono rounded-[3px] bg-risk-soft px-1 text-[9px] text-risk">EKS</span></Tip>}</span></span>
                    <span className="font-display text-[20px] font-semibold leading-tight">{g.total || "—"}</span>
                    <span className="block truncate text-[11px] text-muted">{g.parts[0] ? g.parts.map(([, l]) => l).slice(0, 3).join(", ") : "not declared here"}</span>
                  </button>))}
              </div>
              <a href={U.checks} target="_blank" rel="noreferrer noopener" className="mono mt-2 block rounded-[6px] border border-dashed border-risk/40 px-2.5 py-1.5 text-[11px] text-risk hover:bg-risk-soft">Running state: not read. No cloud connection, and environment checks are off for new workspaces.</a>
            </div>
          </div>
        </Card>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {([["Incidents", m.incidents, "none verified"], ["Review tools today", m.tools, "not known"], ["Proposed use case", m.useCase, `${m.useCase.length} points`], ["Risks to adoption", m.adoptionRisks, `${m.adoptionRisks.length} recorded`]] as [string, Ev[], string][]).map(([label, items, short]) => (
            <button key={label} onClick={() => setPanel({ kicker: m.company, title: label, sections: [{ label, items }] })} className="rounded-[8px] border border-line bg-surface px-3 py-2.5 text-left hover:border-ink/50"><span className="mono block text-[10px] uppercase tracking-[0.08em] text-muted">{label}</span><span className="text-[13.5px] font-medium">{short}</span></button>))}
        </div>
      </>)}

      {tab === "committee" && (
        <Card className="mt-4" title="Who has to say yes" action={<span>{m.stakeholders.filter((s) => s.name).length} of 5 identified · nobody has been looked up</span>}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PERSONAS.map((ps) => { const s = m.stakeholders.find((x) => x.persona === ps)!; const qs = m.questions.filter((q) => q.persona === ps); const asked = qs.filter((q) => q.asked).length; return (
              <button key={ps} onClick={() => setLens(ps)} className={`rounded-[10px] border p-3 text-left transition-colors duration-150 hover:border-ink/60 ${s.name ? "border-go/60 bg-add/40" : "border-dashed border-line bg-page"}`}>
                <span className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full font-display text-[15px] font-semibold ${s.name ? "bg-accent text-white" : "border border-dashed border-muted/60 text-muted"}`}>{s.name ? s.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() : "?"}</span>
                <span className="mt-2 block text-center text-[13px] font-medium">{ps}</span>
                <span className="block truncate text-center text-[11.5px] text-muted">{s.name || "not identified"}</span>
                <span className="mt-2 grid grid-cols-3 gap-0.5" aria-label={`${asked} of ${qs.length} questions asked`}>{qs.map((q) => <i key={q.id} className={`h-1 rounded-full ${q.asked ? "bg-go" : "bg-quiet"}`} />)}</span>
              </button>); })}
          </div>
        </Card>)}

      {tab === "timeline" && (
        <Card className="mt-4" title="What happened, newest first" action={<span>tags are patterns, not findings</span>}>
          <form className="no-print mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; void mutate({ type: "sub.add", collection: "missions", id: m.id, list: "log", item: { id: uid("l"), at: new Date().toISOString(), text: note.trim() } }, "Logged").then((ok) => ok && setNote("")); }}>
            <input aria-label="Log entry" className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Log a conversation: what was said, by whom" /><Btn type="submit" disabled={!note.trim()}>Log</Btn>
          </form>
          {events.length === 0 ? <p className="text-[13px] text-muted">Nothing recorded.</p> : (
            <ol className="relative ml-1.5 space-y-3 border-l border-line pl-5">{events.map((e, i) => (
              <li key={i} className="relative"><span className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${e.kind === "log" ? "bg-ink" : "bg-go"}`} />
                {e.kind === "change" ? <><div className="flex flex-wrap items-baseline gap-x-2"><span className="mono text-[11px] text-muted">{day(e.c.date)}</span><a className="text-[13.5px] text-go underline decoration-go/30 underline-offset-2" href={e.c.url} target="_blank" rel="noreferrer noopener">{e.c.title}</a></div><div className="mt-0.5 flex flex-wrap items-center gap-1.5"><span className="mono truncate text-[11px] text-muted">{e.c.file}</span>{e.c.families.map((x) => <Pill key={x}>{x}</Pill>)}</div></>
                  : <div className="text-[13.5px]"><span className="mono mr-2 text-[11px] text-muted">{day(e.l.at)}</span>{e.l.text} <BasisTag basis={env === "demo" ? "simulated" : "customer"}>conversation</BasisTag></div>}
              </li>))}</ol>)}
        </Card>)}

      {tab === "discovery" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card title="Not known yet" action={<span>{unknownOpen} open</span>}>
            <ul className="space-y-3">{m.unknowns.map((u) => (
              <li key={u.id}><label htmlFor={`u-${u.id}`} className="block text-[13px]">{u.question}</label>
                <div className="mt-1 flex items-center gap-2"><input id={`u-${u.id}`} className={field} placeholder="Only what the customer tells you" defaultValue={u.answer} onBlur={(e) => e.target.value !== u.answer && sub("unknowns", u.id, { answer: e.target.value }, "Answer recorded")} />{u.answer.trim() ? <BasisTag basis={env === "demo" ? "simulated" : "customer"} /> : null}</div></li>))}</ul>
          </Card>
          <Card title="Assumptions I am relying on" action={<span>{m.assumptions.filter((a) => a.status === "unvalidated").length} untested</span>}>
            <ul className="space-y-3">{m.assumptions.map((a) => (
              <li key={a.id}><div className="flex items-start gap-2"><p className="min-w-0 flex-1 text-[13px]">{a.text}</p>
                <select aria-label={`Status of: ${a.text}`} className={`${field} !w-[124px] shrink-0 !py-1 text-[12.5px] ${a.status === "confirmed" ? "text-go" : a.status === "refuted" ? "text-risk" : ""}`} value={a.status} onChange={(e) => sub("assumptions", a.id, { status: e.target.value }, "Assumption updated")}><option>unvalidated</option><option>confirmed</option><option>refuted</option></select></div>
                {(a.status !== "unvalidated" || a.note) && <input aria-label={`Note on: ${a.text}`} className={`${field} mt-1`} placeholder="What you learned" defaultValue={a.note} onBlur={(e) => e.target.value !== a.note && sub("assumptions", a.id, { note: e.target.value }, "Note saved")} />}
              </li>))}</ul>
            <form className="no-print mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const el = (e.currentTarget.elements.namedItem("assume") as HTMLInputElement); if (!el.value.trim()) return; void mutate({ type: "sub.add", collection: "missions", id: m.id, list: "assumptions", item: { id: uid("a"), text: el.value.trim(), status: "unvalidated", note: "" } }, "Assumption added"); el.value = ""; }}>
              <input name="assume" aria-label="New assumption" className={field} placeholder="Add an assumption" /><Btn type="submit">Add</Btn>
            </form>
            {room && <p className="mt-3 border-t border-line pt-3 text-[12.5px] text-muted"><Link href={`/rooms/${room.id}`} className="text-go underline underline-offset-2">Decision room</Link> · {room.status} · {room.criteria.filter((c) => c.state === "passed").length}/{room.criteria.length} criteria passed</p>}
          </Card>
        </div>)}

      <Drawer open={Boolean(panel)} onClose={() => setPanel(null)} title={panel?.title ?? ""} kicker={panel?.kicker} wide>
        {panel && (<>
          {panel.note && <p className="mono text-[12px] text-muted">{panel.note}</p>}
          {panel.sections.map((s) => <div key={s.label}><h3 className="mb-1 border-b border-line pb-1 text-[13px]">{s.label}</h3>{s.items.length ? <EvList items={s.items} /> : <p className="text-muted">Nothing recorded.</p>}</div>)}
          {panel.list && panel.list.length > 0 && <div><h3 className="mb-1 border-b border-line pb-1 text-[13px]">Read at {m.headSha.slice(0, 7)}</h3><ul className="mono space-y-1 text-[11.5px]">{panel.list.map((l) => <li key={l.name}><a className="text-go underline decoration-go/30 underline-offset-2" href={l.href} target="_blank" rel="noreferrer noopener">{l.name}</a></li>)}</ul></div>}
        </>)}
      </Drawer>
      <Drawer open={Boolean(who)} onClose={() => setLens(null)} title={lens ?? ""} kicker="Buying committee">
        {who && lens && (<>
          <p><span className="mono block text-[10.5px] uppercase tracking-wide text-muted">What this person judges</span>{who.cares}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><label htmlFor="sn" className={lab}>Name, once verified</label><input id="sn" key={`n${who.id}`} className={field} defaultValue={who.name} onBlur={(e) => e.target.value !== who.name && sub("stakeholders", who.id, { name: e.target.value }, "Contact saved")} /></div>
            <div><label htmlFor="ss" className={lab}>Public source</label><input id="ss" key={`s${who.id}`} className={field} placeholder="https://" defaultValue={who.sourceUrl} onBlur={(e) => e.target.value !== who.sourceUrl && sub("stakeholders", who.id, { sourceUrl: e.target.value }, "Source saved")} /></div>
          </div>
          {!who.name && <p className="text-[12px] text-muted">Not identified. Add a name only with a source you have checked.</p>}
          <div><p className="mono mb-1.5 text-[10.5px] uppercase tracking-wide text-muted">Discovery questions</p>
            <ul className="space-y-2">{m.questions.filter((q) => q.persona === lens).map((q) => <li key={q.id}><label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1 accent-[#0c3b26]" checked={q.asked} onChange={(e) => sub("questions", q.id, { asked: e.target.checked })} /><span className={q.asked ? "text-muted" : ""}>{q.text}</span></label></li>)}</ul></div>
        </>)}
      </Drawer>
      <Drawer open={next} onClose={() => setNext(false)} title="Next action" kicker={m.company}>
        <div><label htmlFor="na" className={lab}>What happens next</label><textarea id="na" rows={3} className={field} defaultValue={m.nextAction} onBlur={(e) => e.target.value !== m.nextAction && patch({ nextAction: e.target.value }, "Next action saved")} /></div>
        <div><label htmlFor="nd" className={lab}>Due</label><input id="nd" type="date" className={field} value={m.nextDue} onChange={(e) => patch({ nextDue: e.target.value }, "Due date saved")} /></div>
        <div><label htmlFor="ne" className={lab}>Evidence that supports doing this</label><textarea id="ne" rows={2} className={field} defaultValue={m.nextEvidence} onBlur={(e) => e.target.value !== m.nextEvidence && patch({ nextEvidence: e.target.value }, "Saved")} /></div>
        {!m.nextEvidence.trim() && <p className="text-[12px] text-risk">A next action with no evidence behind it is a guess.</p>}
        <p className="text-[12.5px] text-muted">{m.thesis}</p>
      </Drawer>
    </Frame>
  );
}
