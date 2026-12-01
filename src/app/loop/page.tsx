"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Copy, Doc, Note, Page, Pill, Sec, day, field, lab } from "@/components/ui";
import { FEEDBACK_KINDS, type Feedback } from "@/lib/types";
import { engineeringIssue } from "@/lib/reports";
import { uid } from "@/lib/reducer";
import { U } from "@/lib/sources";

const IMPACT_ORDER = ["blocks purchase", "blocks evaluation", "slows adoption", "weakens positioning"];

function Loop() {
  const { ws, mutate, env } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const [form, setForm] = useState({ kind: FEEDBACK_KINDS[2] as Feedback["kind"], text: "", source: "", cluster: "" });
  const [err, setErr] = useState("");
  if (!ws) return null;
  const ranked = ws.clusters.map((c) => ({ c, items: ws.feedback.filter((f) => f.cluster === c.id) })).sort((a, b) => IMPACT_ORDER.indexOf(a.c.impact) - IMPACT_ORDER.indexOf(b.c.impact) || b.items.length - a.items.length);
  const cur = ranked.find((r) => r.c.id === params.get("c")) ?? ranked[0];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.text.trim().length < 15) return setErr("Describe what happened in a sentence.");
    if (!form.source.trim()) return setErr("Say who it came from. Feedback without a source cannot be weighed.");
    setErr("");
    let cluster = form.cluster;
    if (!cluster) { cluster = uid("c"); await mutate({ type: "add", collection: "clusters", item: { id: cluster, title: form.text.trim().slice(0, 70), impact: "slows adoption", scope: "Not scoped", status: "new", nextStep: "", prUrl: "" } }); }
    const ok = await mutate({ type: "add", collection: "feedback", item: { id: uid("f"), at: new Date().toISOString(), kind: form.kind, text: form.text.trim(), basis: env === "demo" ? "simulated" : "customer", source: form.source.trim(), url: "", cluster } }, "Feedback captured");
    if (ok) { setForm({ ...form, text: "", source: "" }); router.replace(`/loop?c=${cluster}`, { scroll: false }); }
  };
  const issue = cur ? engineeringIssue(cur.c, cur.items) : "";
  return (
    <Page kicker="Convert" title="Customer-to-product feedback loop" lede="What customers and evaluations teach, turned into something engineering can act on: clustered, counted, weighed by what it costs commercially, and handed over as a reproducible issue.">
      {env === "live" && <Note>No customer has been spoken to, so nothing here is customer feedback yet. The clusters are seeded from what Proofline&apos;s own pages state and from reading public repositories, and are labelled that way. They are the questions I would bring to week one.</Note>}
      <div className="mt-6 grid gap-x-10 lg:grid-cols-[1fr_1.2fr]">
        <div className="min-w-0">
          <Sec n="01" title="Prioritisation" aside={<span>By commercial impact, then evidence count</span>}>
            <ul className="divide-y divide-line border-b border-line">{ranked.map(({ c, items }) => (
              <li key={c.id}><button onClick={() => router.replace(`/loop?c=${c.id}`, { scroll: false })} className={`grid w-full grid-cols-[1fr_auto] gap-x-3 px-2 py-2.5 text-left hover:bg-surface ${cur?.c.id === c.id ? "bg-surface shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}>
                <span><span className="block text-[13.5px] font-medium leading-snug">{c.title}</span><span className="mt-1 flex flex-wrap gap-1"><Pill tone={c.impact.startsWith("blocks") ? "risk" : "plain"}>{c.impact}</Pill><Pill>{c.status}</Pill>{c.prUrl && <Pill tone="go">pull request linked</Pill>}</span></span>
                <span className="num text-right"><span className="font-display text-[18px] font-semibold leading-none">{items.length}</span><span className="block text-[10.5px] text-muted">evidence</span></span>
              </button></li>))}</ul>
          </Sec>
          <Sec n="02" title="Capture feedback">
            <form onSubmit={submit} className="space-y-2">
              <div className="grid grid-cols-2 gap-2"><div><label htmlFor="fk" className={lab}>Kind</label><select id="fk" className={field} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Feedback["kind"] })}>{FEEDBACK_KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
                <div><label htmlFor="fc" className={lab}>Cluster</label><select id="fc" className={field} value={form.cluster} onChange={(e) => setForm({ ...form, cluster: e.target.value })}><option value="">New cluster</option>{ws.clusters.map((c) => <option key={c.id} value={c.id}>{c.title.slice(0, 44)}</option>)}</select></div></div>
              <div><label htmlFor="ft" className={lab}>What happened</label><textarea id="ft" rows={2} className={field} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></div>
              <div><label htmlFor="fs" className={lab}>Who it came from</label><input id="fs" className={field} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="Account and role" /></div>
              {err && <p role="alert" className="text-[12.5px] text-risk">{err}</p>}
              <Btn type="submit" kind="primary">Capture</Btn>
            </form>
          </Sec>
          <Sec n="03" title="Contributions">
            <ul className="space-y-3 text-[13.5px]">
              <li><a className="font-medium text-go underline decoration-go/30 underline-offset-2" href={U.pr75} target="_blank" rel="noreferrer noopener">prooflinedev/cli pull request #75</a>: review filters for the CLI. <Pill>open</Pill><p className="text-[12.5px] text-muted">Checked on 1 December 2026: open, one commit, no reviews, not merged. Listed as work submitted, not as work accepted.</p></li>
              <li><span className="font-medium">Local, not submitted:</span> a job-summary step that explains <span className="mono text-[12px]">proofline ci review</span> results. <Pill tone="lime">local diff</Pill><p className="text-[12.5px] text-muted">In <span className="mono">contrib/ci-summary</span> with tests and a review-ready patch. No external pull request has been opened; that needs your say-so.</p></li>
            </ul>
          </Sec>
        </div>
        {cur && (
          <div className="min-w-0" key={cur.c.id}>
            <Sec n="04" title={cur.c.title} aside={<Pill tone={cur.c.impact.startsWith("blocks") ? "risk" : "plain"}>{cur.c.impact}</Pill>}>
              <div className="grid gap-2 sm:grid-cols-3">
                <div><label htmlFor="ci" className={lab}>Commercial impact</label><select id="ci" className={field} value={cur.c.impact} onChange={(e) => void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { impact: e.target.value } }, "Impact updated")}>{IMPACT_ORDER.map((i) => <option key={i}>{i}</option>)}</select></div>
                <div><label htmlFor="cs" className={lab}>Status</label><select id="cs" className={field} value={cur.c.status} onChange={(e) => void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { status: e.target.value } }, "Status updated")}>{["new", "raised with founder", "planned", "shipped", "declined"].map((i) => <option key={i}>{i}</option>)}</select></div>
                <div><label htmlFor="cp" className={lab}>Linked pull request</label><input id="cp" className={`${field} mono text-[12px]`} placeholder="https://github.com/…" defaultValue={cur.c.prUrl} onBlur={(e) => e.target.value !== cur.c.prUrl && void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { prUrl: e.target.value } }, "Pull request linked")} /></div>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2"><div><label htmlFor="csc" className={lab}>Technical scope</label><input id="csc" className={field} defaultValue={cur.c.scope} onBlur={(e) => e.target.value !== cur.c.scope && void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { scope: e.target.value } }, "Saved")} /></div><div><label htmlFor="cn" className={lab}>Proposed next step</label><input id="cn" className={field} defaultValue={cur.c.nextStep} onBlur={(e) => e.target.value !== cur.c.nextStep && void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { nextStep: e.target.value } }, "Saved")} /></div></div>
            </Sec>
            <Sec n="05" title="Evidence" aside={<span>{cur.items.length} item{cur.items.length === 1 ? "" : "s"} · {new Set(cur.items.map((i) => i.source)).size} source{new Set(cur.items.map((i) => i.source)).size === 1 ? "" : "s"}</span>}>
              {cur.items.length === 0 ? <p className="text-[13.5px] text-muted">No evidence attached yet.</p> : <ul className="divide-y divide-line text-[13.5px]">{cur.items.map((f) => <li key={f.id} className="py-2"><p>{f.text}</p><p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted"><BasisTag basis={f.basis} /><span>{f.kind} · {f.source} · {day(f.at)}</span>{f.url.startsWith("http") && <a className="mono text-go underline decoration-go/30 underline-offset-2" href={f.url} target="_blank" rel="noreferrer noopener">source</a>}</p></li>)}</ul>}
            </Sec>
            <Sec n="06" title="Issue for engineering" aside={<Copy text={issue} />}><Doc text={issue} /></Sec>
          </div>)}
      </div>
    </Page>
  );
}
export default function LoopPage() { return <Suspense fallback={null}><Loop /></Suspense>; }
