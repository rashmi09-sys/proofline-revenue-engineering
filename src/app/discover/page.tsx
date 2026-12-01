"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { useCommand } from "@/components/palette";
import { I, type IconName } from "@/components/icons";
import { PROSPECTS, type Prospect } from "@/lib/prospects";
import { fit, type ScanStep } from "@/lib/scan";
import { runScan, signals, stack } from "@/lib/intel";
import { BASIS_LABEL, type Ev, type Mission } from "@/lib/types";
import { U } from "@/lib/sources";

const TONE = { go: "bg-ok", plain: "bg-fg3", risk: "bg-risk" } as const;
const NAME: Record<string, string> = { ecs: "ECS", eks: "EKS", lambda: "Lambda", instance: "EC2", autoscaling: "Auto Scaling", appautoscaling: "App Auto Scaling", rds: "Aurora", db: "RDS", elasticache: "ElastiCache", opensearch: "OpenSearch", dynamodb: "DynamoDB", s3: "S3", efs: "EFS", lb: "Load balancers", security: "Security groups", vpc: "VPC", subnet: "Subnets", route53: "Route 53", iam: "IAM", secretsmanager: "Secrets Manager", kms: "KMS", ssm: "SSM", acm: "ACM" };
const GROUPS: { id: string; label: string; icon: IconName; fams: string[]; risk: RegExp }[] = [
  { id: "compute", label: "Compute", icon: "cpu", fams: ["ecs", "eks", "lambda", "instance", "autoscaling", "appautoscaling"], risk: /ECS resources|EKS|node group|autoscal|task start/i },
  { id: "data", label: "Data", icon: "db", fams: ["rds", "db", "elasticache", "opensearch", "dynamodb", "s3", "efs"], risk: /Postgres|OpenSearch|Redis|database|Aurora/i },
  { id: "network", label: "Network", icon: "net", fams: ["lb", "security", "vpc", "subnet", "route53"], risk: /security group|load balancer|ingress/i },
  { id: "identity", label: "Identity", icon: "key", fams: ["iam", "secretsmanager", "kms", "ssm", "acm"], risk: /IAM|secret|permission|execution role/i },
];
const famOf = (p: Prospect, f: string) => p.awsFamilies.find(([k]) => k === f)?.[1] ?? 0;
const pSignal = (p: Prospect) => (famOf(p, "ecs") && p.workflowsTerraform ? { label: "Likely fit", tone: "go" as const, rank: 0 } : famOf(p, "ecs") ? { label: "ECS, pipeline unclear", tone: "plain" as const, rank: 1 } : famOf(p, "eks") ? { label: "EKS: not read today", tone: "risk" as const, rank: 3 } : { label: "Code review only", tone: "plain" as const, rank: 2 });
const host = (u: string) => { try { const x = new URL(u); return x.pathname.split("/").slice(-1)[0] || x.hostname; } catch { return "source"; } };

function EvItem({ ev }: { ev: Ev }) {
  const dot = ev.basis === "observed" ? "bg-ok" : ev.basis === "inferred" ? "border border-dashed border-warn" : ev.basis === "documented" ? "bg-accentfg" : "bg-fg3";
  const body = <><span className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} /><span className="min-w-0"><span className="block text-[12.5px] leading-snug text-fg">{ev.text}</span><span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg3">{BASIS_LABEL[ev.basis]}{ev.url && <><span>·</span><span className="mono truncate text-accentfg">{host(ev.url)}</span><I.external size={10} /></>}</span></span></>;
  return ev.url ? <a href={ev.url} target="_blank" rel="noreferrer noopener" className="flex gap-2.5 rounded-[6px] px-2 py-1.5 hover:bg-hover">{body}</a> : <div className="flex gap-2.5 px-2 py-1.5">{body}</div>;
}

function Discover() {
  const { ws, db, adopt, env, setEnv, notify } = useDb();
  const cmd = useCommand();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "researched" | "prospects">(params.get("list") === "prospects" ? "prospects" : "all");
  const [tab, setTab] = useState<"fit" | "evidence" | "questions">("fit");
  const [node, setNode] = useState<string | null>(null);
  const [evf, setEvf] = useState<"all" | "observed" | "inferred">("all");
  const [steps, setSteps] = useState<ScanStep[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const cId = params.get("c"), pId = params.get("p");
  useEffect(() => { setNode(null); setTab("fit"); setErr(""); }, [cId, pId]);

  const prospects = useMemo(() => PROSPECTS.filter((p) => !db?.live.missions.some((m) => m.repo.toLowerCase() === p.repo.toLowerCase())).map((p) => ({ p, s: pSignal(p) })).sort((a, b) => a.s.rank - b.s.rank || b.p.tfCommits90d - a.p.tfCommits90d), [db]);
  if (!ws) return null;
  const ql = q.trim().toLowerCase();
  const mList = filter === "prospects" ? [] : ws.missions.filter((m) => `${m.company} ${m.repo}`.toLowerCase().includes(ql));
  const pList = filter === "researched" || env === "demo" ? [] : prospects.filter(({ p }) => `${p.company} ${p.repo}`.toLowerCase().includes(ql));
  const prospect = pId ? prospects.find((x) => x.p.id === pId)?.p : undefined;
  const m: Mission | undefined = prospect ? undefined : ws.missions.find((x) => x.id === cId) ?? (cId || pId ? undefined : ws.missions[0]);
  const picked = Boolean(cId || pId);
  const select = (kind: "c" | "p", id: string) => router.replace(`/discover?${kind}=${id}`, { scroll: false });

  const analyse = async (repo: string) => {
    setErr(""); setSteps([]); setBusy(repo);
    try { const r = await runScan(repo, (s) => setSteps((x) => [...x, s])); adopt(r.db); if (env !== "live") setEnv("live"); await new Promise((res) => setTimeout(res, 500)); notify("ok", r.existing ? "Already researched" : "Profile built from the repository"); router.replace(`/discover?c=${r.id}`, { scroll: false }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };

  const sc = m?.scan, v = sc ? fit(sc) : null;
  const fam = (f: string) => sc?.families.find(([k]) => k === f)?.[1] ?? 0;
  const groups = GROUPS.map((g) => { const parts = g.fams.map((f) => [fam(f), NAME[f] ?? f] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]); return { ...g, parts, total: parts.reduce((a, [n]) => a + n, 0), risks: m ? m.risks.filter((r) => g.risk.test(r.text)) : [], resources: (sc?.resources ?? []).filter((r) => g.fams.includes(r.type.split("_")[1])) }; });
  const g = groups.find((x) => x.id === node);
  const blob = (f: string) => `${m?.repoUrl}/blob/${m?.headSha}/${f}`;
  const evidence: Ev[] = !m ? [] : node === "repo" ? m.environment : node === "delivery" ? m.workflow : g ? [...g.risks, ...(g.id === "compute" && fam("eks") ? [{ text: "EKS cluster workloads are not read, so a deploy check on this runtime ends incomplete.", basis: "documented" as const, url: U.loop }] : []), ...g.resources.slice(0, 14).map((r) => ({ text: `${r.type}.${r.name}`, basis: "observed" as const, url: blob(r.file) }))] : [...m.environment, ...m.workflow, ...m.risks, ...m.useCase];
  const evShown = evidence.filter((e) => evf === "all" || (evf === "observed" ? e.basis === "observed" : e.basis !== "observed"));
  const sig = m ? signals(m) : [];
  const tile = (id: string) => `relative min-w-0 flex-1 rounded-[8px] border px-3 py-2.5 text-left transition-colors duration-100 ${node === id ? "border-accentfg bg-accentsoft" : "border-line hover:border-line2 hover:bg-hover"}`;

  return (
    <div className="flex h-full">
      {/* left: companies */}
      <div className={`${picked ? "hidden lg:flex" : "flex"} w-full shrink-0 flex-col border-r border-line lg:w-[272px]`}>
        <div className="p-2">
          <label className="flex h-8 items-center gap-2 rounded-[6px] border border-line px-2 text-fg2 focus-within:border-line2"><I.search size={13} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter companies" aria-label="Filter companies" className="min-w-0 flex-1 bg-transparent text-[12.5px] text-fg outline-none placeholder:text-fg3" /></label>
          <div role="tablist" aria-label="Show" className="mt-1.5 flex gap-0.5 text-[12px]">{(["all", "researched", "prospects"] as const).map((f) => <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={`h-6 flex-1 rounded-[5px] capitalize ${filter === f ? "bg-active text-fg" : "text-fg3 hover:text-fg"}`}>{f}</button>)}</div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
          {mList.length > 0 && <p className="flex justify-between px-2 pb-1 pt-2 text-[11.5px] text-fg3"><span>Researched</span><span className="num">{mList.length}</span></p>}
          {mList.map((x) => { const xv = x.scan ? fit(x.scan) : null; const on = m?.id === x.id; return <button key={x.id} onClick={() => select("c", x.id)} aria-current={on} className={`flex h-[42px] w-full items-center gap-2.5 rounded-[6px] px-2 text-left ${on ? "bg-active" : "hover:bg-hover"}`}><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${xv ? TONE[xv.tone] : "bg-fg3"}`} title={xv?.label} /><span className="min-w-0 flex-1"><span className="block truncate font-[450]">{x.company}</span><span className="mono block truncate text-[11px] text-fg3">{x.repo || (x.basis === "simulated" ? "simulated account" : "no repository")}</span></span></button>; })}
          {pList.length > 0 && <p className="flex justify-between px-2 pb-1 pt-3 text-[11.5px] text-fg3"><span>Prospects · not analysed</span><span className="num">{pList.length}</span></p>}
          {pList.map(({ p, s }) => { const on = prospect?.id === p.id; return <button key={p.id} onClick={() => select("p", p.id)} aria-current={on} className={`flex h-[42px] w-full items-center gap-2.5 rounded-[6px] px-2 text-left ${on ? "bg-active" : "hover:bg-hover"}`}><span className={`h-1.5 w-1.5 shrink-0 rounded-full border ${s.tone === "go" ? "border-ok" : s.tone === "risk" ? "border-risk" : "border-fg3"}`} title={s.label} /><span className="min-w-0 flex-1"><span className="block truncate text-fg2">{p.company}</span><span className="mono block truncate text-[11px] text-fg3">{p.repo}</span></span></button>; })}
          {mList.length + pList.length === 0 && <p className="px-2 py-6 text-center text-[12.5px] text-fg3">No company matches.</p>}
        </div>
        <button onClick={() => cmd.open("analyse")} className="m-2 flex h-8 items-center justify-center gap-2 rounded-[6px] border border-line text-[12.5px] text-fg2 hover:border-line2 hover:text-fg"><I.plus size={13} />Analyse a repository</button>
      </div>

      {/* center + right */}
      <div className={`${picked ? "flex" : "hidden lg:flex"} min-w-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden`}>
        {prospect && (
          <div className="min-w-0 flex-1 overflow-y-auto p-5 sm:p-7">
            <Link href="/discover" className="mb-3 flex items-center gap-1 text-[12px] text-fg3 lg:hidden"><I.right size={11} className="rotate-180" />Companies</Link>
            <p className="text-[11.5px] text-fg3">Prospect · not analysed · dataset of 29 Nov 2026</p>
            <h1 className="mt-0.5 text-[18px]">{prospect.company}</h1>
            <a href={prospect.repoUrl} target="_blank" rel="noreferrer noopener" className="mono text-[12px] text-accentfg hover:underline">{prospect.repo}</a>
            <dl className="mt-5 grid max-w-[520px] grid-cols-2 gap-x-6 gap-y-3 border-y border-line py-4 sm:grid-cols-4">{([["ECS", famOf(prospect, "ecs")], ["EKS", famOf(prospect, "eks")], ["Terraform files", prospect.tfFiles], ["Infra commits · 90d", prospect.tfCommits90d]] as const).map(([k, n]) => <div key={k}><dt className="text-[11.5px] text-fg3">{k}</dt><dd className="num text-[15px]">{n || "–"}</dd></div>)}</dl>
            <p className="mt-4 max-w-[520px] text-[12.5px] text-fg2">This is a count from an earlier scan. Analysing reads the repository again through GitHub&apos;s public API and builds the full profile. Read-only; nobody is looked up.</p>
            <button disabled={Boolean(busy)} onClick={() => void analyse(prospect.repo)} className="mt-4 flex h-8 items-center gap-2 rounded-[7px] bg-accent px-3 text-[13px] font-medium text-white hover:brightness-110 disabled:opacity-50"><I.bolt size={13} />{busy ? "Analysing…" : "Analyse live"}</button>
            {(busy || err) && <ol className="mt-5 max-w-[520px] space-y-2" aria-live="polite">{steps.map((s) => <li key={s.id} className="rise flex items-start gap-2.5"><span className="mt-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-oksoft text-ok"><I.check size={10} /></span><span><span className="block">{s.label}</span><span className="mono block text-[11.5px] text-fg2">{s.detail}</span></span></li>)}{busy && <li className="flex items-center gap-2.5 text-fg2"><span className="spin h-4 w-4 rounded-full border-[1.5px] border-line2 border-t-accentfg" />{steps.length ? "Reading…" : "Contacting GitHub…"}</li>}{err && <li role="alert" className="rounded-[8px] bg-risk-soft px-3 py-2 text-[12.5px] text-risk">{err}</li>}</ol>}
          </div>)}

        {!prospect && !m && <div className="flex flex-1 items-center justify-center p-8 text-center text-fg3"><div><I.discover size={22} className="mx-auto mb-2" /><p>No company selected in this workspace.</p><button onClick={() => cmd.open("analyse")} className="mt-3 h-8 rounded-[7px] bg-accent px-3 text-[13px] font-medium text-white">Analyse a repository</button></div></div>}

        {m && (<>
          <div className="min-w-0 flex-1 xl:overflow-y-auto">
            <div className="mx-auto max-w-[760px] p-5 sm:p-7">
              <Link href="/discover" className="mb-3 flex items-center gap-1 text-[12px] text-fg3 lg:hidden"><I.right size={11} className="rotate-180" />Companies</Link>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11.5px] text-fg3">{m.basis === "simulated" ? "Simulated account" : sc?.source === "live" ? "Read live from GitHub" : sc ? "From the repository scan" : "Entered by hand"}{sc ? ` · ${sc.scannedAt.slice(0, 10)}` : ""}</p>
                  <h1 className="mt-0.5 text-[18px]">{m.company}</h1>
                  {m.repo && <a href={m.repoUrl} target="_blank" rel="noreferrer noopener" className="mono text-[12px] text-accentfg hover:underline">{m.repo}{m.headSha ? ` @ ${m.headSha.slice(0, 7)}` : ""}</a>}
                </div>
                <div className="flex gap-1.5"><button onClick={() => cmd.act("outreach", m)} className="flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2 text-[12.5px] text-fg2 hover:border-line2 hover:text-fg"><I.mail size={13} />Outreach</button><button onClick={() => cmd.act("evaluation", m)} className="flex h-7 items-center gap-1.5 rounded-[6px] bg-accent px-2.5 text-[12.5px] font-medium text-white hover:brightness-110"><I.target size={13} />{ws.rooms.some((r) => r.missionId === m.id) ? "Open evaluation" : "Create evaluation"}</button></div>
              </div>
              {stack(m).length > 0 && <div className="mt-4 flex flex-wrap gap-1">{stack(m).map((s) => <span key={s} className="rounded-[5px] border border-line px-1.5 py-0.5 text-[11.5px] text-fg2">{s}</span>)}</div>}

              <h2 className="mt-7 flex items-center justify-between text-[12px] font-normal text-fg3"><span>Infrastructure topology</span><span>{node ? <button className="hover:text-fg" onClick={() => setNode(null)}>Clear selection</button> : "Select a node for its evidence"}</span></h2>
              {sc ? (
                <div className="mt-2">
                  <div className="flex items-stretch">
                    <button onClick={() => { setNode("repo"); setTab("evidence"); }} className={tile("repo")}><span className="flex items-center gap-1.5 text-[11.5px] text-fg3"><I.repo size={12} />Repository</span><span className="mt-1 block"><span className="num text-[15px]">{sc.tfFiles}</span><span className="ml-1.5 text-[11.5px] text-fg3">Terraform files</span></span><span className="block text-[11.5px] text-fg3">{sc.tfCommits90d} infrastructure commits · 90 days</span></button>
                    <span className="flex shrink-0 items-center"><span className="h-px w-5 bg-line2" /><I.right size={11} className="-ml-1.5 text-fg3" /></span>
                    <button onClick={() => { setNode("delivery"); setTab("evidence"); }} className={tile("delivery")}><span className="flex items-center gap-1.5 text-[11.5px] text-fg3"><I.branch size={12} />Delivery</span><span className="mt-1 block"><span className="num text-[15px]">{sc.applies.length}</span><span className="ml-1.5 text-[11.5px] text-fg3">of {sc.workflows} workflows apply Terraform</span></span><span className="block truncate text-[11.5px] text-fg3">{sc.applies[0]?.file.split("/").pop() ?? "apply step not visible here"}</span></button>
                  </div>
                  <div className="ml-[25%] h-4 w-px bg-line2" />
                  <div className="rounded-[10px] border border-dashed border-line2 p-2">
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                      {groups.map((x) => { const Ico = I[x.icon]; return <button key={x.id} onClick={() => { setNode(x.id); setTab("evidence"); }} className={`${tile(x.id)} ${x.total === 0 ? "opacity-50" : ""}`}><span className="flex items-center gap-1.5 text-[11.5px] text-fg3"><Ico size={12} />{x.label}{x.risks.length > 0 && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-warn" title={`${x.risks.length} potential risk, inferred`} />}</span><span className="num mt-1 block text-[15px]">{x.total || "–"}</span><span className="block truncate text-[11.5px] text-fg3">{x.parts.slice(0, 2).map(([, l]) => l).join(", ") || "not declared"}</span></button>; })}
                    </div>
                    <a href={U.checks} target="_blank" rel="noreferrer noopener" className="mt-1.5 flex items-center gap-1.5 px-1 text-[11.5px] text-fg3 hover:text-fg"><I.cloud size={12} className="shrink-0" /><span>AWS as declared in code. The running state is not read: environment checks are off for new workspaces.</span><I.external size={10} className="shrink-0" /></a>
                  </div>
                </div>) : <p className="mt-2 rounded-[8px] border border-dashed border-line px-3 py-5 text-center text-[12.5px] text-fg3">{m.basis === "simulated" ? "A simulated account has no repository to read." : "Not scanned. Analyse its repository to draw this."}</p>}

              <h2 className="mt-7 flex items-center justify-between border-b border-line pb-1.5 text-[12px] font-normal text-fg3"><span>Recent engineering changes</span><span className="num">{m.changes.length}</span></h2>
              {m.changes.length === 0 ? <p className="py-3 text-[12.5px] text-fg3">No infrastructure change was read in the last 90 days.</p> : m.changes.map((c, i) => <a key={i} href={c.url} target="_blank" rel="noreferrer noopener" className="group flex h-9 items-center gap-3 rounded-[6px] px-2 hover:bg-hover"><span className="num w-[52px] shrink-0 text-[11.5px] text-fg3">{c.date.slice(5, 10)}</span><span className="min-w-0 flex-1 truncate">{c.title}</span><span className="hidden shrink-0 text-[11.5px] text-fg3 sm:block">{c.families.slice(0, 2).join(" · ")}</span><I.external size={11} className="text-fg3 opacity-0 group-hover:opacity-100" /></a>)}
              {sc && sc.limits.length > 0 && <p className="mt-5 text-[11.5px] text-fg3">Limits of this read: {sc.limits.join(" ")}</p>}
            </div>
          </div>

          <aside className="w-full shrink-0 border-t border-line xl:w-[340px] xl:overflow-y-auto xl:border-l xl:border-t-0" aria-label="Inspector">
            <div role="tablist" aria-label="Inspector" className="sticky top-0 z-10 flex gap-4 border-b border-line bg-panel px-4 text-[12.5px]">{([["fit", "Fit"], ["evidence", `Evidence · ${evidence.length}`], ["questions", "Questions"]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px h-10 border-b ${tab === id ? "border-fg text-fg" : "border-transparent text-fg3 hover:text-fg"}`}>{label}</button>)}</div>
            <div className="fade p-4" key={tab + (node ?? "")}>
              {tab === "fit" && (<>
                {v ? <><p className="flex items-center gap-2 text-[13.5px] font-medium"><span className={`h-2 w-2 rounded-full ${TONE[v.tone]}`} />{v.label}</p><p className="mt-1 text-[12.5px] text-fg2">{v.why}</p><p className="mt-1 text-[11px] text-fg3">A rule over what was read. Not a judgment about the company.</p></> : <p className="text-fg2">No verdict: this account has not been scanned.</p>}
                <h3 className="mb-1 mt-5 text-[12px] font-normal text-fg3">Qualification signals</h3>
                <ul>{sig.map((s) => <li key={s.label} className="flex items-start gap-2.5 border-b border-line py-2 last:border-0" title={s.detail}><span className={`mt-0.5 ${s.state === "yes" ? "text-ok" : s.state === "no" ? "text-fg3" : "text-warn"}`}>{s.state === "yes" ? <I.check size={13} /> : s.state === "no" ? <I.x size={13} /> : <span className="block w-[13px] text-center text-[12px] leading-[13px]">?</span>}</span><span className="min-w-0 flex-1"><span className="block text-[12.5px]">{s.label}</span><span className="block text-[11.5px] text-fg3">{s.detail}</span></span><span className={`shrink-0 text-[11px] ${s.basis === "observed" ? "text-ok" : s.basis === "customer" ? "text-fg" : "text-warn"}`}>{s.basis === "observed" ? "Observed" : s.basis === "customer" ? "Customer" : s.state === "unknown" && /Not researched/.test(s.detail) ? "Not researched" : "Assumption"}</span></li>)}</ul>
                <h3 className="mb-1 mt-5 text-[12px] font-normal text-fg3">Recommended next</h3>
                <p className="text-[12.5px]">{m.nextAction}</p>
                <div className="mt-3 grid grid-cols-2 gap-1.5 text-[12.5px]"><button onClick={() => cmd.act("questions", m)} className="flex h-7 items-center justify-center gap-1.5 rounded-[6px] border border-line text-fg2 hover:border-line2 hover:text-fg"><I.users size={13} />Questions</button><Link href={`/missions/${m.id}`} className="flex h-7 items-center justify-center gap-1.5 rounded-[6px] border border-line text-fg2 hover:border-line2 hover:text-fg"><I.engage size={13} />Engage</Link></div>
              </>)}
              {tab === "evidence" && (<>
                <div className="mb-2 flex items-center justify-between"><p className="text-[12px] text-fg3">{node === "repo" ? "Repository" : node === "delivery" ? "Delivery" : g ? g.label : "Everything read"}</p><div role="tablist" aria-label="Basis" className="flex gap-0.5 text-[11.5px]">{(["all", "observed", "inferred"] as const).map((f) => <button key={f} role="tab" aria-selected={evf === f} onClick={() => setEvf(f)} className={`h-6 rounded-[5px] px-1.5 capitalize ${evf === f ? "bg-active text-fg" : "text-fg3 hover:text-fg"}`}>{f === "inferred" ? "Assumptions" : f}</button>)}</div></div>
                {evShown.length === 0 ? <p className="py-4 text-center text-[12.5px] text-fg3">Nothing of this kind.</p> : <div className="-mx-2">{evShown.map((e, i) => <EvItem key={i} ev={e} />)}</div>}
              </>)}
              {tab === "questions" && (<>
                <p className="mb-2 text-[12px] text-fg3">Written from what is still unknown. Nobody has been contacted.</p>
                <ol className="space-y-0.5">{[...m.unknowns.filter((u) => !u.answer.trim()).map((u) => ({ who: "Open", text: u.question })), ...m.questions.filter((x) => !x.asked).slice(0, 6).map((x) => ({ who: x.persona, text: x.text }))].map((x, i) => <li key={i} className="flex gap-2.5 border-b border-line py-2 last:border-0"><span className="num w-4 shrink-0 text-[11.5px] text-fg3">{i + 1}</span><span><span className="block text-[12.5px]">{x.text}</span><span className="text-[11px] text-fg3">{x.who}</span></span></li>)}</ol>
                <button onClick={() => cmd.act("questions", m)} className="mt-3 flex h-7 w-full items-center justify-center gap-1.5 rounded-[6px] border border-line text-[12.5px] text-fg2 hover:border-line2 hover:text-fg">All questions by role</button>
              </>)}
            </div>
          </aside>
        </>)}
      </div>
    </div>
  );
}
export default function DiscoverPage() { return <Suspense fallback={null}><Discover /></Suspense>; }
