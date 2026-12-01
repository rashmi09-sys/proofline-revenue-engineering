"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useDb } from "./db";
import { useCommand } from "./palette";
import { I, type IconName } from "./icons";
import { fit, type ScanStep } from "@/lib/scan";
import { runScan, signals, stack, stageOf } from "@/lib/intel";
import { BASIS_LABEL, type Ev, type Mission } from "@/lib/types";
import type { Prospect } from "@/lib/prospects";
import { U } from "@/lib/sources";

/** Company mark: a quiet monogram, replaced by the organisation's public GitHub avatar once it has loaded. */
export function Logo({ name, repo, size = 20 }: { name: string; repo?: string; size?: number }) {
  const [ok, setOk] = useState(false);
  const owner = repo?.split("/")[0];
  return (
    <span aria-hidden className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-[5px] bg-active font-medium text-fg2" style={{ width: size, height: size, fontSize: size * 0.5 }}>
      {name[0]?.toUpperCase()}
      {owner && <img src={`https://github.com/${owner}.png?size=${size * 2}`} alt="" loading="lazy" onLoad={() => setOk(true)} className={`absolute inset-0 h-full w-full bg-panel object-cover transition-opacity duration-150 ${ok ? "opacity-100" : "opacity-0"}`} />}
    </span>
  );
}
export const FIT_DOT = { go: "bg-ok", plain: "bg-fg3", risk: "bg-risk" } as const;
export const Chip = ({ children, title }: { children: React.ReactNode; title?: string }) => <span title={title} className="inline-flex h-[22px] items-center gap-1.5 rounded-[5px] border border-line px-1.5 text-[11.5px] text-fg2">{children}</span>;

const NAME: Record<string, string> = { ecs: "ECS", eks: "EKS", lambda: "Lambda", instance: "EC2", autoscaling: "Auto Scaling", appautoscaling: "App Auto Scaling", rds: "Aurora", db: "RDS", elasticache: "ElastiCache", opensearch: "OpenSearch", dynamodb: "DynamoDB", s3: "S3", efs: "EFS", lb: "Load balancers", security: "Security groups", vpc: "VPC", subnet: "Subnets", route53: "Route 53", iam: "IAM", secretsmanager: "Secrets Manager", kms: "KMS", ssm: "SSM", acm: "ACM" };
const GROUPS: { id: string; label: string; icon: IconName; fams: string[]; risk: RegExp }[] = [
  { id: "compute", label: "Compute", icon: "cpu", fams: ["ecs", "eks", "lambda", "instance", "autoscaling", "appautoscaling"], risk: /ECS resources|EKS|node group|autoscal|task start/i },
  { id: "data", label: "Data", icon: "db", fams: ["rds", "db", "elasticache", "opensearch", "dynamodb", "s3", "efs"], risk: /Postgres|OpenSearch|Redis|database|Aurora/i },
  { id: "network", label: "Network", icon: "net", fams: ["lb", "security", "vpc", "subnet", "route53"], risk: /security group|load balancer|ingress/i },
  { id: "identity", label: "Identity", icon: "key", fams: ["iam", "secretsmanager", "kms", "ssm", "acm"], risk: /IAM|secret|permission|execution role/i },
];
const host = (u: string) => { try { const x = new URL(u); return x.pathname.split("/").slice(-1)[0] || x.hostname; } catch { return "source"; } };
function EvItem({ ev }: { ev: Ev }) {
  const dot = ev.basis === "observed" ? "bg-ok" : ev.basis === "inferred" ? "border border-dashed border-warn" : ev.basis === "documented" ? "bg-accentfg" : "bg-fg3";
  const body = <><span className={`mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} /><span className="min-w-0"><span className="block text-[13px] leading-snug">{ev.text}</span><span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-fg3">{BASIS_LABEL[ev.basis]}{ev.url && <><span>·</span><span className="mono truncate text-accentfg">{host(ev.url)}</span></>}</span></span></>;
  return ev.url ? <a href={ev.url} target="_blank" rel="noreferrer noopener" className="-mx-2 flex gap-2.5 rounded-[6px] px-2 py-1.5 hover:bg-hover">{body}</a> : <div className="flex gap-2.5 py-1.5">{body}</div>;
}
type Tab = "summary" | "infra" | "changes" | "evidence" | "questions";

/** Everything known about one account, opened on demand. Nothing here is shown on the board. */
export function AccountDrawer({ mission, prospect, onClose }: { mission?: Mission; prospect?: Prospect; onClose: () => void }) {
  const { ws, env, setEnv, adopt, notify } = useDb();
  const cmd = useCommand();
  const [tab, setTab] = useState<Tab>("summary");
  const [node, setNode] = useState<string | null>(null);
  const [steps, setSteps] = useState<ScanStep[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [built, setBuilt] = useState<string | null>(null);
  useEffect(() => { setTab("summary"); setNode(null); setErr(""); setSteps([]); }, [mission?.id, prospect?.id]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector('[aria-label="Command palette"]')) onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  if (!ws) return null;
  const m = mission ?? (built ? ws.missions.find((x) => x.id === built) : undefined);
  const analyse = async () => { if (!prospect) return; setErr(""); setSteps([]); setBusy(true); try { const r = await runScan(prospect.repo, (s) => setSteps((x) => [...x, s])); adopt(r.db); if (env !== "live") setEnv("live"); await new Promise((res) => setTimeout(res, 450)); notify("ok", "Profile built from the repository"); setBuilt(r.id); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };

  const sc = m?.scan, v = sc ? fit(sc) : null;
  const fam = (f: string) => sc?.families.find(([k]) => k === f)?.[1] ?? 0;
  const groups = GROUPS.map((g) => { const parts = g.fams.map((f) => [fam(f), NAME[f] ?? f] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]); return { ...g, parts, total: parts.reduce((a, [n]) => a + n, 0), risks: m ? m.risks.filter((r) => g.risk.test(r.text)) : [], resources: (sc?.resources ?? []).filter((r) => g.fams.includes(r.type.split("_")[1])) }; });
  const g = groups.find((x) => x.id === node);
  const blob = (f: string) => `${m?.repoUrl}/blob/${m?.headSha}/${f}`;
  const evidence: Ev[] = !m ? [] : node === "repo" ? m.environment : node === "delivery" ? m.workflow : g ? [...g.risks, ...(g.id === "compute" && fam("eks") ? [{ text: "EKS cluster workloads are not read, so a deploy check on this runtime ends incomplete.", basis: "documented" as const, url: U.loop }] : []), ...g.resources.slice(0, 14).map((r) => ({ text: `${r.type}.${r.name}`, basis: "observed" as const, url: blob(r.file) }))] : [...m.environment, ...m.workflow, ...m.risks, ...m.useCase];
  const tile = (id: string) => `min-w-0 rounded-[8px] border px-3 py-2.5 text-left transition-colors duration-100 ${node === id ? "border-accentfg bg-accentsoft" : "border-line hover:bg-hover"}`;
  const pick = (id: string) => { setNode(id); setTab("evidence"); };
  const name = m?.company ?? prospect?.company ?? "";
  const repo = m?.repo ?? prospect?.repo ?? "";
  const room = m ? ws.rooms.find((r) => r.missionId === m.id) : undefined;
  const famP = (f: string) => prospect?.awsFamilies.find(([k]) => k === f)?.[1] ?? 0;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={`${name} account`}>
      <button aria-label="Close" tabIndex={-1} className="fade absolute inset-0" style={{ background: "var(--overlay)" }} onClick={onClose} />
      <div className="drawer-in relative flex h-full w-full max-w-[560px] flex-col border-l border-line bg-panel" style={{ boxShadow: "var(--shadow)" }}>
        <div className="flex shrink-0 items-center gap-3 px-5 pb-3 pt-4">
          <Logo name={name} repo={repo} size={28} />
          <div className="min-w-0 flex-1"><h2 className="truncate text-[15px] font-medium">{name}</h2>{repo && <a href={`https://github.com/${repo}`} target="_blank" rel="noreferrer noopener" className="mono block truncate text-[11.5px] text-fg3 hover:text-accentfg">{repo}{m?.headSha ? ` @ ${m.headSha.slice(0, 7)}` : ""}</a>}</div>
          <button onClick={onClose} aria-label="Close" className="flex h-7 w-7 items-center justify-center rounded-[6px] text-fg3 hover:bg-hover hover:text-fg"><I.x /></button>
        </div>

        {!m && prospect && (
          <div className="flex-1 overflow-y-auto px-5 pb-6">
            <div className="flex flex-wrap gap-1.5"><Chip><span className="h-1.5 w-1.5 rounded-full border border-fg3" />Not analysed</Chip>{famP("ecs") > 0 && <Chip><I.box size={12} />ECS · {famP("ecs")}</Chip>}{famP("eks") > 0 && <Chip><I.hex size={12} />EKS · {famP("eks")}</Chip>}<Chip><I.layers size={12} />Terraform · {prospect.tfFiles}</Chip></div>
            <button disabled={busy} onClick={() => void analyse()} className="mt-5 flex h-8 items-center gap-2 rounded-[7px] bg-accent px-3 text-[13px] font-medium text-white hover:brightness-110 disabled:opacity-60">{busy ? <span className="spin h-3 w-3 rounded-full border-[1.5px] border-white/40 border-t-white" /> : <I.bolt size={13} />}{busy ? "Analysing" : "Analyse live"}</button>
            <ol className="mt-5 space-y-2.5" aria-live="polite">{steps.map((s) => <li key={s.id} className="rise flex items-start gap-2.5"><span className="mt-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-oksoft text-ok"><I.check size={10} /></span><span><span className="block">{s.label}</span><span className="mono block text-[11.5px] text-fg3">{s.detail}</span></span></li>)}{busy && <li className="flex items-center gap-2.5 text-fg3"><span className="spin h-4 w-4 rounded-full border-[1.5px] border-line2 border-t-accentfg" />{steps.length ? "Reading" : "Contacting GitHub"}</li>}{err && <li role="alert" className="rounded-[8px] bg-risk-soft px-3 py-2 text-[12.5px] text-risk">{err}</li>}</ol>
            {!busy && !steps.length && <p className="mt-5 text-[12px] text-fg3">Counts from the 29 Nov dataset. Analysing reads the repository again, read-only.</p>}
          </div>)}

        {m && (<>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 px-5">
            {v && <Chip title={v.why}><span className={`h-1.5 w-1.5 rounded-full ${FIT_DOT[v.tone]}`} />{v.label}</Chip>}<Chip>{stageOf(m, ws)}</Chip>{m.status === "parked" && <Chip><I.pause size={11} />Parked</Chip>}{m.basis === "simulated" && <Chip>Simulated</Chip>}
            <span className="ml-auto flex gap-1"><button onClick={() => cmd.act("outreach", m)} title="Prepare outreach" className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-line text-fg2 hover:bg-hover hover:text-fg"><I.mail size={13} /></button><button onClick={() => cmd.act("questions", m)} title="Discovery questions" className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-line text-fg2 hover:bg-hover hover:text-fg"><I.users size={13} /></button><button onClick={() => cmd.act("evaluation", m)} className="flex h-7 items-center gap-1.5 rounded-[6px] bg-accent px-2.5 text-[12.5px] font-medium text-white hover:brightness-110"><I.target size={13} />{room ? "Evaluation" : "Create evaluation"}</button></span>
          </div>
          <div role="tablist" aria-label="Account" className="mt-4 flex shrink-0 gap-4 border-b border-line px-5 text-[12.5px]">{([["summary", "Summary"], ["infra", "Infrastructure"], ["changes", `Changes${m.changes.length ? ` ${m.changes.length}` : ""}`], ["evidence", "Evidence"], ["questions", "Questions"]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px h-9 border-b ${tab === id ? "border-fg text-fg" : "border-transparent text-fg3 hover:text-fg"}`}>{label}</button>)}</div>
          <div className="fade flex-1 overflow-y-auto px-5 py-4" key={tab + (node ?? "")}>
            {tab === "summary" && (<>
              <p className="text-[11.5px] text-fg3">Next</p><p className="mt-0.5 text-[13.5px]">{m.nextAction}</p>
              {v && <><p className="mt-5 text-[11.5px] text-fg3">Product fit</p><p className="mt-0.5 text-[13px] text-fg2">{v.why}</p></>}
              <p className="mb-1 mt-5 text-[11.5px] text-fg3">Qualification signals</p>
              <ul>{signals(m).map((s) => <li key={s.label} title={s.detail} className="flex h-8 items-center gap-2.5 border-b border-line last:border-0"><span className={s.state === "yes" ? "text-ok" : s.state === "no" ? "text-fg3" : "text-warn"}>{s.state === "yes" ? <I.check size={13} /> : s.state === "no" ? <I.x size={13} /> : <span className="block w-[13px] text-center text-[12px]">?</span>}</span><span className="min-w-0 flex-1 truncate text-[13px]">{s.label}</span><span className="shrink-0 text-[11.5px] text-fg3">{s.basis === "observed" ? "Observed" : s.basis === "customer" ? "Customer" : /Not researched/.test(s.detail) ? "Not researched" : "Assumption"}</span></li>)}</ul>
              {stack(m).length > 0 && <><p className="mb-1.5 mt-5 text-[11.5px] text-fg3">Stack</p><div className="flex flex-wrap gap-1">{stack(m).map((s) => <Chip key={s}>{s}</Chip>)}</div></>}
              <Link href={`/missions/${m.id}`} className="mt-6 inline-flex items-center gap-1 text-[12.5px] text-fg3 hover:text-fg">Full workspace: committee, discovery, log<I.right size={11} /></Link>
            </>)}
            {tab === "infra" && (sc ? (<>
              <div className="grid grid-cols-2 gap-2"><button onClick={() => pick("repo")} className={tile("repo")}><span className="flex items-center gap-1.5 text-[11.5px] text-fg3"><I.repo size={12} />Repository</span><span className="num mt-1 block text-[15px]">{sc.tfFiles}</span><span className="block text-[11.5px] text-fg3">Terraform files</span></button><button onClick={() => pick("delivery")} className={tile("delivery")}><span className="flex items-center gap-1.5 text-[11.5px] text-fg3"><I.branch size={12} />Delivery</span><span className="num mt-1 block text-[15px]">{sc.applies.length}<span className="text-fg3"> / {sc.workflows}</span></span><span className="block text-[11.5px] text-fg3">workflows apply Terraform</span></button></div>
              <div className="mx-auto h-3 w-px bg-line2" />
              <div className="grid grid-cols-2 gap-2 rounded-[10px] border border-dashed border-line2 p-2">{groups.map((x) => { const Ico = I[x.icon]; return <button key={x.id} onClick={() => pick(x.id)} className={`${tile(x.id)} ${x.total === 0 ? "opacity-50" : ""}`}><span className="flex items-center gap-1.5 text-[11.5px] text-fg3"><Ico size={12} />{x.label}{x.risks.length > 0 && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-warn" title="Potential risk, inferred" />}</span><span className="num mt-1 block text-[15px]">{x.total || "–"}</span><span className="block truncate text-[11.5px] text-fg3">{x.parts.slice(0, 2).map(([, l]) => l).join(", ") || "not declared"}</span></button>; })}</div>
              <a href={U.checks} target="_blank" rel="noreferrer noopener" className="mt-3 flex items-center gap-1.5 text-[11.5px] text-fg3 hover:text-fg"><I.cloud size={12} />Declared in code. The running state is not read.<I.external size={10} /></a>
              {sc.limits.length > 0 && <p className="mt-3 text-[11.5px] text-fg3" title={sc.limits.join(" ")}>This read has limits. Hover for details.</p>}
            </>) : <p className="text-fg3">{m.basis === "simulated" ? "A simulated account has no repository to read." : "Not scanned."}</p>)}
            {tab === "changes" && (m.changes.length === 0 ? <p className="text-fg3">No infrastructure change was read in the last 90 days.</p> : m.changes.map((c, i) => <a key={i} href={c.url} target="_blank" rel="noreferrer noopener" className="-mx-2 flex h-9 items-center gap-3 rounded-[6px] px-2 hover:bg-hover"><span className="num w-[44px] shrink-0 text-[11.5px] text-fg3">{c.date.slice(5, 10)}</span><span className="min-w-0 flex-1 truncate">{c.title}</span></a>))}
            {tab === "evidence" && (<>{node && <button onClick={() => setNode(null)} className="mb-2 flex items-center gap-1 text-[12px] text-fg3 hover:text-fg"><I.x size={11} />{node === "repo" ? "Repository" : node === "delivery" ? "Delivery" : g?.label} · show everything</button>}{evidence.length === 0 ? <p className="text-fg3">Nothing recorded.</p> : evidence.map((e, i) => <EvItem key={i} ev={e} />)}</>)}
            {tab === "questions" && (<><ol>{[...m.unknowns.filter((u) => !u.answer.trim()).map((u) => ({ who: "Open", text: u.question })), ...m.questions.filter((x) => !x.asked).slice(0, 6).map((x) => ({ who: x.persona, text: x.text }))].map((x, i) => <li key={i} className="flex gap-2.5 border-b border-line py-2 last:border-0"><span className="num w-4 shrink-0 text-[11.5px] text-fg3">{i + 1}</span><span><span className="block text-[13px]">{x.text}</span><span className="text-[11.5px] text-fg3">{x.who}</span></span></li>)}</ol><button onClick={() => cmd.act("questions", m)} className="mt-3 h-7 rounded-[6px] border border-line px-2.5 text-[12.5px] text-fg2 hover:bg-hover hover:text-fg">All questions by role</button></>)}
          </div>
        </>)}
      </div>
    </div>
  );
}
