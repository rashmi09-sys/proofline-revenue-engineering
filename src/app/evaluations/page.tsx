"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Button, Chip, Empty, ErrorBox, Ext, Notice, PageHeader, Panel, Tag, fieldCls, labelCls, shortDate, usd } from "@/components/ui";
import { ADAPTER_LABEL, analysePatch, defaultCriteria, impactEstimate, readinessScore } from "@/lib/adapter";
import { FIXTURE_REPO } from "@/lib/fixture";
import { PROSPECTS, prospectById } from "@/lib/prospects";
import { evaluationReport } from "@/lib/report";
import type { Evaluation, Finding, InspectedChange } from "@/lib/types";
import type { InspectResult } from "@/lib/github";

const STATUS: Record<Evaluation["status"], string> = { planned: "Planned", running: "Running", review: "In review", converted: "Converted to paid", stalled: "Stalled" };
const SOURCE: Record<Evaluation["source"], string> = { "github-live": "GitHub API, live", "recorded-snapshot": "Recorded snapshot", "controlled-fixture": "Controlled fixture (synthetic)" };
const READY: [keyof Evaluation["readiness"], string][] = [["champion", "Technical champion named"], ["envConnected", "AWS environment connected"], ["buyerBriefed", "Buyer has seen the result"], ["pricingShared", "Price shared"]];

function DiffBlock({ text }: { text: string }) {
  return (
    <pre className="overflow-x-auto rounded-[6px] border border-line bg-page p-2.5 font-mono text-[11.5px] leading-[1.55]">
      {text.split("\n").map((l, i) => (
        <div key={i} className={l.startsWith("+") ? "text-accent-2" : l.startsWith("-") ? "text-risk" : l.startsWith("diff") ? "mt-1 font-medium text-ink first:mt-0" : "text-muted"}>{l || " "}</div>
      ))}
    </pre>
  );
}

function Engine() {
  const { db, mutate, demoMode, env } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const [repo, setRepo] = useState(params.get("repo") ?? "");
  const accountId = params.get("account");
  const [state, setState] = useState<"idle" | "loading" | "error" | "done">("idle");
  const [error, setError] = useState<{ message: string; resetAt?: string } | null>(null);
  const [result, setResult] = useState<InspectResult | null>(null);
  const [picked, setPicked] = useState<InspectedChange | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [copied, setCopied] = useState(false);
  const openId = params.get("ev");
  const statusFilter = params.get("status");

  const inspect = async (value: string) => {
    if (!value.trim()) { setError({ message: "Enter a repository to inspect." }); setState("error"); return; }
    setState("loading"); setError(null); setResult(null); setPicked(null);
    try {
      const res = await fetch("/api/github/inspect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: value, demoMode }) });
      const data = await res.json();
      if (!res.ok) { setError({ message: data.error ?? `Server answered ${res.status}`, resetAt: data.resetAt }); setState("error"); return; }
      setResult(data); setState("done");
    } catch (e) { setError({ message: `Could not reach the server: ${(e as Error).message}` }); setState("error"); }
  };
  useEffect(() => { const r = params.get("repo"); if (r) void inspect(r); /* run once for deep links */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!db) return null;
  const choose = (c: InspectedChange) => { setPicked(c); setFindings(analysePatch(c.patch)); };
  const create = async () => {
    if (!result || !picked) return;
    const at = new Date().toISOString();
    const ev: Evaluation = { id: `ev_${Date.now().toString(36)}`, accountId: accountId ?? PROSPECTS.find((p) => p.repo === result.repo)?.id ?? null, repo: result.repo, source: result.source, adapter: "local-demo", createdAt: at, change: picked, findings, criteria: defaultCriteria(findings), impact: { deploysPerWeek: 20, failureRatePct: 3, hoursPerIncident: 3, costPerHour: 300 }, status: "planned", readiness: { champion: false, envConnected: false, buyerBriefed: false, pricingShared: false } };
    if (await mutate({ type: "evaluation.create", evaluation: ev }, "Evaluation plan saved")) router.replace(`/evaluations?ev=${ev.id}`, { scroll: false });
  };

  const list = db.evaluations.filter((e) => statusFilter === "active" ? ["planned", "running", "review"].includes(e.status) : statusFilter === "finished" ? ["converted", "stalled"].includes(e.status) : true);
  const open = db.evaluations.find((e) => e.id === openId) ?? null;
  const nameOf = (e: Evaluation) => (e.accountId ? prospectById(e.accountId)?.company ?? db.deals.find((d) => d.id === e.accountId)?.name : null) ?? e.repo;

  return (
    <>
      <PageHeader title="Technical evaluation engine" lede="Start from a real infrastructure change in the prospect's own repository, turn it into the questions an evaluation should answer, agree success criteria, and track the evaluation to a buying decision." />
      <Notice><strong className="font-medium text-ink">{ADAPTER_LABEL}</strong> Proofline has a public API with scoped tokens, but this build has no token{env?.proofline ? " (one is now configured)" : ""}, and requesting a real review would spend a customer&apos;s credits. So this page reads diffs and asks questions; it never claims a Proofline finding.</Notice>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Panel title="1. Inspect a repository" aside={<span>{demoMode ? "Demo mode: recorded snapshots" : "Live GitHub API"}</span>}>
            <form className="flex flex-wrap items-end gap-2 px-4 py-3" onSubmit={(e) => { e.preventDefault(); void inspect(repo); }}>
              <div className="min-w-[220px] flex-1"><label htmlFor="repo" className={labelCls}>Public GitHub repository</label><input id="repo" className={`${fieldCls} font-mono`} value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/name or https://github.com/owner/name" /></div>
              <Button type="submit" variant="primary" disabled={state === "loading"}>{state === "loading" ? "Reading…" : "Inspect"}</Button>
              <Button onClick={() => { setRepo(FIXTURE_REPO); void inspect(FIXTURE_REPO); }}>Use controlled demo repository</Button>
            </form>
            <div className="border-t border-line px-4 py-3">
              {state === "idle" && <p className="text-[13px] text-muted">Enter a repository, or pick one from <Link href="/discovery" className="text-accent-2 underline underline-offset-2">account discovery</Link>. The controlled repository is synthetic and safe to demonstrate on.</p>}
              {state === "loading" && <div className="space-y-2" aria-busy="true"><div className="skeleton h-10" /><div className="skeleton h-10" /><div className="skeleton h-10" /></div>}
              {state === "error" && error && <ErrorBox title="Could not inspect this repository" onRetry={() => void inspect(repo)}>{error.message}{error.resetAt ? ` The limit resets at ${new Date(error.resetAt).toLocaleTimeString()}.` : ""}</ErrorBox>}
              {state === "done" && result && (
                <>
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px]"><span className="font-mono">{result.repo}</span><Tag kind={result.source === "controlled-fixture" ? "simulated" : "observed"}>{SOURCE[result.source]}</Tag>{result.observedAt && <span className="text-muted">read {result.observedAt}</span>}</div>
                  {result.notice && <div className="mb-2"><Notice>{result.notice}</Notice></div>}
                  {result.changes.length === 0 ? <Empty title="No infrastructure changes found">None of the recent pull requests touched Terraform, workflows, Dockerfiles or deployment directories.</Empty> : (
                    <ul className="divide-y divide-line rounded-[8px] border border-line">
                      {result.changes.map((c) => (
                        <li key={c.ref + c.date}>
                          <button onClick={() => choose(c)} aria-pressed={picked === c} className={`w-full px-3 py-2 text-left transition-colors duration-150 hover:bg-page ${picked === c ? "bg-accent/5 shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}>
                            <div className="flex items-baseline justify-between gap-3"><span className="text-[13px]"><span className="font-mono text-[12px] text-muted">{c.ref}</span> {c.title}</span><span className="num shrink-0 font-mono text-[11px] text-muted">{shortDate(c.date)}</span></div>
                            <div className="truncate font-mono text-[11px] text-muted">{c.files.slice(0, 3).join("  ")}</div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </Panel>

          {picked && (
            <Panel title="2. What this change raises" aside={<Tag kind="inferred" />}>
              <div className="space-y-3 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-medium">{picked.ref} {picked.title}</span>{picked.url && <Ext href={picked.url}>Open on GitHub</Ext>}</div>
                {picked.patch ? <DiffBlock text={picked.patch} /> : <p className="text-[13px] text-muted">No diff text was recorded for this change.</p>}
                {findings.length === 0 ? <Empty title="No questions from this diff">The local adapter matched nothing. That says nothing about the change; choose another, or take this one into a real evaluation.</Empty> : (
                  <ul className="space-y-2">
                    {findings.map((f) => (
                      <li key={f.id} className="rounded-[8px] border border-line p-3">
                        <div className="flex flex-wrap items-center gap-2"><Chip tone="risk">{f.failureType}</Chip><span className="font-mono text-[11.5px] text-muted">{f.file}</span></div>
                        <p className="mt-1.5 text-[13.5px]">{f.hypothesis}</p>
                        <p className="mt-1 text-[12.5px] text-muted"><span className="text-ink">To verify against the environment:</span> {f.toVerify}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap items-center gap-3"><Button variant="primary" onClick={() => void create()}>3. Save as evaluation plan</Button><span className="text-[12px] text-muted">Creates success criteria from these questions.</span></div>
              </div>
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <Panel title="Evaluations" aside={<>{statusFilter && <Link href="/evaluations" className="text-accent-2 underline underline-offset-2">Show all</Link>}<span>{list.length}</span></>}>
            {list.length === 0 ? <Empty title="No evaluations here yet">Inspect a repository and save a plan to start one.</Empty> : (
              <ul className="divide-y divide-line">
                {list.map((e) => (
                  <li key={e.id}>
                    <button onClick={() => router.replace(`/evaluations?ev=${e.id}${statusFilter ? `&status=${statusFilter}` : ""}`, { scroll: false })} className={`grid w-full grid-cols-[1fr_auto] gap-x-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-page ${open?.id === e.id ? "bg-accent/5 shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}>
                      <span className="min-w-0"><span className="block truncate text-[13.5px] font-medium">{nameOf(e)}</span><span className="block truncate font-mono text-[11px] text-muted">{e.repo} · {e.change?.ref}</span></span>
                      <span className="text-right"><Chip tone={e.status === "converted" ? "good" : e.status === "stalled" ? "risk" : "plain"}>{STATUS[e.status]}</Chip><span className="num mt-0.5 block font-mono text-[11px] text-muted">ready {readinessScore(e)}%</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {open && (() => {
            const imp = impactEstimate(open.impact);
            const report = evaluationReport(open, nameOf(open));
            const setImpact = (k: keyof Evaluation["impact"], v: string) => void mutate({ type: "evaluation.update", id: open.id, patch: { impact: { ...open.impact, [k]: Math.max(0, Number(v) || 0) } } });
            return (
              <Panel title={nameOf(open)} aside={<><Tag kind={open.source === "controlled-fixture" || open.accountId?.startsWith("sim-") ? "simulated" : "observed"}>{SOURCE[open.source]}</Tag></>}>
                <div className="space-y-5 px-4 py-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><label htmlFor="ev-status" className={labelCls}>Status</label><select id="ev-status" className={fieldCls} value={open.status} onChange={(e) => void mutate({ type: "evaluation.update", id: open.id, patch: { status: e.target.value as Evaluation["status"] } }, "Status updated")}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                    <div><div className={labelCls}>Conversion readiness</div><div className="flex items-center gap-2"><div className="h-2 flex-1 rounded-[2px] bg-quiet"><div className="h-2 rounded-[2px] bg-accent transition-[width] duration-200" style={{ width: `${readinessScore(open)}%` }} /></div><span className="num font-mono text-[12.5px]">{readinessScore(open)}%</span></div></div>
                  </div>
                  <fieldset><legend className="mb-1.5 font-display text-[13px] font-semibold">Success criteria</legend>
                    <ul className="space-y-1.5">{open.criteria.map((c) => (
                      <li key={c.id}><label className="flex cursor-pointer items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 accent-[#0c3b26]" checked={c.met} onChange={(e) => void mutate({ type: "evaluation.criterion", id: open.id, criterionId: c.id, met: e.target.checked })} /><span className={c.met ? "text-muted line-through decoration-muted/50" : ""}>{c.text}</span></label></li>
                    ))}</ul>
                  </fieldset>
                  <fieldset><legend className="mb-1.5 font-display text-[13px] font-semibold">Commercial readiness</legend>
                    <div className="grid grid-cols-2 gap-1.5">{READY.map(([k, label]) => (
                      <label key={k} className="flex cursor-pointer items-center gap-2 text-[13px]"><input type="checkbox" className="accent-[#0c3b26]" checked={open.readiness[k]} onChange={(e) => void mutate({ type: "evaluation.update", id: open.id, patch: { readiness: { ...open.readiness, [k]: e.target.checked } } })} />{label}</label>
                    ))}</div>
                  </fieldset>
                  <div>
                    <h3 className="mb-1.5 text-[13px]">Business impact, on the customer&apos;s own numbers <Tag kind="target">Assumptions</Tag></h3>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {([["deploysPerWeek", "Deploys / week"], ["failureRatePct", "Failure rate %"], ["hoursPerIncident", "Hours / incident"], ["costPerHour", "USD / hour"]] as const).map(([k, l]) => (
                        <div key={k}><label htmlFor={`imp-${k}`} className={labelCls}>{l}</label><input id={`imp-${k}`} type="number" min={0} className={`${fieldCls} num`} value={open.impact[k]} onChange={(e) => setImpact(k, e.target.value)} /></div>
                      ))}
                    </div>
                    <p className="num mt-2 text-[13px]">About <strong className="font-medium">{Math.round(imp.failuresPerYear)}</strong> failed deploys a year, <strong className="font-medium">{Math.round(imp.hours)}</strong> engineer-hours, <strong className="font-medium">{usd(imp.cost)}</strong>. Arithmetic only: the inputs are for the customer to correct.</p>
                  </div>
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><h3 className="text-[13px]">Customer-facing report</h3>
                      <div className="flex gap-2">
                        <Button small onClick={() => { void navigator.clipboard.writeText(report).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? "Copied" : "Copy"}</Button>
                        <a download={`evaluation-${open.id}.md`} href={`data:text/markdown;charset=utf-8,${encodeURIComponent(report)}`} className="rounded-[6px] border border-line bg-surface px-2 py-1 text-[12.5px] font-medium hover:border-ink/40">Download .md</a>
                      </div>
                    </div>
                    <pre className="max-h-[320px] overflow-auto whitespace-pre-wrap rounded-[6px] border border-line bg-page p-3 font-mono text-[11.5px] leading-[1.6]">{report}</pre>
                  </div>
                </div>
              </Panel>
            );
          })()}
        </div>
      </div>
    </>
  );
}

export default function EvaluationsPage() {
  return <Suspense fallback={null}><Engine /></Suspense>;
}
