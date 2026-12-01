"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Button, Chip, Notice, PageHeader, Panel, Tag, fieldCls, shortDate, usd } from "@/components/ui";
import { PLAN_LABEL, PLAN_MRR, customerHealth } from "@/lib/revenue";
import type { Customer } from "@/lib/types";

function Success() {
  const { db, mutate } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const [text, setText] = useState("");
  const [kind, setKind] = useState<Customer["feedback"][number]["kind"]>("request");
  if (!db) return null;
  const view = params.get("view");
  const rows = db.customers.map((c) => ({ c, h: customerHealth(c) })).sort((a, b) => a.h.score - b.h.score);
  const sel = db.customers.find((c) => c.id === params.get("c")) ?? rows[0]?.c;
  const h = sel ? customerHealth(sel) : null;
  const pick = (id: string) => router.replace(`/customers?c=${id}`, { scroll: false });
  const allFeedback = db.customers.flatMap((c) => c.feedback.map((f) => ({ ...f, name: c.name }))).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <>
      <PageHeader title="Customers" lede="Revenue is owned after the signature: onboarding, first value, adoption, renewal and expansion. Every customer on this page is simulated. The measures are ones Proofline's CLI and API can export today." />
      <Notice><Tag kind="simulated" /> <span className="ml-1">Proofline&apos;s real customers are listed on its site without usage data, so none are shown here. Adoption figures map to the documented export datasets: reviews, findings, finding outcomes, finding validations and spend.</span></Notice>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="min-w-0 space-y-6">
          <Panel title="Accounts by health" aside={<span>{view === "activation" ? "Activation view" : `${usd(db.customers.reduce((s, c) => s + PLAN_MRR[c.plan], 0))} MRR`}</span>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[13px]">
                <thead className="text-left text-[11.5px] text-muted"><tr className="border-b border-line"><th className="px-4 py-2 font-normal">Customer</th><th className="px-2 py-2 font-normal">Health</th><th className="px-2 py-2 font-normal">First value</th><th className="px-2 py-2 font-normal">Repos active</th><th className="px-4 py-2 font-normal">Renewal</th></tr></thead>
                <tbody className="num divide-y divide-line">
                  {rows.map(({ c, h }) => (
                    <tr key={c.id} onClick={() => pick(c.id)} className={`cursor-pointer hover:bg-page ${sel?.id === c.id ? "bg-accent/5" : ""}`}>
                      <td className="px-4 py-2"><button className="font-medium hover:underline" onClick={() => pick(c.id)}>{c.name}</button><div className="text-[11.5px] text-muted">{PLAN_LABEL[c.plan]} · {usd(PLAN_MRR[c.plan])}</div></td>
                      <td className="px-2 py-2"><Chip tone={h.score >= 70 ? "good" : h.score < 45 ? "risk" : "plain"}>{h.score}</Chip></td>
                      <td className="px-2 py-2">{h.ttfv === null ? <span className="text-risk">not yet</span> : `${h.ttfv} d`}</td>
                      <td className="px-2 py-2">{c.reposWithReviews}/{c.reposSelected}</td>
                      <td className="px-4 py-2">{h.renewalIn} d</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Customer feedback" aside={<span>Feeds the founder brief</span>}>
            <form className="flex flex-wrap gap-2 border-b border-line px-4 py-3" onSubmit={(e) => { e.preventDefault(); if (!sel || !text.trim()) return; void mutate({ type: "customer.feedback", id: sel.id, text, kind }, "Feedback logged").then((ok) => ok && setText("")); }}>
              <select aria-label="Feedback type" className={`${fieldCls} !w-auto`} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}><option value="request">Request</option><option value="objection">Objection</option><option value="blocker">Blocker</option><option value="praise">Praise</option></select>
              <input aria-label="Feedback" className={`${fieldCls} min-w-[180px] flex-1`} value={text} onChange={(e) => setText(e.target.value)} placeholder={`What ${sel?.name ?? "the customer"} said`} />
              <Button type="submit" small disabled={!text.trim()}>Log</Button>
            </form>
            <ul className="divide-y divide-line">
              {allFeedback.map((f) => <li key={f.id} className="px-4 py-2.5 text-[13px]"><div className="flex items-center gap-2"><Chip tone={f.kind === "blocker" || f.kind === "objection" ? "risk" : "plain"}>{f.kind}</Chip><span className="text-[12px] text-muted">{f.name} · {shortDate(f.at)}</span></div><p className="mt-0.5">{f.text}</p></li>)}
              {allFeedback.length === 0 && <li className="px-4 py-3 text-muted">No feedback logged.</li>}
            </ul>
          </Panel>
        </div>

        {sel && h && (
          <div className="min-w-0 space-y-6">
            <Panel title={sel.name} aside={<><Tag kind="simulated" /><span>signed {shortDate(sel.signedAt)}</span></>}>
              <dl className="num grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
                {[["Health", h.score], ["Time to first value", h.ttfv === null ? "none yet" : `${h.ttfv} days`], ["Reviews, 30 days", sel.reviews30d], ["Findings resolved", `${sel.findingsResolved30d}/${sel.findings30d}`]].map(([k, v]) => <div key={k as string} className="bg-surface px-4 py-3"><dt className="text-[11.5px] text-muted">{k}</dt><dd className="font-display text-[19px] font-semibold">{v}</dd></div>)}
              </dl>
              <div className="space-y-4 border-t border-line px-4 py-3">
                {h.risks.length > 0 && <div className="rounded-[8px] border border-risk/30 bg-risk-soft px-3 py-2 text-[12.5px] text-risk"><p className="font-medium">Renewal risk</p><ul className="mt-0.5 list-disc pl-4">{h.risks.map((r) => <li key={r}>{r}</li>)}</ul></div>}
                {sel.expansion && <div className="rounded-[8px] border border-accent/25 bg-accent/5 px-3 py-2 text-[12.5px] text-accent"><p className="font-medium">Expansion</p><p>{sel.expansion}</p></div>}
                <fieldset><legend className="mb-1.5 font-display text-[13px] font-semibold">Onboarding · {Math.round(h.onboarding * 100)}%</legend>
                  <ul className="space-y-1.5">{Object.entries(sel.onboarding).map(([step, done]) => (
                    <li key={step}><label className="flex cursor-pointer items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 accent-[#0c3b26]" checked={done} onChange={(e) => void mutate({ type: "customer.onboarding", id: sel.id, step, done: e.target.checked })} /><span className={done ? "text-muted" : ""}>{step}</span></label></li>
                  ))}</ul>
                </fieldset>
                <fieldset><legend className="mb-1.5 font-display text-[13px] font-semibold">Success criteria carried over from the evaluation</legend>
                  <ul className="space-y-1.5">{sel.successCriteria.map((c) => (
                    <li key={c.id}><label className="flex cursor-pointer items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 accent-[#0c3b26]" checked={c.met} onChange={(e) => void mutate({ type: "customer.criterion", id: sel.id, criterionId: c.id, met: e.target.checked })} /><span className={c.met ? "text-muted" : ""}>{c.text}</span></label></li>
                  ))}</ul>
                </fieldset>
                <div>
                  <h3 className="mb-1.5 text-[13px]">Adoption</h3>
                  {[["Repositories with a review", sel.reposWithReviews, sel.reposSelected], ["Findings resolved", sel.findingsResolved30d, sel.findings30d], ["Onboarding steps", Object.values(sel.onboarding).filter(Boolean).length, Object.keys(sel.onboarding).length]].map(([k, a, b]) => (
                    <div key={k as string} className="mb-2"><div className="num flex justify-between text-[12.5px]"><span>{k}</span><span className="font-mono text-muted">{a}/{b}</span></div><div className="mt-1 h-1.5 rounded-[2px] bg-quiet"><div className="h-1.5 rounded-[2px] bg-accent-2/80 transition-[width] duration-200" style={{ width: `${Number(b) ? (Number(a) / Number(b)) * 100 : 0}%` }} /></div></div>
                  ))}
                  <p className="text-[12px] text-muted">Environments checked: <span className="num">{sel.environmentsChecked}</span>. With none, reviews are code-only and the product&apos;s main claim is untested for this customer.</p>
                </div>
              </div>
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}

export default function CustomersPage() {
  return <Suspense fallback={null}><Success /></Suspense>;
}
