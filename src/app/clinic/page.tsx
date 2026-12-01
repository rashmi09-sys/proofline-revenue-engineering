"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, Copy, Doc, Note, Page, Pill, Sec, Term, day } from "@/components/ui";
import { CASES, issueDraft, type Category } from "@/lib/clinic";
import { uid } from "@/lib/reducer";

const TONE: Record<Category, "plain" | "lime" | "risk"> = { "Customer configuration": "plain", "Documented product limit": "lime", "Possible product defect": "risk" };

function Clinic() {
  const { ws, mutate } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const c = CASES.find((x) => x.id === params.get("c")) ?? CASES[0];
  const saved = ws?.cases.find((x) => x.id === c.id);
  const broken = Object.fromEntries(c.toggles.map((t) => [t.key, !t.fixed]));
  const [setup, setSetup] = useState<Record<string, boolean>>(saved?.setup ?? broken);
  const [filter, setFilter] = useState<Category | "All">("All");
  useEffect(() => { setSetup(saved?.setup ?? broken); /* reset when the case changes */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id]);
  if (!ws) return null;
  const out = c.run(setup);
  const retest = async () => {
    const run = { id: uid("r"), at: new Date().toISOString(), exit: out.exit, ok: out.ok };
    if (!saved) await mutate({ type: "add", collection: "cases", item: { id: c.id, setup, runs: [run], status: out.ok ? "resolved" : "open" } }, out.ok ? "Retest passed. Case resolved." : "Reproduced. Still failing.");
    else { await mutate({ type: "sub.add", collection: "cases", id: c.id, list: "runs", item: run }); await mutate({ type: "patch", collection: "cases", id: c.id, patch: { setup, status: out.ok ? "resolved" : saved.status === "escalated" ? "escalated" : "open" } }, out.ok ? "Retest passed. Case resolved." : "Reproduced. Still failing."); }
  };
  const escalate = async () => {
    if (!saved) await mutate({ type: "add", collection: "cases", item: { id: c.id, setup, runs: [], status: "escalated" } }, "Marked escalated"); else await mutate({ type: "patch", collection: "cases", id: c.id, patch: { status: "escalated" } }, "Marked escalated");
  };
  const list = CASES.filter((x) => filter === "All" || x.category === filter);

  return (
    <Page kicker="Prove" title="Integration clinic" lede="When an evaluation stalls on setup, I fix it or I hand engineering a case they can reproduce. Every case is sorted into one of three kinds first, because they need different conversations.">
      <Note><strong className="font-medium text-ink">Reproductions are simulated.</strong> Commands, exit codes and messages are reconstructed from Proofline&apos;s CLI, CI and authentication documentation. None was captured from a real organisation, and no credentials are used or requested.</Note>
      <div className="mt-6 grid gap-x-10 lg:grid-cols-[300px_1fr]">
        <aside className="no-print mb-6 min-w-0">
          <div className="mb-2 flex flex-wrap gap-1">{(["All", "Customer configuration", "Documented product limit", "Possible product defect"] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`rounded-[4px] border px-2 py-0.5 text-[11.5px] ${filter === f ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-ink/50"}`}>{f === "All" ? "All" : f.split(" ").slice(-1)[0]}</button>)}</div>
          <ul className="divide-y divide-line border-y border-line">{list.map((x) => { const st = ws.cases.find((k) => k.id === x.id)?.status; return (
            <li key={x.id}><button onClick={() => router.replace(`/clinic?c=${x.id}`, { scroll: false })} aria-current={x.id === c.id} className={`w-full px-2 py-2 text-left transition-colors duration-150 hover:bg-surface ${x.id === c.id ? "bg-surface shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}>
              <span className="mono block text-[10px] uppercase tracking-wide text-muted">{x.area}</span><span className="block text-[13px] leading-snug">{x.title}</span>
              <span className="mt-1 flex gap-1"><Pill tone={TONE[x.category]}>{x.category}</Pill>{st && <Pill tone={st === "resolved" ? "go" : st === "escalated" ? "risk" : "plain"}>{st}</Pill>}</span>
            </button></li>); })}</ul>
        </aside>

        <div className="min-w-0">
          <div className="mb-5"><p className="mono text-[10.5px] uppercase tracking-wide text-muted">{c.area}</p><h2 className="text-[21px] leading-tight">{c.title}</h2><p className="mt-1 text-[14px] text-muted">{c.symptom}</p>
            <p className="mt-2 flex flex-wrap items-center gap-2"><Pill tone={TONE[c.category]}>{c.category}</Pill><a className="mono text-[11.5px] text-go underline decoration-go/30 underline-offset-2" href={c.doc} target="_blank" rel="noreferrer noopener">{c.doc.replace("https://", "")}</a></p></div>
          <div className="grid gap-x-8 xl:grid-cols-2">
            <div className="min-w-0">
              <Sec n="01" title="Setup checklist"><ul className="list-disc space-y-0.5 pl-4 text-[13.5px]">{c.checklist.map((x) => <li key={x}>{x}</li>)}</ul></Sec>
              <Sec n="02" title="Reproduce"><ol className="list-decimal space-y-0.5 pl-5 text-[13.5px]">{c.steps.map((x) => <li key={x}>{x}</li>)}</ol></Sec>
              <Sec n="03" title="Change the setup and retest">
                <ul className="space-y-1.5">{c.toggles.map((t) => <li key={t.key}><label className="flex cursor-pointer items-start gap-2 text-[13.5px]"><input type="checkbox" className="mt-1 accent-[#0c3b26]" checked={Boolean(setup[t.key])} onChange={(e) => setSetup({ ...setup, [t.key]: e.target.checked })} />{t.label}</label></li>)}</ul>
                <div className="no-print mt-3 flex flex-wrap gap-2"><Btn kind="primary" onClick={() => void retest()}>Run and record</Btn><Btn onClick={() => setSetup(broken)}>Restore failing setup</Btn><Btn kind="danger" onClick={() => void escalate()}>Escalate</Btn></div>
              </Sec>
              <Sec n="04" title="Resolution"><p className="text-[13.5px]">{c.resolution}</p><p className="mt-2 text-[13px] text-muted"><span className="font-medium text-ink">When to escalate.</span> {c.escalate}</p></Sec>
            </div>
            <div className="min-w-0">
              <Sec n="05" title="Command output" aside={out.ok ? <Pill tone="go">passes</Pill> : <Pill tone="risk">fails</Pill>}>
                <Term command={out.command} exit={out.exit} stdout={out.stdout} stderr={out.stderr} />
                {out.request && <div className="mt-2 grid gap-2 sm:grid-cols-2"><div><p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Request</p><pre className="mono overflow-x-auto rounded-[6px] border border-line bg-surface p-2.5 text-[11.5px] leading-[1.55]">{out.request}</pre></div><div><p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Response</p><pre className="mono overflow-x-auto rounded-[6px] border border-line bg-surface p-2.5 text-[11.5px] leading-[1.55]">{out.response}</pre></div></div>}
              </Sec>
              <Sec n="06" title="Retest history">{!saved || saved.runs.length === 0 ? <p className="text-[13px] text-muted">Not run yet in this environment.</p> : <ul className="mono divide-y divide-line rounded-[6px] border border-line bg-surface text-[11.5px]">{saved.runs.slice(0, 6).map((r) => <li key={r.id} className="flex justify-between px-3 py-1.5"><span>{day(r.at)} {r.at.slice(11, 19)}</span><span className={r.ok ? "text-go" : "text-risk"}>exit {r.exit} · {r.ok ? "pass" : "fail"}</span></li>)}</ul>}</Sec>
              <Sec n="07" title="What I would tell the customer" aside={<Copy text={c.customerDraft} />}><p className="whitespace-pre-wrap rounded-[6px] border border-line bg-surface p-3 text-[13.5px]">{c.customerDraft}</p><p className="mt-1 text-[12px] text-muted">A draft. Nothing is sent from this application.</p></Sec>
              <Sec n="08" title="Case for engineering" aside={<Copy text={issueDraft(c, out)} />}><Doc text={issueDraft(c, out)} /></Sec>
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}
export default function ClinicPage() { return <Suspense fallback={null}><Clinic /></Suspense>; }
