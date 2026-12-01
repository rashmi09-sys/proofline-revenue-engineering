"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, Copy, Doc, Pill, day } from "@/components/ui";
import { Card, Drawer, Frame, SimBadge, Tip } from "@/components/kit";
import { CASES, issueDraft, type Category } from "@/lib/clinic";
import { uid } from "@/lib/reducer";

const TONE: Record<Category, "plain" | "lime" | "risk"> = { "Customer configuration": "plain", "Documented product limit": "lime", "Possible product defect": "risk" };
const DOTC: Record<Category, string> = { "Customer configuration": "bg-ink/50", "Documented product limit": "bg-lime ring-1 ring-ink/30", "Possible product defect": "bg-risk" };
const SHORT: Record<Category, string> = { "Customer configuration": "Configuration", "Documented product limit": "Product limit", "Possible product defect": "Possible defect" };

function Clinic() {
  const { ws, mutate } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const c = CASES.find((x) => x.id === params.get("c")) ?? CASES[0];
  const saved = ws?.cases.find((x) => x.id === c.id);
  const broken = Object.fromEntries(c.toggles.map((t) => [t.key, !t.fixed]));
  const [setup, setSetup] = useState<Record<string, boolean>>(saved?.setup ?? broken);
  const [filter, setFilter] = useState<Category | "All">("All");
  const [drawer, setDrawer] = useState<"runbook" | "customer" | "engineering" | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { setSetup(saved?.setup ?? broken); /* reset when the case changes */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id]);
  if (!ws) return null;
  const out = c.run(setup);
  const retest = async () => {
    setTick((t) => t + 1);
    const run = { id: uid("r"), at: new Date().toISOString(), exit: out.exit, ok: out.ok };
    if (!saved) await mutate({ type: "add", collection: "cases", item: { id: c.id, setup, runs: [run], status: out.ok ? "resolved" : "open" } }, out.ok ? "Retest passed. Case resolved." : "Reproduced. Still failing.");
    else { await mutate({ type: "sub.add", collection: "cases", id: c.id, list: "runs", item: run }); await mutate({ type: "patch", collection: "cases", id: c.id, patch: { setup, status: out.ok ? "resolved" : saved.status === "escalated" ? "escalated" : "open" } }, out.ok ? "Retest passed. Case resolved." : "Reproduced. Still failing."); }
  };
  const escalate = async () => {
    if (!saved) await mutate({ type: "add", collection: "cases", item: { id: c.id, setup, runs: [], status: "escalated" } }, "Marked escalated"); else await mutate({ type: "patch", collection: "cases", id: c.id, patch: { status: "escalated" } }, "Marked escalated");
  };
  const list = CASES.filter((x) => filter === "All" || x.category === filter);
  const runs = saved?.runs ?? [];
  const changed = c.toggles.some((t) => Boolean(setup[t.key]) !== !t.fixed);
  const stage = saved?.status === "resolved" ? 4 : saved?.status === "escalated" ? 4 : runs.length ? (changed ? 3 : 2) : changed ? 2 : 1;
  const STEPS = ["Classify", "Reproduce", "Change setup", "Retest", saved?.status === "escalated" ? "Escalated" : "Resolve"];
  const lines = [...(out.stdout ? out.stdout.split("\n").map((t) => ({ t, err: false })) : []), ...(out.stderr ? out.stderr.split("\n").map((t) => ({ t, err: true })) : [])];

  return (
    <Frame stage="Prove" title="Integration clinic" purpose="Sort it, reproduce it, then fix it or hand engineering a case." action={<><SimBadge>Simulated reproduction</SimBadge><Btn kind="primary" onClick={() => void retest()}>Run and record</Btn></>}>
      <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
        <Card pad={false} className="no-print self-start" title="Cases" action={<span className="num">{list.length}</span>}>
          <div className="flex flex-wrap gap-1 border-b border-line p-2">{(["All", "Customer configuration", "Documented product limit", "Possible product defect"] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${filter === f ? "border-ink bg-solid text-white" : "border-line hover:border-ink/50"}`}>{f !== "All" && <i className={`h-1.5 w-1.5 rounded-full ${DOTC[f]}`} />}{f === "All" ? "All" : SHORT[f]}</button>)}</div>
          <ul className="max-h-[230px] overflow-y-auto p-1 lg:max-h-[520px]">{list.map((x) => { const st = ws.cases.find((k) => k.id === x.id)?.status; return (
            <li key={x.id}><button onClick={() => router.replace(`/clinic?c=${x.id}`, { scroll: false })} aria-current={x.id === c.id} title={x.area} className={`flex w-full items-start gap-2 rounded-[6px] px-2 py-1.5 text-left text-[12.5px] leading-snug transition-colors duration-150 hover:bg-page ${x.id === c.id ? "bg-quiet font-medium" : ""}`}>
              <i className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${DOTC[x.category]}`} /><span className="min-w-0 flex-1">{x.title}</span>{st && <i title={st} className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${st === "resolved" ? "bg-go" : st === "escalated" ? "bg-risk" : "bg-muted"}`} />}
            </button></li>); })}</ul>
        </Card>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><p className="flex flex-wrap items-center gap-2"><Pill tone={TONE[c.category]}>{c.category}</Pill><span className="mono text-[10.5px] uppercase tracking-wide text-muted">{c.area}</span></p><h2 className="mt-1 text-[19px] leading-tight">{c.title}</h2></div>
            <div className="no-print flex flex-wrap gap-1.5"><Btn small onClick={() => setDrawer("runbook")}>Runbook</Btn><Btn small onClick={() => setDrawer("customer")}>Customer reply</Btn><Btn small onClick={() => setDrawer("engineering")}>Engineering case</Btn></div>
          </div>

          <ol className="grid grid-cols-5 rounded-[10px] border border-line bg-surface px-2 py-2.5" aria-label="Diagnostic steps">
            {STEPS.map((sName, i) => <li key={sName} className="relative text-center">
              {i > 0 && <span className={`absolute right-1/2 top-[7px] h-0.5 w-full ${i <= stage ? "bg-go" : "bg-quiet"}`} aria-hidden />}
              <span className={`relative mx-auto block h-4 w-4 rounded-full border-2 ${i < stage || (i === 4 && stage === 4) ? (i === 4 && saved?.status === "escalated" ? "border-risk bg-risk" : "border-go bg-go") : i === stage ? "border-go bg-surface ring-4 ring-lime/50" : "border-line bg-surface"}`} />
              <span className={`mt-1 block text-[11.5px] ${i === stage ? "font-medium" : "text-muted"}`}>{sName}</span>
            </li>)}
          </ol>

          <div className="overflow-hidden rounded-[10px] border border-ink bg-term text-[#e8e6e1] shadow-sm">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-white/10 px-3 py-2">
              <span className="flex gap-1.5" aria-hidden><i className="h-2.5 w-2.5 rounded-full bg-white/20" /><i className="h-2.5 w-2.5 rounded-full bg-white/20" /><i className="h-2.5 w-2.5 rounded-full bg-white/20" /></span>
              <span className="mono text-[10.5px] uppercase tracking-[0.12em] text-lime">simulated terminal · not a real organisation</span>
              <span className={`mono ml-auto rounded-[4px] px-1.5 text-[11px] ${out.ok ? "bg-go text-white" : "bg-risk text-white"}`}>exit {out.exit}</span>
            </div>
            <div className="border-b border-white/10 px-3 py-2">
              <p className="mono mb-1.5 text-[10px] uppercase tracking-[0.1em] text-white/50">Setup · toggle and rerun</p>
              <div className="flex flex-wrap gap-1.5">{c.toggles.map((t) => <label key={t.key} className={`mono flex cursor-pointer items-center gap-2 rounded-[6px] border px-2 py-1 text-[11.5px] transition-colors duration-150 ${setup[t.key] ? "border-lime/60 bg-lime/15 text-lime" : "border-white/20 text-white/70 hover:border-white/50"}`}><input type="checkbox" className="accent-[#5e6ad2]" checked={Boolean(setup[t.key])} onChange={(e) => { setSetup({ ...setup, [t.key]: e.target.checked }); setTick((x) => x + 1); }} />{t.label}</label>)}</div>
            </div>
            <div key={`${c.id}-${tick}`} className="type-in mono min-h-[132px] overflow-x-auto px-3 py-3 text-[12px] leading-[1.7]" aria-live="polite">
              <div><span className="text-lime">$ </span>{out.command}</div>
              {lines.map((l, i) => <div key={i} style={{ animationDelay: `${(i + 1) * 70}ms` }} className={`whitespace-pre ${l.err ? "text-[#ff9d8a]" : ""}`}>{l.t || " "}</div>)}
              <div style={{ animationDelay: `${(lines.length + 1) * 70}ms` }} className={out.ok ? "text-lime" : "text-[#ff9d8a]"}>{out.ok ? "✓ passes" : "✗ fails"}</div>
            </div>
            {out.request && <details className="border-t border-white/10 px-3 py-2"><summary className="mono cursor-pointer list-none text-[11px] text-white/60 hover:text-white">request / response</summary><div className="mt-2 grid gap-2 sm:grid-cols-2"><pre className="mono overflow-x-auto rounded-[6px] bg-black/30 p-2.5 text-[11px] leading-[1.55]">{out.request}</pre><pre className="mono overflow-x-auto rounded-[6px] bg-black/30 p-2.5 text-[11px] leading-[1.55]">{out.response}</pre></div></details>}
            <div className="no-print flex flex-wrap gap-2 border-t border-white/10 px-3 py-2">
              <button onClick={() => void retest()} className="rounded-[6px] bg-lime px-3 py-1 text-[12.5px] font-medium text-ink hover:bg-white">Run and record</button>
              <button onClick={() => { setSetup(broken); setTick((x) => x + 1); }} className="rounded-[6px] border border-white/25 px-3 py-1 text-[12.5px] hover:border-white/60">Restore failing setup</button>
              <button onClick={() => void escalate()} className="rounded-[6px] border border-[#ff9d8a]/50 px-3 py-1 text-[12.5px] text-[#ff9d8a] hover:border-[#ff9d8a]">Escalate</button>
            </div>
          </div>

          <Card title="Resolution timeline" action={saved ? <Pill tone={saved.status === "resolved" ? "go" : saved.status === "escalated" ? "risk" : "plain"}>{saved.status}</Pill> : <span>not run in this environment</span>}>
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              <Tip text={c.symptom}><span tabIndex={0} className="mono shrink-0 rounded-full border border-line px-2 py-0.5 text-[11px]">symptom</span></Tip>
              {[...runs].reverse().map((r) => <span key={r.id} className="flex shrink-0 items-center gap-1"><i className="h-px w-5 bg-line" /><Tip text={`${day(r.at)} ${r.at.slice(11, 19)} UTC · exit ${r.exit}`}><span tabIndex={0} className={`mono rounded-full px-2 py-0.5 text-[11px] text-white ${r.ok ? "bg-go" : "bg-risk"}`}>{r.ok ? "pass" : "fail"}</span></Tip></span>)}
              <span className="flex shrink-0 items-center gap-1"><i className="h-px w-5 bg-line" /><span className={`mono rounded-full border border-dashed px-2 py-0.5 text-[11px] ${saved?.status === "resolved" ? "border-go text-go" : saved?.status === "escalated" ? "border-risk text-risk" : "border-line text-muted"}`}>{saved?.status === "resolved" ? "resolved" : saved?.status === "escalated" ? "with engineering" : "open"}</span></span>
            </div>
            <p className="mt-3 text-[13.5px]"><span className="mono mr-2 text-[10.5px] uppercase tracking-wide text-go">Fix</span>{c.resolution}</p>
          </Card>
        </div>
      </div>

      <Drawer open={drawer === "runbook"} onClose={() => setDrawer(null)} title="Runbook" kicker={c.title} wide>
        <p className="text-muted">{c.symptom}</p>
        <div><h3 className="mb-1 text-[13px]">Setup checklist</h3><ul className="list-disc space-y-0.5 pl-4">{c.checklist.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div><h3 className="mb-1 text-[13px]">Reproduce</h3><ol className="list-decimal space-y-0.5 pl-5">{c.steps.map((x) => <li key={x}>{x}</li>)}</ol></div>
        <div><h3 className="mb-1 text-[13px]">When to escalate</h3><p>{c.escalate}</p></div>
        <a className="mono text-[11.5px] text-go underline decoration-go/30 underline-offset-2" href={c.doc} target="_blank" rel="noreferrer noopener">{c.doc.replace("https://", "")}</a>
        <p className="text-[12px] text-muted">Commands, exit codes and messages are reconstructed from Proofline&apos;s CLI, CI and authentication documentation. None was captured from a real organisation; no credentials are used or requested.</p>
      </Drawer>
      <Drawer open={drawer === "customer"} onClose={() => setDrawer(null)} title="What I would tell the customer" kicker="Draft · nothing is sent from this application">
        <p className="whitespace-pre-wrap rounded-[8px] border border-line bg-page p-3">{c.customerDraft}</p><Copy text={c.customerDraft} />
      </Drawer>
      <Drawer open={drawer === "engineering"} onClose={() => setDrawer(null)} title="Case for engineering" kicker="Reproducible, from the current setup" wide>
        <Doc text={issueDraft(c, out)} /><Copy text={issueDraft(c, out)} />
      </Drawer>
    </Frame>
  );
}
export default function ClinicPage() { return <Suspense fallback={null}><Clinic /></Suspense>; }
