"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, ErrorBox, Note, Page, Pill, Sec, Seg, day, BasisTag } from "@/components/ui";
import { Diff } from "@/components/diff";
import { DepGraph } from "@/components/graph";
import { LAB_ENV, LAB_REPO, SCENARIOS, filesAt, type LabResult, type Variant } from "@/lib/lab";
import { uid } from "@/lib/reducer";

function Lab() {
  const { ws, env, adopt, mutate, envInfo, notify } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const s = SCENARIOS.find((x) => x.id === params.get("s")) ?? SCENARIOS[0];
  const [variant, setVariant] = useState<Exclude<Variant, "base">>("head");
  const [result, setResult] = useState<LabResult | null>(null);
  const [ranOn, setRanOn] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "running" | "error">("idle");
  const [error, setError] = useState("");
  const [file, setFile] = useState(0);
  const [mode, setMode] = useState<"unified" | "split">("unified");
  const [roomId, setRoomId] = useState("");
  useEffect(() => { setVariant("head"); setResult(null); setRanOn(null); setFile(0); setState("idle"); }, [s.id]);
  if (!ws) return null;

  const run = async (v: Exclude<Variant, "base">) => {
    setState("running"); setError("");
    try {
      const res = await fetch("/api/lab/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenarioId: s.id, variant: v, env }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      await new Promise((r) => setTimeout(r, 350));
      setResult(data.result); setRanOn(data.run.at); adopt(data.db); setState("idle");
      if (window.innerWidth < 1024) setTimeout(() => document.getElementById("explain")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } catch (e) { setError((e as Error).message); setState("error"); }
  };
  const applyFix = () => { setVariant("fix"); setResult(null); setRanOn(null); setFile(Math.max(0, s.files.findIndex((f) => (f.fix || f.head) !== (f.head || f.base)))); notify("ok", "Proposed fix applied in the sandbox. Rerun to evaluate it."); };
  const resetSandbox = () => { setVariant("head"); setResult(null); setRanOn(null); };
  const before = variant === "head" ? filesAt(s, "base") : filesAt(s, "head");
  const after = filesAt(s, variant);
  const f = s.files[file];
  const finding = result?.findings[0];
  const runs = ws.labRuns.filter((r) => r.scenarioId === s.id);
  const stages: [string, string, string, boolean][] = [
    ["Pull request", `#${s.pr.number}`, "#change", true], ["Exact commit", s.commits[variant], "#change", true], ["Build workflow", s.workflow.file.split("/").pop()!, "#pipeline", true], ["Infrastructure deploy", s.workflow.steps[s.workflow.steps.length - 1], "#pipeline", true],
    ["Cloud service", s.service, "#environment", true], ["Runtime evidence", "snapshot 09:12 UTC", "#environment", true], ["Finding", result ? (finding ? "1 supported" : "none supported") : "not run", "#explain", Boolean(result)], ["Engineering decision", result ? (finding ? "hold and fix" : "proceed, unknowns listed") : "pending", "#decision", Boolean(result)],
  ];
  const attach = async () => {
    if (!roomId || !result) return;
    await mutate({ type: "sub.add", collection: "rooms", id: roomId, list: "evidence", item: { id: uid("ev"), at: new Date().toISOString(), basis: "simulated", text: `Lab walkthrough "${s.title}" at ${s.commits[variant]}: ${finding ? finding.title : "no supported finding"}. Local simulator on a fixture repository; not a Proofline finding about the customer's environment.` } }, "Attached to the decision room as simulated evidence");
  };

  return (
    <Page kicker="Prove · flagship" title="Proof-of-value lab" lede="Follow one change from the pull request to its effect in production: the commit, the workflow that ships it, the service it lands on, the recorded facts about that service, the finding, and the decision. Run it, apply the fix, run it again.">
      <Note><strong className="font-medium text-ink">Local evaluation simulator.</strong> The repository <span className="mono">{LAB_REPO}</span>, its commits, the environment snapshot and the findings are fixtures written for this lab. Nothing on this page is a response from Proofline or Kian{envInfo?.proofline ? "" : "; no Proofline token is configured"}. The mechanics follow Proofline&apos;s public documentation, linked per scenario.</Note>

      <div className="no-print mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Scenario">
        {SCENARIOS.map((x) => <button key={x.id} role="tab" aria-selected={x.id === s.id} onClick={() => router.replace(`/lab?s=${x.id}`, { scroll: false })} className={`rounded-[5px] border px-3 py-1.5 text-left transition-colors duration-150 ${x.id === s.id ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-ink/50"}`}><span className={`mono block text-[10px] uppercase tracking-wide ${x.id === s.id ? "text-lime" : "text-muted"}`}>{x.family}</span><span className="block max-w-[210px] text-[12.5px] leading-snug">{x.title}</span></button>)}
      </div>

      <ol className="my-6 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] border border-line bg-line sm:grid-cols-4 xl:grid-cols-8" aria-label="Stages from pull request to decision">
        {stages.map(([name, value, href, done], i) => (
          <li key={name}><a href={href} className={`block h-full px-3 py-2 transition-colors duration-150 hover:bg-page ${i === 6 && finding ? "bg-risk-soft" : "bg-surface"}`}>
            <span className="mono block text-[10px] text-muted">{String(i + 1).padStart(2, "0")} {done ? "●" : "○"}</span>
            <span className="block text-[12.5px] font-medium leading-tight">{name}</span>
            <span className={`mono block truncate text-[11px] ${i === 6 && finding ? "text-risk" : "text-muted"}`}>{value}</span>
          </a></li>
        ))}
      </ol>

      <div className="no-print sticky top-[86px] z-20 mb-7 flex flex-wrap items-center gap-2 rounded-[6px] border border-ink/20 bg-surface px-3 py-2 shadow-[0_1px_0_rgba(0,0,0,0.04)]">
        <span className="mono text-[11.5px] text-muted">sandbox at <span className="text-ink">{s.commits[variant]}</span> · {variant === "head" ? "the pull request as opened" : "with the proposed fix"}</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <Btn kind="primary" disabled={state === "running"} onClick={() => void run(variant)}>{state === "running" ? "Evaluating…" : result || variant === "fix" ? "Rerun evaluation" : "Run evaluation"}</Btn>
          <Btn disabled={variant === "fix" || !finding} title={variant === "fix" ? "Fix already applied" : !finding ? "Run the evaluation first" : ""} onClick={applyFix}>Apply proposed fix</Btn>
          <Btn kind="quiet" onClick={resetSandbox}>Reset sandbox</Btn>
        </span>
      </div>
      {state === "error" && <div className="mb-6"><ErrorBox title="The evaluation did not run" onRetry={() => void run(variant)}>{error}</ErrorBox></div>}

      <div className="grid gap-x-10 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0">
          <Sec n="01–02" id="change" title={<>Pull request #{s.pr.number}: {s.pr.title}</>} aside={<Seg label="Diff view" value={mode} onChange={setMode} options={[{ value: "unified", label: "Unified" }, { value: "split", label: "Split" }]} />}>
            <p className="mb-2 text-[13px] text-muted">Intent, as the author wrote it: {s.pr.intent} <span className="mono">{variant === "head" ? `${s.commits.base} → ${s.commits.head}` : `${s.commits.head} → ${s.commits.fix} (proposed fix)`}</span></p>
            <div className="mb-2 flex flex-wrap gap-1" role="tablist" aria-label="Files">
              {s.files.map((x, i) => { const changed = before[x.path] !== after[x.path]; return <button key={x.path} role="tab" aria-selected={i === file} onClick={() => setFile(i)} className={`mono rounded-[4px] border px-2 py-0.5 text-[11.5px] ${i === file ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-ink/50"}`}>{x.path}{changed ? "" : " · unchanged"}</button>; })}
            </div>
            <Diff before={before[f.path]} after={after[f.path]} mode={mode} />
            {f.note && <p className="mt-1.5 text-[12px] text-muted">{f.note}</p>}
          </Sec>

          <Sec n="03–04" id="pipeline" title="How this change ships">
            <div className="rounded-[6px] border border-line bg-surface">
              <div className="mono flex justify-between border-b border-line px-3 py-1.5 text-[11.5px]"><span>{s.workflow.file}</span><span className="text-muted">{s.workflow.name}</span></div>
              <ol className="mono divide-y divide-line text-[12px]">{s.workflow.steps.map((st, i) => <li key={st} className="flex justify-between px-3 py-1.5"><span><span className="text-muted">{i + 1}.</span> {st}</span><span className="text-muted">{/apply|update ECS|migrations/.test(st) ? "changes production" : "build"}</span></li>)}</ol>
            </div>
            <p className="mt-1.5 text-[12px] text-muted">The lab does not run Terraform or deploy anything. Proofline does not either: its documentation says only a completed apply step in your own workflow confirms an apply.</p>
          </Sec>

          <Sec n="05" title="What depends on what">
            <DepGraph nodes={s.graph.nodes} edges={s.graph.edges} affected={finding?.affects ?? []} broken={finding?.brokenEdges ?? []} />
          </Sec>

          <Sec n="06" id="environment" title={<>Recorded environment: {LAB_ENV}</>} aside={<BasisTag basis="simulated">Fixture snapshot</BasisTag>}>
            <div className="overflow-x-auto rounded-[6px] border border-line bg-surface">
              <table className="mono w-full min-w-[560px] text-[11.5px]">
                <thead className="text-left text-muted"><tr className="border-b border-line"><th className="px-3 py-1.5 font-normal">Resource</th><th className="px-2 py-1.5 font-normal">Fact</th><th className="px-2 py-1.5 font-normal">Value</th><th className="px-3 py-1.5 font-normal">Observed</th></tr></thead>
                <tbody className="divide-y divide-line">{s.snapshot.map((x) => (
                  <tr key={x.id} className={finding?.citations.some((c) => c.ref.includes(x.resource.split(":")[1] ?? x.resource)) ? "bg-lime/15" : ""}>
                    <td className="px-3 py-1.5 align-top">{x.resource}</td><td className="px-2 py-1.5 align-top">{x.attribute}<div className="font-sans text-[11px] text-muted">{x.source}</div></td>
                    <td className="px-2 py-1.5 align-top font-medium">{x.value}</td><td className="num px-3 py-1.5 align-top text-muted">{x.kind === "customer-stated" ? "customer-stated" : `${x.observedAt.slice(11, 16)} UTC`}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          </Sec>
        </div>

        <div className="min-w-0">
          <Sec n="07" id="explain" title="Finding" aside={ranOn ? <span className="mono">run {ranOn.slice(11, 19)} UTC</span> : null}>
            {!result && state !== "running" && <div className="rounded-[6px] border border-dashed border-line px-4 py-7 text-center text-[13.5px] text-muted">Not evaluated at <span className="mono text-ink">{s.commits[variant]}</span> yet. Press <strong className="font-medium text-ink">{variant === "fix" ? "Rerun evaluation" : "Run evaluation"}</strong>.</div>}
            {state === "running" && <div aria-busy="true" className="space-y-2"><div className="skeleton h-6 w-2/3" /><div className="skeleton h-20" /><div className="skeleton h-24" /></div>}
            {result && state !== "running" && (finding ? (
              <div className="rise rounded-[6px] border border-risk/50 bg-surface">
                <div className="border-b border-risk/30 bg-risk-soft px-4 py-2.5"><p className="flex items-center gap-2 font-display text-[15.5px] font-semibold text-risk"><span className="inline-block h-2 w-2 rounded-full bg-risk" />{finding.title}</p></div>
                <dl className="space-y-3 px-4 py-3 text-[13.5px]">
                  <div><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">Trigger</dt><dd>{finding.trigger}</dd></div>
                  <div><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">Failure mechanism</dt><dd>{finding.mechanism}</dd></div>
                  {finding.math && (
                    <div>
                      <div className="flex h-3 overflow-hidden rounded-[2px] bg-quiet" aria-hidden><div className="bg-ink/35" style={{ width: `${(finding.math.available / finding.math.needed) * 100}%` }} /><div className="hatch-risk flex-1" /></div>
                      <p className="mono mt-1 text-[11.5px]"><strong>{finding.math.available}</strong> available <span className="text-muted">·</span> <strong className="text-risk">{finding.math.needed}</strong> needed <span className="text-muted">({finding.math.label})</span></p>
                    </div>)}
                  <div><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">Evidence cited</dt>
                    <dd><ul className="mono mt-1 divide-y divide-line rounded-[5px] border border-line text-[11.5px]">{finding.citations.map((c, i) => <li key={i} className="grid grid-cols-[92px_1fr] gap-2 px-2.5 py-1.5"><span className={c.kind === "code" ? "text-go" : c.kind === "infrastructure" ? "text-accent" : "text-muted"}>{c.kind}</span><span className="min-w-0 break-words">{c.ref}<br /><span className="text-ink/70">{c.value}</span>{c.observedAt && <span className="text-muted"> · {c.observedAt.slice(11, 16)} UTC</span>}</span></li>)}</ul></dd></div>
                  <div><dt className="mono text-[10.5px] uppercase tracking-wide text-muted">Suggested fix</dt><dd>{finding.suggestedFix}</dd></div>
                </dl>
              </div>
            ) : (
              <div className="rise rounded-[6px] border border-go/50 bg-surface px-4 py-3">
                <p className="font-display text-[15.5px] font-semibold text-accent">No supported finding at {s.commits[variant]}</p>
                <p className="mt-1 text-[13.5px]">The rule that raised the finding no longer has evidence for it. That is all this result says.</p>
              </div>
            ))}
            {result && (
              <div className="mt-3 grid gap-3 text-[12.5px] sm:grid-cols-2">
                <div><p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">What was checked</p><ul className="mono space-y-0.5 text-[11.5px]">{result.checked.map((c) => <li key={c}>{c}</li>)}</ul></div>
                <div><p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Still unknown</p><ul className="list-disc space-y-0.5 pl-4">{result.unknowns.map((u) => <li key={u}>{u}</li>)}</ul></div>
              </div>)}
          </Sec>

          <Sec n="08" id="decision" title="Engineering decision">
            {!result ? <p className="text-[13.5px] text-muted">Follows the evaluation.</p> : (
              <>
                <p className="text-[13.5px]">{finding ? <>Hold the change. The fix is small and specific; <button className="text-go underline underline-offset-2" onClick={applyFix} disabled={variant === "fix"}>apply it in the sandbox</button> and evaluate again.</> : variant === "fix" ? "Proceed with the fixed change, with the unknowns above in the pull request description so the next reviewer sees them." : "Proceed. Nothing was found; that is not the same as safe."}</p>
                {ws.rooms.length > 0 && (
                  <div className="no-print mt-3 flex flex-wrap items-end gap-2">
                    <div><label htmlFor="room" className="mb-1 block text-[12px] text-muted">Attach this run to a decision room</label><select id="room" value={roomId} onChange={(e) => setRoomId(e.target.value)} className="rounded-[5px] border border-line bg-surface px-2.5 py-1.5 text-[13px]"><option value="">Choose a room</option>{ws.rooms.map((r) => <option key={r.id} value={r.id}>{ws.missions.find((m) => m.id === r.missionId)?.company ?? r.id}</option>)}</select></div>
                    <Btn disabled={!roomId} onClick={() => void attach()}>Attach as simulated evidence</Btn>
                  </div>)}
              </>)}
          </Sec>

          <Sec title="How I would explain it">
            <div className="space-y-3 text-[13.5px]">
              <div><p className="mono text-[10.5px] uppercase tracking-wide text-muted">To the staff engineer</p><p>{s.customerExplanation}</p></div>
              <div><p className="mono text-[10.5px] uppercase tracking-wide text-muted">Engineering impact</p><p>{s.engineeringImpact}</p></div>
              <div><p className="mono text-[10.5px] uppercase tracking-wide text-muted">To the person who owns availability</p><p>{s.businessImpact}</p></div>
            </div>
          </Sec>

          <Sec title="Limits of the evidence">
            <ul className="list-disc space-y-1 pl-4 text-[13px]">{s.limits.map((l) => <li key={l}>{l}</li>)}</ul>
            <p className="mt-2 text-[12.5px] text-muted">Validated against: {s.docs.map((d, i) => <span key={d.url}>{i > 0 && ", "}<a className="text-go underline decoration-go/30 underline-offset-2" href={d.url} target="_blank" rel="noreferrer noopener">{d.label}</a></span>)}.</p>
          </Sec>

          <Sec title="Run history" aside={<span>{runs.length} records · a rerun never overwrites</span>}>
            {runs.length === 0 ? <p className="text-[13px] text-muted">No runs recorded for this scenario in the {env} environment.</p> : (
              <ul className="mono divide-y divide-line rounded-[6px] border border-line bg-surface text-[11.5px]">{runs.slice(0, 8).map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5"><span>{day(r.at)} {r.at.slice(11, 19)} · {s.commits[r.variant]} ({r.variant})</span>{r.outcome === "FINDING" ? <Pill tone="risk">finding</Pill> : <Pill tone="go">no supported finding</Pill>}</li>)}</ul>)}
          </Sec>
        </div>
      </div>
    </Page>
  );
}
export default function LabPage() { return <Suspense fallback={null}><Lab /></Suspense>; }
