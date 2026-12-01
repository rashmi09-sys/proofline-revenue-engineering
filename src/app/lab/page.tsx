"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, ErrorBox, Pill, Seg, day } from "@/components/ui";
import { Card, Frame, SimBadge, Tabs, Tip } from "@/components/kit";
import { Diff } from "@/components/diff";
import { DepGraph } from "@/components/graph";
import { ENGINE, LAB_ENV, LAB_REPO, SCENARIOS, filesAt, type LabResult, type Variant } from "@/lib/lab";
import { uid } from "@/lib/reducer";

type V = Exclude<Variant, "base">;
type Tab = "finding" | "diff" | "evidence" | "explain" | "limits";
const STAGES = ["Pull request", "Commit", "Build", "Deploy", "Service", "Runtime evidence", "Finding", "Decision"];

function Lab() {
  const { ws, env, adopt, mutate, notify } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const s = SCENARIOS.find((x) => x.id === params.get("s")) ?? SCENARIOS[0];
  const [variant, setVariant] = useState<V>("head");
  const [results, setResults] = useState<Partial<Record<V, LabResult>>>({});
  const [state, setState] = useState<"idle" | "running" | "error">("idle");
  const [progress, setProgress] = useState(-1);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("finding");
  const [file, setFile] = useState(0);
  const [mode, setMode] = useState<"unified" | "split">("unified");
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [roomId, setRoomId] = useState("");
  useEffect(() => { setVariant("head"); setResults({}); setFile(0); setState("idle"); setProgress(-1); setNodeId(null); setTab("finding"); }, [s.id]);
  if (!ws) return null;

  const result = results[variant] ?? null;
  const finding = result?.findings[0];
  const run = async (v: V) => {
    setState("running"); setError(""); setTab("finding");
    try {
      const req = fetch("/api/lab/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenarioId: s.id, variant: v, env }) });
      for (let i = 0; i < 6; i++) { setProgress(i); await new Promise((r) => setTimeout(r, 110)); }
      const res = await req; const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      setResults((r) => ({ ...r, [v]: data.result })); adopt(data.db); setProgress(7); setState("idle");
    } catch (e) { setError((e as Error).message); setState("error"); setProgress(-1); }
  };
  const applyFix = () => { setVariant("fix"); setProgress(-1); setTab("diff"); setFile(Math.max(0, s.files.findIndex((f) => (f.fix || f.head) !== (f.head || f.base)))); notify("ok", "Proposed fix applied in the sandbox. Rerun to evaluate it."); };
  const resetSandbox = () => { setVariant("head"); setResults({}); setProgress(-1); setTab("finding"); };
  const step: { label: string; go: () => void } = !result ? { label: variant === "fix" ? "Rerun evaluation" : "Run evaluation", go: () => void run(variant) } : finding && variant === "head" ? { label: "Apply the proposed fix", go: applyFix } : { label: "Rerun evaluation", go: () => void run(variant) };
  const before = variant === "head" ? filesAt(s, "base") : filesAt(s, "head");
  const after = filesAt(s, variant);
  const f = s.files[file];
  const runs = ws.labRuns.filter((r) => r.scenarioId === s.id);
  const factsFor = (id: string) => { const n = s.graph.nodes.find((x) => x.id === id); return n ? s.snapshot.filter((x) => x.resource.split(/[:/]/).includes(n.label) || x.resource.includes(n.label)) : []; };
  const factCount = Object.fromEntries(s.graph.nodes.map((n) => [n.id, factsFor(n.id).length]));
  const shown = nodeId ? factsFor(nodeId) : s.snapshot;
  const gstate = state === "running" ? "running" : result ? (finding ? "finding" : "clear") : "idle";
  const stageValue = [`#${s.pr.number}`, s.commits[variant], s.workflow.file.split("/").pop()!, s.workflow.steps[s.workflow.steps.length - 1], s.service, "09:12 UTC", result ? (finding ? "1 supported" : "none") : "—", result ? (finding ? "hold" : "proceed") : "—"];
  const stageTab: Tab[] = ["diff", "diff", "limits", "limits", "evidence", "evidence", "finding", "finding"];
  const reached = (i: number) => (state === "running" ? i <= progress : result ? true : i < 6);
  const attach = async () => {
    if (!roomId || !result) return;
    await mutate({ type: "sub.add", collection: "rooms", id: roomId, list: "evidence", item: { id: uid("ev"), at: new Date().toISOString(), basis: "simulated", text: `Lab walkthrough "${s.title}" at ${s.commits[variant]}: ${finding ? finding.title : "no supported finding"}. Local simulator on a fixture repository; not a Proofline finding about the customer's environment.` } }, "Attached to the decision room as simulated evidence");
  };
  const Cmp = ({ v, label }: { v: V; label: string }) => { const r = results[v]; const mt = r?.metric; const bad = r?.outcome === "FINDING"; return (
    <div className={`rounded-[8px] border p-3 ${v === variant ? "border-ink/60" : "border-line"} ${r ? (bad ? "bg-risk-soft/60" : "bg-add/50") : "bg-page"}`}>
      <div className="flex items-center justify-between gap-2"><span className="mono text-[10px] uppercase tracking-[0.08em] text-muted">{label}</span><span className="mono text-[10.5px]">{s.commits[v]}</span></div>
      <p className={`mt-1 font-display text-[15px] font-semibold ${!r ? "text-muted" : bad ? "text-risk" : "text-accent"}`}>{!r ? "Not run" : bad ? "Finding" : "No supported finding"}</p>
      {mt && <div className="mt-2"><div className="relative h-2.5 overflow-hidden rounded-full bg-quiet"><div className={`h-full ${mt.needed > mt.available ? "bg-ink/40" : "bg-go"}`} style={{ width: `${Math.min(100, (Math.min(mt.needed, mt.available) / Math.max(mt.needed, mt.available)) * 100)}%` }} />{mt.needed > mt.available && <div className="hatch-risk absolute inset-y-0 right-0" style={{ width: `${(1 - mt.available / mt.needed) * 100}%` }} />}</div><p className="mono mt-1 text-[10.5px] text-muted"><strong className={mt.needed > mt.available ? "text-risk" : "text-ink"}>{mt.needed}</strong> needed · <strong className="text-ink">{mt.available}</strong> available · {mt.label}</p></div>}
    </div>); };

  return (
    <Frame stage="Prove · flagship" title="Proof-of-value lab" purpose="Follow one change into production. Run it, fix it, run it again."
      action={<><SimBadge>Local simulator</SimBadge><Btn kind="quiet" onClick={resetSandbox}>Reset</Btn><Btn kind="primary" disabled={state === "running"} onClick={step.go}>{state === "running" ? "Evaluating…" : step.label}</Btn></>}>
      <div className="no-print mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Scenario">
        {SCENARIOS.map((x) => <Tip key={x.id} text={x.title} side="bottom"><button role="tab" aria-selected={x.id === s.id} onClick={() => router.replace(`/lab?s=${x.id}`, { scroll: false })} className={`rounded-full border px-3 py-1 text-[12.5px] transition-colors duration-150 ${x.id === s.id ? "border-ink bg-solid text-white" : "border-line bg-surface hover:border-ink/50"}`}>{x.family}</button></Tip>)}
      </div>

      <ol className="mb-4 grid grid-cols-4 gap-y-3 rounded-[10px] border border-line bg-surface px-2 py-3 lg:grid-cols-8" aria-label="Stages from pull request to decision">
        {STAGES.map((name, i) => { const on = reached(i), risk = i >= 6 && Boolean(finding), live = state === "running" && i === progress; return (
          <li key={name} className="relative px-1 text-center">
            {i % 4 !== 0 && <span className={`absolute right-1/2 top-[9px] h-0.5 w-full ${on ? (risk ? "bg-risk" : "bg-go") : "bg-quiet"} lg:block`} aria-hidden />}
            {i === 4 && <span className={`absolute right-1/2 top-[9px] hidden h-0.5 w-full lg:block ${on ? "bg-go" : "bg-quiet"}`} aria-hidden />}
            <button onClick={() => setTab(stageTab[i])} className="relative mx-auto block">
              <span className={`mx-auto block h-5 w-5 rounded-full border-2 transition-colors duration-150 ${on ? (risk ? "border-risk bg-risk" : "border-go bg-go") : "border-line bg-surface"} ${live ? "ring-4 ring-lime/60" : ""}`} />
              <span className="mt-1.5 block text-[11.5px] font-medium leading-tight">{name}</span>
              <span className={`mono block max-w-[120px] truncate text-[10px] ${risk ? "text-risk" : "text-muted"}`}>{stageValue[i]}</span>
            </button>
          </li>); })}
      </ol>
      {state === "error" && <div className="mb-4"><ErrorBox title="The evaluation did not run" onRetry={() => void run(variant)}>{error}</ErrorBox></div>}

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Card title={<>Deployment dependency graph · <span className="normal-case tracking-normal">{LAB_ENV}</span></>} action={<span>{nodeId ? <button className="underline underline-offset-2" onClick={() => setNodeId(null)}>clear selection</button> : "click a node"}</span>} pad={false}>
            <div className="relative overflow-x-auto px-2 py-3"><div className="min-w-[520px]">
              <span className="mono pointer-events-none absolute right-3 top-2 select-none text-[10px] uppercase tracking-[0.2em] text-ink/25">simulated fixture</span>
              <DepGraph nodes={s.graph.nodes} edges={s.graph.edges} affected={finding?.affects ?? []} broken={finding?.brokenEdges ?? []} selected={nodeId} onSelect={(id) => { setNodeId(id); setTab("evidence"); }} state={gstate} facts={factCount} />
            </div></div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[11.5px] text-muted">
              <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-risk" />at risk</span><span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-4 bg-risk" />path that fails</span><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-4 rounded-full bg-quiet" />recorded facts</span>
              <span className="mono ml-auto">{LAB_REPO}</span>
            </div>
          </Card>
          <Card title="Before and after remediation" action={<span>{s.pr.title}</span>}>
            <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]"><Cmp v="head" label="Pull request as opened" /><span className="hidden text-muted sm:block" aria-hidden>→</span><Cmp v="fix" label="With the proposed fix" /></div>
          </Card>
        </div>

        <Card id="explain" pad={false} className="min-w-0 scroll-mt-20">
          <div className="px-4 pt-3"><Tabs label="Inspector" value={tab} onChange={setTab} tabs={[{ id: "finding", label: "Finding" }, { id: "diff", label: "Code diff" }, { id: "evidence", label: "Runtime evidence", count: shown.length }, { id: "explain", label: "Explain" }, { id: "limits", label: "Limits" }]} /></div>
          <div className="p-4">
            {tab === "finding" && (<>
              {!result && state !== "running" && <div className="rounded-[8px] border border-dashed border-line px-4 py-10 text-center text-[13.5px] text-muted">Not evaluated at <span className="mono text-ink">{s.commits[variant]}</span>.<div className="mt-3"><Btn kind="primary" onClick={step.go}>{step.label}</Btn></div></div>}
              {state === "running" && <div aria-busy="true" className="space-y-2"><div className="skeleton h-6 w-2/3" /><div className="skeleton h-20" /><div className="skeleton h-24" /></div>}
              {result && state !== "running" && (finding ? (
                <div className="rise">
                  <div className="flex items-start justify-between gap-2"><p className="flex items-start gap-2 font-display text-[16px] font-semibold leading-snug text-risk"><span className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full bg-risk" />{finding.title}</p><SimBadge /></div>
                  <p className="mt-2 text-[13.5px]">{finding.mechanism}</p>
                  {finding.math && <div className="mt-3"><div className="flex h-3 overflow-hidden rounded-full bg-quiet" aria-hidden><div className="bg-ink/35" style={{ width: `${(finding.math.available / finding.math.needed) * 100}%` }} /><div className="hatch-risk flex-1" /></div><p className="mono mt-1 text-[11.5px]"><strong>{finding.math.available}</strong> available · <strong className="text-risk">{finding.math.needed}</strong> needed <span className="text-muted">({finding.math.label})</span></p></div>}
                  <p className="mono mt-4 mb-1 text-[10.5px] uppercase tracking-wide text-muted">Evidence cited</p>
                  <ul className="mono divide-y divide-line rounded-[8px] border border-line text-[11.5px]">{finding.citations.map((c, i) => <li key={i} className={`grid grid-cols-[112px_1fr] gap-2 px-2.5 py-1.5 ${c.kind === "code" ? "bg-cite/60" : ""}`}><span className={c.kind === "code" ? "text-go" : c.kind === "infrastructure" ? "text-accent" : "text-muted"}>{c.kind}</span><span className="min-w-0 break-words">{c.ref}<br /><span className="text-ink/70">{c.value}</span>{c.observedAt && <span className="text-muted"> · {c.observedAt.slice(11, 16)} UTC</span>}</span></li>)}</ul>
                  <div className="mt-3 rounded-[8px] bg-add/60 px-3 py-2 text-[13px]"><span className="mono mr-2 text-[10.5px] uppercase tracking-wide text-go">Fix</span>{finding.suggestedFix}</div>
                </div>
              ) : (
                <div className="rise rounded-[8px] border border-go/40 bg-add/50 px-4 py-3"><div className="flex items-start justify-between gap-2"><p className="font-display text-[16px] font-semibold text-accent">No supported finding at {s.commits[variant]}</p><SimBadge /></div><p className="mt-1 text-[13px]">The rule no longer has evidence for it. That is all this result says: nothing found is not the same as safe.</p></div>
              ))}
              {result && state !== "running" && (<>
                <div className="mt-4 grid gap-3 text-[12.5px] sm:grid-cols-2">
                  <div><p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Checked</p><ul className="mono space-y-0.5 text-[11px]">{result.checked.map((c) => <li key={c}>{c}</li>)}</ul></div>
                  <div><p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Still unknown</p><ul className="list-disc space-y-0.5 pl-4">{result.unknowns.map((u) => <li key={u}>{u}</li>)}</ul></div>
                </div>
                <div id="decision" className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                  <p className="min-w-0 flex-1 basis-[200px] text-[13.5px]"><span className="mono mr-2 text-[10.5px] uppercase tracking-wide text-muted">Decision</span><strong className="font-medium">{finding ? "Hold the change and fix it." : variant === "fix" ? "Proceed with the fix; carry the unknowns into the pull request." : "Proceed."}</strong></p>
                  {ws.rooms.length > 0 && <span className="no-print flex gap-2"><select aria-label="Attach this run to a decision room" value={roomId} onChange={(e) => setRoomId(e.target.value)} className="rounded-[6px] border border-line bg-surface px-2 py-1 text-[12.5px]"><option value="">Attach to a room…</option>{ws.rooms.map((r) => <option key={r.id} value={r.id}>{ws.missions.find((m) => m.id === r.missionId)?.company ?? r.id}</option>)}</select><Btn small disabled={!roomId} onClick={() => void attach()}>Attach as simulated evidence</Btn></span>}
                </div>
              </>)}
            </>)}

            {tab === "diff" && (<>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-[13px]"><strong className="font-medium">#{s.pr.number}</strong> {s.pr.title} <span className="mono text-[11px] text-muted">{variant === "head" ? `${s.commits.base} → ${s.commits.head}` : `${s.commits.head} → ${s.commits.fix} · proposed fix`}</span></p><Seg label="Diff view" value={mode} onChange={setMode} options={[{ value: "unified", label: "Unified" }, { value: "split", label: "Split" }]} /></div>
              <div className="mb-2 flex flex-wrap gap-1" role="tablist" aria-label="Files">{s.files.map((x, i) => { const changed = before[x.path] !== after[x.path]; return <button key={x.path} role="tab" aria-selected={i === file} onClick={() => setFile(i)} className={`mono rounded-[4px] border px-2 py-0.5 text-[11px] ${i === file ? "border-ink bg-solid text-white" : "border-line bg-surface hover:border-ink/50"} ${changed ? "" : "opacity-60"}`}>{x.path.split("/").pop()}{changed ? " ●" : ""}</button>; })}</div>
              <Diff before={before[f.path]} after={after[f.path]} mode={mode} />
              <p className="mt-1.5 text-[12px] text-muted"><span className="mono">{f.path}</span>{f.note ? ` · ${f.note}` : ""}</p>
            </>)}

            {tab === "evidence" && (<>
              <p className="mb-2 flex items-center gap-2 text-[12.5px] text-muted"><SimBadge>Fixture snapshot</SimBadge>{nodeId ? <>Facts recorded for <strong className="font-medium text-ink">{s.graph.nodes.find((n) => n.id === nodeId)?.label}</strong></> : "All recorded facts, 09:12 UTC"}</p>
              {shown.length === 0 ? <p className="rounded-[8px] border border-dashed border-line px-3 py-6 text-center text-[13px] text-muted">No fact is recorded for this node. A review could not cite it.</p> : (
                <ul className="divide-y divide-line rounded-[8px] border border-line">{shown.map((x) => { const cited = finding?.citations.some((c) => c.ref.includes(x.resource.split(":")[1] ?? x.resource)); return (
                  <li key={x.id} className={`grid grid-cols-[1fr_auto] gap-x-3 px-3 py-2 ${cited ? "bg-cite/70" : ""}`}><span className="min-w-0"><span className="mono block text-[11px] text-muted">{x.resource}</span><span className="block text-[13px]">{x.attribute}</span><span className="block text-[11px] text-muted">{x.source}</span></span><span className="text-right"><span className="mono block text-[15px] font-semibold">{x.value}</span><span className="mono text-[10px] text-muted">{x.kind === "customer-stated" ? "customer-stated" : `${x.observedAt.slice(11, 16)} UTC`}</span></span></li>); })}</ul>)}
            </>)}

            {tab === "explain" && (
              <div className="space-y-3 text-[13.5px]">{([["To the staff engineer", s.customerExplanation], ["Engineering impact", s.engineeringImpact], ["To the person who owns availability", s.businessImpact]] as const).map(([k, v]) => <div key={k} className="rounded-[8px] border border-line bg-page p-3"><p className="mono mb-0.5 text-[10.5px] uppercase tracking-wide text-go">{k}</p><p>{v}</p></div>)}</div>)}

            {tab === "limits" && (<>
              <p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">How it ships · {s.workflow.file}</p>
              <ol className="mono mb-4 divide-y divide-line rounded-[8px] border border-line text-[11.5px]">{s.workflow.steps.map((st, i) => <li key={st} className="flex justify-between px-3 py-1.5"><span><span className="text-muted">{i + 1}.</span> {st}</span>{/apply|update ECS|migrations/.test(st) && <span className="text-risk">changes production</span>}</li>)}</ol>
              <p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Limits of the evidence</p>
              <ul className="list-disc space-y-1 pl-4 text-[13px]">{s.limits.map((l) => <li key={l}>{l}</li>)}</ul>
              <p className="mt-2 text-[12.5px] text-muted">Mechanics follow {s.docs.map((d, i) => <span key={d.url}>{i > 0 && ", "}<a className="text-go underline decoration-go/30 underline-offset-2" href={d.url} target="_blank" rel="noreferrer noopener">{d.label}</a></span>)}.</p>
              <p className="mono mt-4 mb-1 flex justify-between text-[10.5px] uppercase tracking-wide text-muted"><span>Run history</span><span>{runs.length} · never overwritten</span></p>
              {runs.length === 0 ? <p className="text-[13px] text-muted">No runs recorded in the {env} environment.</p> : <ul className="mono divide-y divide-line rounded-[8px] border border-line text-[11px]">{runs.slice(0, 6).map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5" title={r.engine ?? ENGINE}><span>{day(r.at)} {r.at.slice(11, 19)} · {s.commits[r.variant]}</span>{r.outcome === "FINDING" ? <Pill tone="risk">finding</Pill> : <Pill tone="go">no supported finding</Pill>}</li>)}</ul>}
            </>)}
          </div>
          <p className="mono border-t border-line px-4 py-2 text-[10.5px] text-muted">engine: {ENGINE.toLowerCase()} · fixtures written for this lab</p>
        </Card>
      </div>
    </Frame>
  );
}
export default function LabPage() { return <Suspense fallback={null}><Lab /></Suspense>; }
