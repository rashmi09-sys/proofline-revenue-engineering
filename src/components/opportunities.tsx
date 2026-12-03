"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import data from "../../data/opportunities.json";
import { PageBar } from "@/components/shell";
import { Logo } from "@/components/account";
import { Side, Tag, sideBtn } from "@/components/board";
import { I } from "@/components/icons";

type Opp = (typeof data.items)[number];
const TIER: Record<string, { label: string; dot: string }> = { A: { label: "Fits today", dot: "bg-ok" }, B: { label: "Code review only", dot: "bg-warn" }, C: { label: "Blocked: EKS", dot: "bg-risk" } };
const Q = ({ n, q, children }: { n: number; q: string; children: React.ReactNode }) => (
  <section className="border-b border-line py-3.5 last:border-0"><h3 className="flex items-baseline gap-2 text-[12px] text-fg3"><span className="num text-accentfg">{n}</span>{q}</h3><div className="mt-1.5 space-y-1.5 leading-relaxed">{children}</div></section>
);
const Chips = ({ xs, arrow }: { xs: string[]; arrow?: boolean }) => <p className="flex flex-wrap items-center gap-1.5">{xs.map((x, i) => <span key={x} className="flex items-center gap-1.5">{arrow && i > 0 && <span className="text-fg3">→</span>}<span className="rounded-[5px] bg-raised px-2 py-0.5 text-[12.5px] ring-1 ring-line">{x}</span></span>)}</p>;
const A = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer noopener" className="text-accentfg hover:underline">{children}</a>;

function Inner({ mode }: { mode: "why" | "convert" }) {
  const router = useRouter();
  const base = mode === "why" ? "/opportunities" : "/convert";
  const id = useSearchParams().get("o");
  const [tier, setTier] = useState<string>("today");
  const list = useMemo(() => data.items.filter((o) => o.group === tier), [tier]);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState("Summary");
  const cur = data.items.find((o) => o.id === id) as Opp | undefined;
  return (
    <div className="flex h-full flex-col">
      <PageBar title={mode === "why" ? "Opportunities" : "Conversion plans"} count={list.length}
        left={<div role="tablist" aria-label="Fit" className="flex gap-1">{[["today", `Compatible today · ${data.items.filter((o) => o.group === "today").length}`], ["future", `Future market · ${data.items.filter((o) => o.group === "future").length}`]].map(([k, l]) => <button key={k} role="tab" aria-selected={tier === k} onClick={() => setTier(k)} className={`h-7 shrink-0 rounded-[6px] px-2.5 text-[12.5px] ${tier === k ? "bg-active text-fg" : "text-fg2 hover:bg-hover"}`}>{l}</button>)}</div>}
        right={<span className="hidden text-[12px] text-fg3 sm:inline">Public sources · {data.builtAt}</span>} />
      <ul className="min-h-0 flex-1 overflow-y-auto pb-24" aria-label="Opportunities">
        {list.map((o, i) => (
          <li key={o.id}><button onClick={() => { setTab("Summary"); router.replace(`${base}?o=${o.id}`); }} aria-label={o.company} className="flex w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left hover:bg-hover sm:px-6">
            <span className="num w-5 shrink-0 text-[12px] text-fg3">{i + 1}</span><Logo name={o.company} repo={o.repo} size={20} />
            <span className="w-[120px] shrink-0 truncate font-[450] sm:w-[150px]">{o.company}</span>
            <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-fg2 sm:w-[150px]"><span className={`h-1.5 w-1.5 rounded-full ${TIER[o.tier].dot}`} /><span className="hidden sm:inline">{TIER[o.tier].label}</span></span>
            <span className="hidden min-w-0 flex-1 truncate text-[12.5px] text-fg2 md:block">{o.group === "future" ? (o.tier === "C" ? "Needs EKS support" : "Needs a runtime other than ECS") : mode === "why" ? o.signal : o.convert.match(/propose ([^)]+\))/)?.[1] ?? ""}</span>
            <span className="ml-auto hidden shrink-0 gap-1.5 lg:flex">{o.facts.reverts > 0 && <Tag>{o.facts.reverts} {o.facts.reverts === 1 ? "revert" : "reverts"}</Tag>}{o.facts.infraCommits > 0 && <Tag>{o.facts.infraCommits} infra {o.facts.infraCommits === 1 ? "commit" : "commits"}</Tag>}</span>
            <I.chevron size={13} className="shrink-0 text-fg3" />
          </button></li>))}
        <li className="px-4 py-3 text-[12px] text-fg3 sm:px-6" title={data.scoreRule}>{tier === "future" ? "Parked until Proofline supports their set-up. " : "Ranked by ECS fit, infrastructure activity and reverts. "}No one has been contacted.</li>
      </ul>
      {cur && (
        <Side title={cur.company} kicker={<><span className={`h-1.5 w-1.5 rounded-full ${TIER[cur.tier].dot}`} />{cur.fit}</>} onClose={() => router.replace(base)}
          actions={<><a className={sideBtn} href={cur.repoUrl} target="_blank" rel="noreferrer noopener"><I.repo size={12} />{cur.repo}</a><a className={sideBtn} href={`/discover?p=${cur.id}`}><I.discover size={12} />Technical profile</a></>}>
          <div role="tablist" aria-label="Sections" className="-mt-1 mb-3 flex gap-1">{(cur.group === "today" ? ["Summary", "Plan", "Outreach", "Evidence"] : ["Summary", "Evidence"]).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-7 rounded-[6px] px-2.5 text-[12.5px] ${tab === t ? "bg-active text-fg" : "text-fg2 hover:bg-hover"}`}>{t}</button>)}</div>
          {tab === "Summary" && <>
            <Q n={1} q="Why they need it"><Chips xs={cur.brief.why} /></Q>
            <Q n={2} q="Why now"><Chips xs={cur.brief.now} /></Q>
            <Q n={3} q="Who decides"><Chips xs={cur.brief.who} /><p className="text-[12px] text-fg3">Roles only. No one is identified yet.</p></Q>
            <Q n={4} q="How we show value"><p>{cur.brief.show}{cur.demoChange && <> <A href={cur.demoChange.url}>The change</A></>}</p></Q>
            <Q n={5} q="How we convert"><Chips xs={cur.brief.convert} arrow /></Q>
            {cur.unlock && <Q n={6} q="What would unlock it"><p>{cur.tier === "C" ? "Proofline reading EKS workloads." : "Environment checks on a runtime other than ECS."}</p></Q>}
          </>}
          {tab === "Plan" && cur.strategy && cur.evalPlan && <>
            <h3 className="text-[12px] text-fg3">Approach</h3><ol className="mt-1.5 list-decimal space-y-1 pl-4 leading-relaxed">{cur.strategy.map((x) => <li key={x}>{x}</li>)}</ol>
            <h3 className="mt-4 text-[12px] text-fg3">Evaluation</h3><ol className="mt-1.5 list-decimal space-y-1 pl-4 leading-relaxed">{cur.evalPlan.map((x) => <li key={x}>{x}</li>)}</ol>
          </>}
          {tab === "Outreach" && cur.outreach && <>
            <p className="flex items-center gap-2 text-[12px] text-warn"><I.alert size={12} />Draft. Not sent.<button className={`${sideBtn} ml-auto !text-fg2`} onClick={() => { void navigator.clipboard?.writeText(`${cur.outreach!.subject}\n\n${cur.outreach!.body}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? "Copied" : "Copy"}</button></p>
            <p className="mt-3 font-medium">{cur.outreach.subject}</p><p className="mt-1.5 whitespace-pre-line leading-relaxed text-fg2">{cur.outreach.body}</p>
          </>}
          {tab === "Evidence" && <>
            <p className="flex flex-wrap gap-x-3 gap-y-1">{cur.evidence.map((e) => <A key={e.url} href={e.url}>{e.label}</A>)}</p>
            <p className="mt-2 text-[12px] text-fg3">Read {cur.facts.logReadAt} at {cur.facts.headSha.slice(0, 9)}.</p>
            <pre className="mono mt-2 overflow-x-auto rounded-[6px] bg-raised p-2.5 text-[11px] leading-relaxed text-fg2">{cur.reproduce}</pre>
            <p className="mt-3 leading-relaxed text-fg2">{cur.why}</p>
          </>}
        </Side>)}
    </div>
  );
}
export function Opportunities({ mode }: { mode: "why" | "convert" }) { return <Suspense><Inner mode={mode} /></Suspense>; }
