"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { useCommand } from "@/components/palette";
import { PageBar } from "@/components/shell";
import { AccountDrawer, FIT_DOT, Logo } from "@/components/account";
import { I, type IconName } from "@/components/icons";
import { PROSPECTS, type Prospect } from "@/lib/prospects";
import { fit } from "@/lib/scan";
import { tech } from "@/lib/intel";
import type { Mission } from "@/lib/types";

const famOf = (p: Prospect, f: string) => p.awsFamilies.find(([k]) => k === f)?.[1] ?? 0;
const pFit = (p: Prospect) => (famOf(p, "ecs") && p.workflowsTerraform ? { label: "Likely fit", tone: "go" as const, rank: 0 } : famOf(p, "ecs") ? { label: "ECS, pipeline unclear", tone: "plain" as const, rank: 1 } : famOf(p, "eks") ? { label: "EKS: not read today", tone: "risk" as const, rank: 3 } : { label: "Code review only", tone: "plain" as const, rank: 2 });
const pTech = (p: Prospect) => [p.tfFiles ? { icon: "layers", label: `Terraform, ${p.tfFiles} files` } : null, p.workflowsTerraform ? { icon: "branch", label: `${p.workflowsTerraform} workflows run Terraform` } : null, famOf(p, "ecs") ? { icon: "box", label: `AWS ECS, ${famOf(p, "ecs")} resources` } : null, famOf(p, "eks") ? { icon: "hex", label: `AWS EKS, ${famOf(p, "eks")} resources` } : null, famOf(p, "rds") + famOf(p, "db") ? { icon: "db", label: "Managed databases" } : null].filter((x): x is { icon: string; label: string } => Boolean(x));
type Rec = { id: string; kind: "c" | "p"; name: string; repo: string; group: string; tech: { icon: string; label: string }[]; fit: { label: string; tone: "go" | "plain" | "risk" } | null; action: { label: string; run: () => void } | null; m?: Mission; p?: Prospect };

function Discover() {
  const { ws, db, env } = useDb();
  const cmd = useCommand();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [pop, setPop] = useState(false);
  const [show, setShow] = useState<"all" | "researched" | "new">(params.get("list") === "prospects" ? "new" : "all");
  const [fitOnly, setFitOnly] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setPop(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  const open = (kind: "c" | "p" | null, id = "") => router.replace(kind ? `/discover?${kind}=${id}` : "/discover", { scroll: false });

  const recs: Rec[] = useMemo(() => {
    if (!ws) return [];
    const out: Rec[] = ws.missions.map((m) => { const v = m.scan ? fit(m.scan) : null; const room = ws.rooms.find((r) => r.missionId === m.id);
      const action = room ? { label: "Open evaluation", run: () => cmd.act("evaluation", m) } : !v ? null : v.tone === "go" ? { label: "Create evaluation", run: () => cmd.act("evaluation", m) } : v.tone === "risk" ? null : { label: "Prepare outreach", run: () => cmd.act("outreach", m) };
      return { id: m.id, kind: "c", name: m.company, repo: m.repo, group: "Researched", tech: tech(m), fit: v, action, m }; });
    if (env === "live") for (const p of PROSPECTS.filter((p) => !db?.live.missions.some((m) => m.repo.toLowerCase() === p.repo.toLowerCase())).sort((a, b) => pFit(a).rank - pFit(b).rank || b.tfCommits90d - a.tfCommits90d))
      out.push({ id: p.id, kind: "p", name: p.company, repo: p.repo, group: "Not analysed", tech: pTech(p), fit: pFit(p), action: { label: "Analyse", run: () => open("p", p.id) }, p });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws, db, env]);
  if (!ws) return null;
  const ql = q.trim().toLowerCase();
  const shown = recs.filter((r) => (show === "all" || (show === "researched" ? r.kind === "c" : r.kind === "p")) && (!fitOnly || r.fit?.tone === "go") && `${r.name} ${r.repo}`.toLowerCase().includes(ql));
  const filtered = (show !== "all" ? 1 : 0) + (fitOnly ? 1 : 0);
  const active = recs.find((r) => (params.get("c") && r.kind === "c" && r.id === params.get("c")) || (params.get("p") && r.kind === "p" && r.id === params.get("p")));
  const built = !active && params.get("c") ? ws.missions.find((m) => m.id === params.get("c")) : undefined;
  let group = "";

  return (
    <div className="flex h-full flex-col" onClick={() => pop && setPop(false)}>
      <PageBar title="Discover" count={shown.length}
        left={<><span className="relative ml-1"><button onClick={(e) => { e.stopPropagation(); setPop((p) => !p); }} aria-haspopup="menu" className={`flex h-7 items-center gap-1.5 rounded-[6px] border border-dashed px-2 text-[12.5px] ${filtered ? "border-accent/60 text-accentfg" : "border-line2 text-fg3 hover:text-fg"}`}><I.plus size={11} />Filter{filtered ? ` · ${filtered}` : ""}</button>
          {pop && <div role="menu" onClick={(e) => e.stopPropagation()} className="pop absolute left-0 top-9 z-30 w-[210px] rounded-[9px] bg-raised p-1 text-[12.5px]" style={{ boxShadow: "var(--shadow)" }}>{([["all", "All companies"], ["researched", "Researched"], ["new", "Not analysed"]] as const).map(([id, l]) => <button key={id} role="menuitemradio" aria-checked={show === id} onClick={() => setShow(id)} className="flex h-7 w-full items-center justify-between rounded-[6px] px-2 text-left text-fg2 hover:bg-hover hover:text-fg">{l}{show === id && <I.check size={12} className="text-accentfg" />}</button>)}<div className="my-1 h-px bg-line" /><label className="flex h-7 cursor-pointer items-center gap-2 rounded-[6px] px-2 hover:bg-hover"><input type="checkbox" className="accent-[#5e6ad2]" checked={fitOnly} onChange={() => setFitOnly((f) => !f)} />Fits today only</label></div>}</span>
          <label className="ml-1 hidden h-7 items-center gap-1.5 rounded-[6px] px-2 text-fg3 focus-within:bg-hover sm:flex"><I.search size={13} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a company" aria-label="Find a company" className="w-[150px] bg-transparent text-[12.5px] text-fg outline-none placeholder:text-fg3" /></label></>}
        right={<button onClick={() => cmd.open("analyse")} aria-label="Analyse a repository" title="Analyse a repository" className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-accent text-white hover:brightness-110"><I.plus size={14} /></button>} />

      <div className="min-h-0 flex-1 overflow-y-auto pb-16" role="list" aria-label="Companies">
        {shown.length === 0 && <p className="py-20 text-center text-fg3">No company matches.</p>}
        {shown.map((r) => { const head = r.group !== group; group = r.group; return (
          <div key={r.kind + r.id}>
            {head && <div className="sticky top-0 z-10 flex h-9 items-center gap-2 border-b border-line bg-bg px-3 sm:px-5"><span className={`h-2 w-2 rounded-full ${r.group === "Researched" ? "bg-accentfg" : "border border-dashed border-fg3"}`} /><h2 className="text-[13px] font-medium">{r.group}</h2><span className="num text-[12.5px] text-fg3">{shown.filter((x) => x.group === r.group).length}</span></div>}
            <div role="listitem" tabIndex={0} onClick={() => open(r.kind, r.id)} onKeyDown={(e) => e.key === "Enter" && open(r.kind, r.id)} className="group flex h-11 cursor-pointer items-center gap-3 border-b border-line px-3 hover:bg-hover sm:px-5">
              <Logo name={r.name} repo={r.repo} size={20} />
              <span className={`w-[150px] shrink-0 truncate font-[450] sm:w-[190px] ${r.kind === "p" ? "text-fg2" : ""}`}>{r.name}</span>
              <span className="hidden w-[120px] shrink-0 items-center gap-2 text-fg3 md:flex">{r.tech.slice(0, 5).map((t) => { const Ico = I[t.icon as IconName]; return <span key={t.label} title={t.label}><Ico size={14} /></span>; })}</span>
              <span className="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-fg2">{r.fit && <><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${r.kind === "p" ? `border ${r.fit.tone === "go" ? "border-ok" : r.fit.tone === "risk" ? "border-risk" : "border-fg3"}` : FIT_DOT[r.fit.tone]}`} /><span className="truncate">{r.fit.label}</span></>}</span>
              {r.action ? <button onClick={(e) => { e.stopPropagation(); r.action!.run(); }} className={`hidden h-7 shrink-0 items-center rounded-[6px] border border-line px-2.5 text-[12.5px] text-fg2 hover:border-line2 hover:text-fg sm:flex ${r.kind === "p" ? "opacity-0 focus:opacity-100 group-hover:opacity-100 group-focus:opacity-100" : ""}`}>{r.action.label}</button> : <span className="hidden w-[60px] shrink-0 text-right text-[12.5px] text-fg3 sm:block">Hold</span>}
            </div>
          </div>); })}
      </div>
      {(active || built) && <AccountDrawer mission={active?.m ?? built} prospect={active?.p} onClose={() => open(null)} />}
    </div>
  );
}
export default function DiscoverPage() { return <Suspense fallback={null}><Discover /></Suspense>; }
