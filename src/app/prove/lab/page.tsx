"use client";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { I } from "@/components/icons";
import { MOD } from "@/components/palette";
import { Diff } from "@/components/diff";
import { DepGraph } from "@/components/graph";
import { ENGINE, LAB_ENV, LAB_REPO, SCENARIOS, filesAt, type LabResult, type Variant } from "@/lib/lab";
import { EVIDENCE_KINDS, POSITIONING } from "@/lib/thesis";
import { uid } from "@/lib/reducer";

type V = Exclude<Variant, "base">;
type Tab = "finding" | "evidence" | "impact" | "criteria" | "compare";
const STAGES = ["Pull request", "Commit", "Build", "Deploy", "Service", "Runtime evidence", "Finding", "Decision"];
const Sim = ({ children = "Simulated" }: { children?: React.ReactNode }) => <span title={`${ENGINE}. Fixture data written for this lab.`} className="inline-flex h-[18px] shrink-0 items-center rounded-[4px] bg-warnsoft px-1.5 text-[10.5px] uppercase tracking-wide text-warn">{children}</span>;

function Prove() {
  const { ws, env, adopt, mutate, notify } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const s = SCENARIOS.find((x) => x.id === params.get("s")) ?? SCENARIOS[0];
  const [variant, setVariant] = useState<V>("head");
  const [results, setResults] = useState<Partial<Record<V, LabResult>>>({});
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(-1);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>((["compare", "criteria", "evidence", "impact"] as Tab[]).find((x) => x === params.get("tab")) ?? "finding");
  const [file, setFile] = useState(0);
  const [mode, setMode] = useState<"unified" | "split">("unified");
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [roomId, setRoomId] = useState(params.get("room") ?? "");
  const auto = useRef(false);
  useEffect(() => { setVariant("head"); setResults({}); setFile(Math.max(0, s.files.findIndex((f) => f.head !== f.base))); setProgress(-1); setNodeId(null); setError(""); }, [s]);

  const result = results[variant] ?? null;
  const finding = result?.findings[0];
  const run = async (v: V) => {
    setRunning(true); setError(""); setTab((t) => (t === "compare" || t === "criteria" ? t : "finding"));
    try {
      const req = fetch("/api/lab/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenarioId: s.id, variant: v, env }) });
      for (let i = 0; i < 6; i++) { setProgress(i); await new Promise((r) => setTimeout(r, 120)); }
      const res = await req; const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      setResults((r) => ({ ...r, [v]: data.result })); adopt(data.db); setProgress(7);
    } catch (e) { setError((e as Error).message); setProgress(-1); } finally { setRunning(false); }
  };
  const applyFix = () => { setVariant("fix"); setProgress(-1); setFile(Math.max(0, s.files.findIndex((f) => (f.fix || f.head) !== (f.head || f.base)))); notify("ok", "Proposed fix applied in the sandbox"); };
  const reset = () => { setVariant("head"); setResults({}); setProgress(-1); setNodeId(null); setTab("finding"); };
  const step = !result ? { label: variant === "fix" ? "Rerun with the fix" : "Run evaluation", go: () => void run(variant) } : finding && variant === "head" ? { label: "Apply proposed fix", go: applyFix } : { label: "Run again", go: () => void run(variant) };
  const stepRef = useRef(step); stepRef.current = step;
  useEffect(() => { if (params.get("run") === "1" && !auto.current && ws) { auto.current = true; void run("head"); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !document.querySelector('[role="dialog"]')) { e.preventDefault(); stepRef.current.go(); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  if (!ws) return null;

  const before = variant === "head" ? filesAt(s, "base") : filesAt(s, "head"), after = filesAt(s, variant);
  const f = s.files[file] ?? s.files[0];
  const factsFor = (id: string) => { const n = s.graph.nodes.find((x) => x.id === id); return n ? s.snapshot.filter((x) => x.resource.split(/[:/]/).includes(n.label) || x.resource.includes(n.label)) : []; };
  const factCount = Object.fromEntries(s.graph.nodes.map((n) => [n.id, factsFor(n.id).length]));
  const shown = nodeId ? factsFor(nodeId) : s.snapshot;
  const gstate = running ? "running" : result ? (finding ? "finding" : "clear") : "idle";
  const stageValue = [`#${s.pr.number}`, s.commits[variant], s.workflow.file.split("/").pop()!, s.workflow.steps[s.workflow.steps.length - 1], s.service, "09:12 UTC", result ? (finding ? "1 supported" : "none") : "—", result ? (finding ? "hold" : "proceed") : "—"];
  const reached = (i: number) => (running ? i <= progress : result ? true : i < 6);
  const runs = ws.labRuns.filter((r) => r.scenarioId === s.id);
  const cite = (c: { kind: string; ref: string }) => {
    if (c.kind === "code") { const i = s.files.findIndex((x) => c.ref.includes(x.path) || c.ref.includes(x.path.split("/").pop()!)); if (i >= 0) setFile(i); }
    else { const n = s.graph.nodes.find((x) => c.ref.includes(x.label)); if (n) { setNodeId(n.id); setTab("evidence"); } }
  };
  const attach = async () => { if (!roomId || !result) return; await mutate({ type: "sub.add", collection: "rooms", id: roomId, list: "evidence", item: { id: uid("ev"), at: new Date().toISOString(), basis: "simulated", text: `Lab walkthrough "${s.title}" at ${s.commits[variant]}: ${finding ? finding.title : "no supported finding"}. Local simulator on a fixture repository; not a Proofline finding about the customer's environment.` } }, "Attached as simulated evidence"); };
  const room = ws.rooms.find((r) => r.id === roomId);
  const Side = ({ v, label }: { v: V; label: string }) => { const r = results[v]; const mt = r?.metric; const bad = r?.outcome === "FINDING"; return (
    <div className={`min-w-0 rounded-[8px] border p-3 ${v === variant ? "border-line2" : "border-line"}`}>
      <p className="flex items-center justify-between gap-2 text-[11.5px] text-fg3"><span>{label}</span><span className="mono">{s.commits[v]}</span></p>
      <p className={`mt-1 flex items-center gap-1.5 text-[13px] font-medium ${!r ? "text-fg3" : bad ? "text-risk" : "text-ok"}`}>{r && <span className={`h-1.5 w-1.5 rounded-full ${bad ? "bg-risk" : "bg-ok"}`} />}{!r ? "Not run" : bad ? "Finding" : "No supported finding"}</p>
      {mt && <><div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-active"><div className={`h-full ${mt.needed > mt.available ? "bg-fg3" : "bg-ok"}`} style={{ width: `${(Math.min(mt.needed, mt.available) / Math.max(mt.needed, mt.available)) * 100}%` }} />{mt.needed > mt.available && <div className="absolute inset-y-0 right-0 bg-risk" style={{ width: `${(1 - mt.available / mt.needed) * 100}%` }} />}</div><p className="mono mt-1.5 text-[11px] text-fg3"><span className={mt.needed > mt.available ? "text-risk" : "text-fg"}>{mt.needed}</span> needed · <span className="text-fg">{mt.available}</span> available</p></>}
    </div>); };

  return (
    <div className="flex h-full flex-col">
      <h1 className="sr-only">Evaluation lab</h1>
      {/* toolbar */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-line px-3 py-1.5">
        <div role="tablist" aria-label="Scenario" className="flex min-w-0 gap-0.5 overflow-x-auto">{SCENARIOS.map((x) => <button key={x.id} role="tab" aria-selected={x.id === s.id} title={x.title} onClick={() => router.replace(`/prove/lab?s=${x.id}`, { scroll: false })} className={`h-7 shrink-0 rounded-[6px] px-2 text-[12.5px] ${x.id === s.id ? "bg-active text-fg" : "text-fg3 hover:bg-hover hover:text-fg"}`}>{x.family}</button>)}</div>
        <Sim>Local simulator</Sim>
        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={reset} className="h-7 rounded-[6px] px-2 text-[12.5px] text-fg3 hover:bg-hover hover:text-fg">Reset</button>
          <button onClick={step.go} disabled={running} className="flex h-7 items-center gap-2 rounded-[6px] bg-accent px-2.5 text-[12.5px] font-medium text-white hover:brightness-110 disabled:opacity-60">{running ? <span className="spin h-3 w-3 rounded-full border-[1.5px] border-white/40 border-t-white" /> : <I.play size={12} />}{running ? "Evaluating" : step.label}<span className="hidden gap-0.5 opacity-80 sm:flex"><span className="rounded-[3px] bg-white/15 px-1 text-[10px] leading-4">{MOD}</span><span className="rounded-[3px] bg-white/15 px-1 text-[10px] leading-4">↵</span></span></button>
        </div>
      </div>
      {/* execution states */}
      <ol className="flex shrink-0 items-center overflow-x-auto border-b border-line px-3 py-2" aria-label="Execution">
        {STAGES.map((name, i) => { const on = reached(i), risk = i >= 6 && Boolean(finding), live = running && i === progress; return (
          <li key={name} className="flex shrink-0 items-center">
            {i > 0 && <span className={`mx-2 h-px w-4 sm:w-7 ${on ? (risk ? "bg-risk" : "bg-accentfg") : "bg-line2"}`} />}
            <span className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full transition-colors duration-150 ${on ? (risk ? "bg-risk" : i >= 6 && result ? "bg-ok" : "bg-accentfg") : "border border-line2"} ${live ? "ring-[3px] ring-accentsoft" : ""}`} /><span className={`text-[12px] ${on ? "text-fg" : "text-fg3"}`}>{name}</span><span className={`mono hidden text-[11px] 2xl:inline ${risk ? "text-risk" : "text-fg3"}`}>{stageValue[i]}</span></span>
          </li>); })}
      </ol>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col xl:overflow-hidden xl:border-r xl:border-line">
          {/* graph + remediation */}
          <section className="flex shrink-0 flex-col border-b border-line lg:flex-row xl:h-[46%] xl:min-h-[300px]" aria-label="Infrastructure">
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="flex shrink-0 items-center justify-between px-3 pt-2.5 text-[12px] text-fg3"><span>Dependencies · <span className="text-fg2">{LAB_ENV}</span></span>{nodeId ? <button className="hover:text-fg" onClick={() => setNodeId(null)}>Clear selection</button> : <span>Select a node</span>}</p>
              <div className="flex min-h-[220px] flex-1 items-center overflow-x-auto px-2"><div className="mx-auto w-full min-w-[460px] max-w-[700px]"><DepGraph nodes={s.graph.nodes} edges={s.graph.edges} affected={finding?.affects ?? []} broken={finding?.brokenEdges ?? []} selected={nodeId} onSelect={(id) => { setNodeId(id); setTab("evidence"); }} state={gstate} facts={factCount} maxHeight={280} /></div></div>
            </div>
            <div className="flex shrink-0 flex-col justify-center gap-2 border-t border-line p-3 lg:w-[250px] lg:border-l lg:border-t-0">
              <p className="text-[12px] text-fg3">Before and after remediation</p>
              <Side v="head" label="As opened" /><Side v="fix" label="With the fix" />
            </div>
          </section>
          {/* change */}
          <section className="flex min-h-0 min-w-0 flex-1 flex-col border-b border-line xl:border-b-0" aria-label="Code change">
          <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-2.5">
            <p className="min-w-0 truncate text-[13px]"><span className="text-fg3">#{s.pr.number}</span> {s.pr.title}</p>
            <div role="tablist" aria-label="Diff view" className="flex shrink-0 gap-0.5 text-[11.5px]">{(["unified", "split"] as const).map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`h-6 rounded-[5px] px-1.5 capitalize ${mode === m ? "bg-active text-fg" : "text-fg3 hover:text-fg"}`}>{m}</button>)}</div>
          </div>
          <p className="mono px-3 text-[11px] text-fg3">{variant === "head" ? `${s.commits.base} → ${s.commits.head}` : `${s.commits.head} → ${s.commits.fix} · proposed fix`} · {LAB_REPO}</p>
          <div role="tablist" aria-label="Files" className="mt-2 flex shrink-0 gap-0.5 overflow-x-auto border-b border-line px-2">{s.files.map((x, i) => { const changed = before[x.path] !== after[x.path]; return <button key={x.path} role="tab" aria-selected={i === file} onClick={() => setFile(i)} className={`mono -mb-px flex h-8 shrink-0 items-center gap-1.5 border-b px-2 text-[11.5px] ${i === file ? "border-fg text-fg" : "border-transparent text-fg3 hover:text-fg"}`}>{x.path.split("/").pop()}{changed && <span className="h-1.5 w-1.5 rounded-full bg-warn" />}</button>; })}</div>
          <div className="min-h-[220px] flex-1 overflow-auto p-2 [&>*]:rounded-[8px] [&>*]:border-line"><Diff before={before[f.path]} after={after[f.path]} mode={mode} /></div>
        </section>

        </div>

        {/* inspector */}
        <aside id="explain" className="flex w-full shrink-0 flex-col xl:w-[340px]" aria-label="Inspector">
          <div role="tablist" aria-label="Inspector" className="flex shrink-0 gap-3.5 overflow-x-auto border-b border-line px-3 text-[12.5px]">{([["finding", "Finding"], ["evidence", "Evidence"], ["impact", "Impact"], ["criteria", "Criteria"], ["compare", "Compare"]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px h-9 shrink-0 border-b ${tab === id ? "border-fg text-fg" : "border-transparent text-fg3 hover:text-fg"}`}>{label}</button>)}</div>
          <div className="fade min-h-[260px] flex-1 overflow-y-auto p-3.5" key={tab}>
            {error && <p role="alert" className="mb-3 rounded-[8px] bg-risk-soft px-3 py-2 text-[12.5px] text-risk">The evaluation did not run: {error}</p>}
            {tab === "finding" && (<>
              {!result && !running && <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center text-fg3"><I.play size={18} /><p className="mt-2">Not evaluated at <span className="mono text-fg2">{s.commits[variant]}</span></p><p className="mt-1 flex items-center gap-1 text-[11.5px]">Press <span className="kbd">{MOD}</span><span className="kbd">↵</span> to run</p></div>}
              {running && <div aria-busy="true" className="space-y-2"><div className="skeleton h-4 w-3/4" /><div className="skeleton h-14" /><div className="skeleton h-20" /></div>}
              {result && !running && (finding ? (<div className="rise">
                <div className="flex items-start justify-between gap-2"><p className="text-[11.5px] text-risk">Serious · {s.family}</p><Sim /></div>
                <h2 className="mt-1 text-[14px] leading-snug">{finding.title}</h2>
                <details className="group mt-2 text-[12.5px] text-fg2"><summary className="cursor-pointer list-none"><span className="line-clamp-2 group-open:line-clamp-none">{finding.mechanism}</span><span className="text-[11.5px] text-fg3 group-open:hidden">More</span></summary></details>
                {finding.math && <div className="mt-3"><div className="flex h-1.5 overflow-hidden rounded-full bg-active"><div className="bg-fg3" style={{ width: `${(finding.math.available / finding.math.needed) * 100}%` }} /><div className="flex-1 bg-risk" /></div><p className="mono mt-1.5 text-[11px] text-fg3"><span className="text-fg">{finding.math.available}</span> available · <span className="text-risk">{finding.math.needed}</span> needed · {finding.math.label}</p></div>}
                <p className="mb-1 mt-4 text-[12px] text-fg3">Evidence cited</p>
                <ul>{finding.citations.map((c, i) => <li key={i}><button onClick={() => cite(c)} title={`${c.value}${c.observedAt ? ` · ${c.observedAt.slice(11, 16)} UTC` : ""}`} className="-mx-1.5 flex h-7 w-[calc(100%+12px)] items-center gap-2 rounded-[6px] px-1.5 text-left hover:bg-hover"><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${c.kind === "code" ? "bg-warn" : c.kind === "infrastructure" ? "bg-accentfg" : "bg-fg3"}`} /><span className="mono min-w-0 flex-1 truncate text-[11.5px]">{c.ref}</span><span className="shrink-0 text-[11px] text-fg3">{c.kind === "customer-stated" ? "stated" : c.kind}</span></button></li>)}</ul>
                <p className="mt-3 flex items-start gap-2 text-[12.5px]"><I.check size={13} className="mt-0.5 shrink-0 text-ok" /><span className="line-clamp-2" title={finding.suggestedFix}>{finding.suggestedFix}</span></p>
              </div>) : (<div className="rise">
                <div className="flex items-start justify-between gap-2"><p className="flex items-center gap-1.5 text-[11.5px] text-ok"><I.check size={12} />Cleared</p><Sim /></div>
                <h2 className="mt-1 text-[14px] leading-snug">No supported finding at <span className="mono text-[13px]">{s.commits[variant]}</span></h2>
                <p className="mt-2 text-[12.5px] text-fg2">The rule no longer has evidence for it. That is all this says: nothing found is not the same as safe.</p>
              </div>))}
              {result && !running && (<>
                <p id="decision" className="mt-4 border-t border-line pt-3 text-[12.5px]"><span className="text-fg3">Decision · </span>{finding ? "Hold the change and fix it." : variant === "fix" ? "Proceed with the fix; carry the unknowns into the pull request." : "Proceed."}</p>
              </>)}
            </>)}
            {tab === "evidence" && (<>
              <p className="mb-2 flex items-center justify-between gap-2 text-[12px] text-fg3"><span>{nodeId ? <>Recorded for <span className="text-fg">{s.graph.nodes.find((n) => n.id === nodeId)?.label}</span></> : "Snapshot · 09:12 UTC"}</span><Sim>Fixture</Sim></p>
              {shown.length === 0 ? <p className="rounded-[8px] border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-fg3">No fact is recorded for this node. A review could not cite it.</p> :
                <ul className="overflow-hidden rounded-[8px] border border-line">{shown.map((x) => { const cited = finding?.citations.some((c) => c.ref.includes(x.resource.split(":")[1] ?? x.resource)); return <li key={x.id} className={`flex items-start justify-between gap-3 border-b border-line px-2.5 py-2 last:border-0 ${cited ? "bg-warnsoft" : ""}`}><span className="min-w-0"><span className="mono block truncate text-[11px] text-fg3">{x.resource}</span><span className="block text-[12.5px]">{x.attribute}</span><span className="block text-[11px] text-fg3">{x.source}</span></span><span className="shrink-0 text-right"><span className="mono block text-[13px]">{x.value}</span><span className="mono text-[10.5px] text-fg3">{x.kind === "customer-stated" ? "customer-stated" : `${x.observedAt.slice(11, 16)} UTC`}</span></span></li>; })}</ul>}
            </>)}
            {tab === "impact" && (<>
              {result && <><p className="mb-1 text-[12px] text-fg3">Still unknown</p><ul className="mb-4 space-y-1 text-[12.5px] text-fg2">{result.unknowns.map((u) => <li key={u} className="flex gap-2"><span className="text-warn">?</span>{u}</li>)}</ul></>}
              {([["Staff engineer", s.customerExplanation], ["Engineering", s.engineeringImpact], ["Whoever owns availability", s.businessImpact]] as const).map(([k, t]) => <div key={k} className="mb-3 border-l-2 border-line2 pl-3"><p className="text-[11.5px] text-fg3">{k}</p><p className="text-[12.5px]">{t}</p></div>)}
              <p className="mb-1 mt-4 text-[12px] text-fg3">Limits of the evidence</p>
              <ul className="space-y-1 text-[12.5px] text-fg2">{s.limits.map((l) => <li key={l} className="flex gap-2"><span className="text-fg3">–</span>{l}</li>)}</ul>
              <p className="mono mt-3 text-[10.5px] text-fg3">{runs.length} run{runs.length === 1 ? "" : "s"} recorded · never overwritten · {ENGINE.toLowerCase()}</p>
              <p className="mt-3 text-[11.5px] text-fg3">Mechanics follow {s.docs.map((d, i) => <span key={d.url}>{i > 0 && ", "}<a className="text-accentfg hover:underline" href={d.url} target="_blank" rel="noreferrer noopener">{d.label}</a></span>)}.</p>
            </>)}
            {tab === "criteria" && (<>
              <p className="mb-2 text-[12px] text-fg3">A person passes a criterion. A simulated run never does; it can only be filed as evidence.</p>
              {ws.rooms.length === 0 ? <p className="rounded-[8px] border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-fg3">No evaluation exists in this workspace. Create one from a company in Discover.</p> : (<>
                <select aria-label="Evaluation" value={roomId} onChange={(e) => setRoomId(e.target.value)} className="h-8 w-full rounded-[6px] border border-line bg-panel px-2 text-[12.5px]"><option value="">Choose an evaluation…</option>{ws.rooms.map((r) => <option key={r.id} value={r.id}>{ws.missions.find((m) => m.id === r.missionId)?.company ?? r.id} · {r.status}</option>)}</select>
                {room && <ul className="mt-2">{room.criteria.map((c) => <li key={c.id} className="flex items-start gap-2 border-b border-line py-1.5 text-[12.5px] last:border-0"><span className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${c.state === "passed" ? "bg-ok" : c.state === "unverified" ? "border border-fg3" : "bg-risk"}`} /><span className="min-w-0 flex-1">{c.text}</span><span className="shrink-0 text-[11px] text-fg3">{c.state}</span></li>)}</ul>}
                <button disabled={!roomId || !result} onClick={() => void attach()} className="mt-3 h-8 w-full rounded-[6px] border border-line text-[12.5px] text-fg2 hover:border-line2 hover:text-fg disabled:opacity-40">Attach this run as simulated evidence</button>
              </>)}
            </>)}
            {tab === "compare" && (<>
              <p className="text-[12.5px] text-fg2">This finding rests on <span className="text-fg">a recorded fact about the running environment</span>. What each reviewer can cite, as Proofline&apos;s own comparison pages describe them:</p>
              <table className="mt-3 w-full text-[12px]"><thead><tr className="text-fg3"><th className="pb-1.5 text-left font-normal">Reviewer</th>{EVIDENCE_KINDS.map((k, i) => <th key={k} title={k} className={`w-7 pb-1.5 text-center font-normal ${i === 4 ? "text-accentfg" : ""}`}>{i + 1}</th>)}</tr></thead>
                <tbody>{POSITIONING.map((p) => <tr key={p.name} className="border-t border-line" title={p.note}><td className="py-1.5 pr-2"><a href={p.url} target="_blank" rel="noreferrer noopener" className={`hover:underline ${p.self ? "text-fg" : "text-fg2"}`}>{p.name}</a></td>{p.marks.map((mk, j) => <td key={j} className="text-center"><span className={`inline-block h-2 w-2 rounded-full ${mk ? (j === 4 ? "bg-accentfg" : "bg-fg2") : "border border-line2"}`} /></td>)}</tr>)}</tbody></table>
              <ol className="mt-3 space-y-0.5 text-[11.5px] text-fg3">{EVIDENCE_KINDS.map((k, i) => <li key={k} className={i === 4 ? "text-accentfg" : ""}>{i + 1} · {k}</li>)}</ol>
              <p className="mt-3 flex items-start gap-1.5 rounded-[8px] bg-warnsoft p-2.5 text-[11.5px] text-warn"><I.alert size={13} className="mt-px" />Not a measured comparison: no reviewer was run on this change, and column 5 is open to design partners only today.</p>
              <Link href="/prove/compare" className="mt-2 flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-line text-[12.5px] text-fg2 hover:border-line2 hover:text-fg">Measure it: import a side-by-side evaluation<I.chevron size={12} /></Link>
            </>)}
          </div>
        </aside>
      </div>
    </div>
  );
}
export default function ProvePage() { return <Suspense fallback={null}><Prove /></Suspense>; }
