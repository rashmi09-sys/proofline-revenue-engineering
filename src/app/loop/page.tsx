"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Copy, Doc, Pill, day, field, lab } from "@/components/ui";
import { Card, Drawer, Frame, Tip } from "@/components/kit";
import { FEEDBACK_KINDS, type Feedback } from "@/lib/types";
import { engineeringIssue } from "@/lib/reports";
import { uid } from "@/lib/reducer";
import { U } from "@/lib/sources";

const IMPACT_ORDER = ["blocks purchase", "blocks evaluation", "slows adoption", "weakens positioning"];
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

function Loop() {
  const { ws, mutate, env } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const [form, setForm] = useState({ kind: FEEDBACK_KINDS[2] as Feedback["kind"], text: "", source: "", cluster: "" });
  const [err, setErr] = useState("");
  const [drawer, setDrawer] = useState<"capture" | "cluster" | "contrib" | null>(params.get("c") ? "cluster" : null);
  const [hover, setHover] = useState<string | null>(null);
  if (!ws) return null;
  const ranked = ws.clusters.map((c) => ({ c, items: ws.feedback.filter((f) => f.cluster === c.id) })).sort((a, b) => IMPACT_ORDER.indexOf(a.c.impact) - IMPACT_ORDER.indexOf(b.c.impact) || b.items.length - a.items.length);
  const cur = ranked.find((r) => r.c.id === params.get("c")) ?? ranked[0];
  const pick = (id: string) => { router.replace(`/loop?c=${id}`, { scroll: false }); setDrawer("cluster"); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.text.trim().length < 15) return setErr("Describe what happened in a sentence.");
    if (!form.source.trim()) return setErr("Say who it came from. Feedback without a source cannot be weighed.");
    setErr("");
    let cluster = form.cluster;
    if (!cluster) { cluster = uid("c"); await mutate({ type: "add", collection: "clusters", item: { id: cluster, title: form.text.trim().slice(0, 70), impact: "slows adoption", scope: "Not scoped", status: "new", nextStep: "", prUrl: "" } }); }
    const ok = await mutate({ type: "add", collection: "feedback", item: { id: uid("f"), at: new Date().toISOString(), kind: form.kind, text: form.text.trim(), basis: env === "demo" ? "simulated" : "customer", source: form.source.trim(), url: "", cluster } }, "Feedback captured");
    if (ok) { setForm({ ...form, text: "", source: "" }); router.replace(`/loop?c=${cluster}`, { scroll: false }); setDrawer("cluster"); }
  };
  const issue = cur ? engineeringIssue(cur.c, cur.items) : "";
  const kinds = FEEDBACK_KINDS.filter((k) => ws.feedback.some((f) => f.kind === k));
  const impacts = IMPACT_ORDER.filter((i) => ws.clusters.some((c) => c.impact === i));
  const RH = 46, H = Math.max(kinds.length, ranked.length, impacts.length) * RH + 10;
  const yOf = (i: number, n: number) => 5 + ((H - 10) / n) * (i + 0.5);
  const focus = hover ?? (drawer === "cluster" ? cur?.c.id : null);
  const curve = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;

  return (
    <Frame stage="Convert" title="Feedback loop" purpose="What blocks a sale, traced to the product change that would unblock it." action={<><Btn onClick={() => setDrawer("contrib")}>Contributions</Btn><Btn kind="primary" onClick={() => setDrawer("capture")}>Capture feedback</Btn></>}>
      <Card title="Signal → product priority → commercial impact" action={<span>{env === "live" ? "seeded from documentation and public repositories · no customer feedback yet" : "includes simulated feedback"}</span>} pad={false}>
        <div className="hidden p-3 md:block">
          <svg viewBox={`0 0 960 ${H}`} className="w-full" role="group" aria-label="Flow from feedback signals through product priorities to commercial impact">
            {ranked.map(({ c, items }, ci) => { const cy = yOf(ci, ranked.length); const on = !focus || focus === c.id; return (
              <g key={c.id} opacity={on ? 1 : 0.18}>
                {kinds.map((k, ki) => { const n = items.filter((f) => f.kind === k).length; return n ? <path key={k} d={curve(190, yOf(ki, kinds.length), 330, cy)} fill="none" stroke="var(--accent)" strokeOpacity="0.55" strokeWidth={1 + n * 1.6} /> : null; })}
                <path d={curve(650, cy, 790, yOf(impacts.indexOf(c.impact), impacts.length))} fill="none" stroke={c.impact.startsWith("blocks") ? "var(--risk)" : "var(--text-3)"} strokeOpacity="0.6" strokeWidth={1.5 + items.length * 1.2} />
              </g>); })}
            {kinds.map((k, i) => { const n = ws.feedback.filter((f) => f.kind === k).length; return <g key={k}><rect x="0" y={yOf(i, kinds.length) - 15} width="190" height="30" rx="6" fill="var(--panel)" stroke="var(--line-2)" /><text x="10" y={yOf(i, kinds.length) + 4} fontSize="12" fill="var(--text)">{k}</text><text x="180" y={yOf(i, kinds.length) + 4} fontSize="11" textAnchor="end" className="mono" fill="var(--text-2)">{n}</text></g>; })}
            {ranked.map(({ c, items }, i) => { const y = yOf(i, ranked.length); const sel = focus === c.id; return (
              <g key={c.id} tabIndex={0} role="button" aria-label={`${c.title}: ${c.impact}, ${items.length} evidence`} onClick={() => pick(c.id)} onKeyDown={(e) => e.key === "Enter" && pick(c.id)} onMouseEnter={() => setHover(c.id)} onMouseLeave={() => setHover(null)} className="cursor-pointer outline-none">
                <rect x="330" y={y - 18} width="320" height="36" rx="7" fill={sel ? "var(--accent-soft)" : "var(--raised)"} stroke={sel ? "var(--accent)" : "var(--line-2)"} strokeWidth={sel ? 1.8 : 1} />
                <text x="342" y={y + 4} fontSize="12.5" fontWeight="500" fill="var(--text)">{cut(c.title, 40)}</text>
                <circle cx="632" cy={y} r="10" fill={c.impact.startsWith("blocks") ? "var(--risk)" : "var(--text-2)"} /><text x="632" y={y + 4} fontSize="11" textAnchor="middle" fontWeight="600" fill="var(--raised)">{items.length}</text>
                {c.prUrl && <circle cx="336" cy={y - 14} r="4" fill="var(--accent-solid)" stroke="var(--accent)" />}
              </g>); })}
            {impacts.map((im, i) => { const n = ws.clusters.filter((c) => c.impact === im).length; const y = yOf(i, impacts.length); return <g key={im}><rect x="790" y={y - 20} width="170" height="40" rx="7" fill={im.startsWith("blocks") ? "var(--risk-soft)" : "var(--hover)"} stroke={im.startsWith("blocks") ? "var(--risk)" : "var(--line-2)"} /><text x="802" y={y - 2} fontSize="12.5" fontWeight="600" fill={im.startsWith("blocks") ? "var(--risk)" : "var(--text)"}>{im}</text><text x="802" y={y + 13} fontSize="10.5" className="mono" fill="var(--text-2)">{n} priorit{n === 1 ? "y" : "ies"}</text></g>; })}
          </svg>
        </div>
        <ul className="divide-y divide-line md:hidden">{ranked.map(({ c, items }) => <li key={c.id}><button onClick={() => pick(c.id)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left"><span className="min-w-0"><span className="block text-[13px] font-medium leading-snug">{c.title}</span><Pill tone={c.impact.startsWith("blocks") ? "risk" : "plain"}>{c.impact}</Pill></span><span className="num font-display text-[17px] font-semibold">{items.length}</span></button></li>)}</ul>
        <p className="border-t border-line px-4 py-2 text-[11.5px] text-muted">Line weight is the count of evidence. Click a priority for its evidence and the issue written for engineering.</p>
      </Card>

      <Drawer open={drawer === "cluster" && Boolean(cur)} onClose={() => setDrawer(null)} title={cur?.c.title ?? ""} kicker={`${cur?.items.length ?? 0} evidence · ${new Set(cur?.items.map((i) => i.source)).size} source${new Set(cur?.items.map((i) => i.source)).size === 1 ? "" : "s"}`} wide>
        {cur && (<div className="space-y-5" key={cur.c.id}>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><label htmlFor="ci" className={lab}>Commercial impact</label><select id="ci" className={field} value={cur.c.impact} onChange={(e) => void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { impact: e.target.value } }, "Impact updated")}>{IMPACT_ORDER.map((i) => <option key={i}>{i}</option>)}</select></div>
            <div><label htmlFor="cs" className={lab}>Status</label><select id="cs" className={field} value={cur.c.status} onChange={(e) => void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { status: e.target.value } }, "Status updated")}>{["new", "raised with founder", "planned", "shipped", "declined"].map((i) => <option key={i}>{i}</option>)}</select></div>
            <div><label htmlFor="csc" className={lab}>Technical scope</label><input id="csc" className={field} defaultValue={cur.c.scope} onBlur={(e) => e.target.value !== cur.c.scope && void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { scope: e.target.value } }, "Saved")} /></div>
            <div><label htmlFor="cn" className={lab}>Proposed next step</label><input id="cn" className={field} defaultValue={cur.c.nextStep} onBlur={(e) => e.target.value !== cur.c.nextStep && void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { nextStep: e.target.value } }, "Saved")} /></div>
            <div className="sm:col-span-2"><label htmlFor="cp" className={lab}>Linked pull request</label><input id="cp" className={`${field} mono text-[12px]`} placeholder="https://github.com/…" defaultValue={cur.c.prUrl} onBlur={(e) => e.target.value !== cur.c.prUrl && void mutate({ type: "patch", collection: "clusters", id: cur.c.id, patch: { prUrl: e.target.value } }, "Pull request linked")} /></div>
          </div>
          <div><h3 className="mb-1 border-b border-line pb-1 text-[13px]">Evidence</h3>{cur.items.length === 0 ? <p className="text-muted">No evidence attached yet.</p> : <ul className="divide-y divide-line">{cur.items.map((f) => <li key={f.id} className="py-2"><p>{f.text}</p><p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted"><BasisTag basis={f.basis} /><span>{f.kind} · {f.source} · {day(f.at)}</span>{f.url.startsWith("http") && <a className="mono text-go underline decoration-go/30 underline-offset-2" href={f.url} target="_blank" rel="noreferrer noopener">source</a>}</p></li>)}</ul>}</div>
          <div><h3 className="mb-1 flex items-center justify-between border-b border-line pb-1 text-[13px]">Issue for engineering<Copy text={issue} /></h3><Doc text={issue} /></div>
        </div>)}
      </Drawer>
      <Drawer open={drawer === "capture"} onClose={() => setDrawer(null)} title="Capture feedback">
        <form onSubmit={submit} className="space-y-3">
          <div><label htmlFor="fk" className={lab}>Kind</label><select id="fk" className={field} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Feedback["kind"] })}>{FEEDBACK_KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
          <div><label htmlFor="fc" className={lab}>Product priority</label><select id="fc" className={field} value={form.cluster} onChange={(e) => setForm({ ...form, cluster: e.target.value })}><option value="">New priority</option>{ws.clusters.map((c) => <option key={c.id} value={c.id}>{c.title.slice(0, 44)}</option>)}</select></div>
          <div><label htmlFor="ft" className={lab}>What happened</label><textarea id="ft" rows={3} className={field} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></div>
          <div><label htmlFor="fs" className={lab}>Who it came from</label><input id="fs" className={field} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="Account and role" /></div>
          {err && <p role="alert" className="text-[12.5px] text-risk">{err}</p>}
          <Btn type="submit" kind="primary">Capture</Btn>
        </form>
      </Drawer>
      <Drawer open={drawer === "contrib"} onClose={() => setDrawer(null)} title="Engineering contributions" kicker="Kept separate from this application">
        <div className="rounded-[8px] border border-line p-3"><p className="flex flex-wrap items-center gap-2 font-medium"><a className="text-go underline decoration-go/30 underline-offset-2" href={U.pr75} target="_blank" rel="noreferrer noopener">prooflinedev/cli pull request #75</a><Pill>open</Pill><Pill tone="risk">ownership not verified</Pill></p><p className="mt-1 text-muted">Review filters for the CLI. Read on 1 December 2026: open, one commit, no reviews, not merged, authored by GitHub user <span className="mono">harshadbhere</span>. The account signed in to build this is a different one, so it is listed as an existing public pull request and not claimed as accepted work.</p></div>
        <div className="rounded-[8px] border border-line p-3"><p className="flex flex-wrap items-center gap-2 font-medium">CI job summary for <span className="mono text-[12px]">proofline ci review</span><Pill tone="lime">local patch</Pill></p><p className="mt-1 text-muted">A script, seven tests and a review-ready patch in <span className="mono">contrib/ci-summary</span>. Not submitted: no external pull request is opened without your approval.</p></div>
        <Tip text="The requirements matrix describes this same patch."><span tabIndex={0} className="text-[12px] text-muted underline decoration-dotted">One second contribution, described the same way everywhere.</span></Tip>
      </Drawer>
    </Frame>
  );
}
export default function LoopPage() { return <Suspense fallback={null}><Loop /></Suspense>; }
