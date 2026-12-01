"use client";
import Link from "next/link";
import { useDb } from "@/components/db";
import { PageHeader, Panel, Stat, Tag, Chip, usd } from "@/components/ui";
import { customerHealth, dealRisks, dealValue, forecast, metrics, OPEN_STAGES, STAGE_PROBABILITY } from "@/lib/revenue";
import { STAGE_LABEL, STAGES } from "@/lib/types";
import { PROSPECTS, RANKED } from "@/lib/prospects";
import { tier } from "@/lib/scoring";
import { MILESTONES } from "@/lib/plan";

const target = (id: string) => MILESTONES.find((m) => m.id === id)?.target ?? 0;

export default function CommandCenter() {
  const { db } = useDb();
  if (!db) return null;
  const m = metrics(db);
  const fc = forecast(db);
  const now = Date.now();
  const realDeals = db.deals.filter((d) => d.provenance === "observed");
  const realQualified = m.qualified.filter((d) => d.provenance === "observed");
  const paying = db.customers.length;
  const retained = db.customers.filter((c) => c.reviews30d > 0).length;
  const maxFc = Math.max(...fc.map((f) => f.best), 1);

  const actions: { text: string; why: string; href: string; weight: number }[] = [];
  for (const d of db.deals) {
    const risks = dealRisks(d, now);
    const overdue = risks.find((r) => r.code === "overdue");
    if (overdue) actions.push({ text: `${d.name}: ${d.nextAction}`, why: overdue.text, href: `/pipeline?deal=${d.id}`, weight: 90 + STAGE_PROBABILITY[d.stage] * 100 });
    else if (risks.length && STAGES.indexOf(d.stage) >= 4) actions.push({ text: `${d.name}: ${risks[0].text.toLowerCase()}`, why: `${STAGE_LABEL[d.stage]} · ${usd(dealValue(d))} monthly at ${Math.round(STAGE_PROBABILITY[d.stage] * 100)}%`, href: `/pipeline?deal=${d.id}`, weight: 60 + STAGE_PROBABILITY[d.stage] * 100 });
  }
  for (const c of db.customers) {
    const h = customerHealth(c, now);
    if (h.risks.length) actions.push({ text: `${c.name}: ${h.risks[0].toLowerCase()}`, why: `Health ${h.score}, renewal in ${h.renewalIn} days`, href: `/customers?c=${c.id}`, weight: 85 - h.score / 2 });
  }
  const pending = db.drafts.filter((x) => x.status === "pending_approval").length;
  if (pending) actions.push({ text: `${pending} outreach draft${pending > 1 ? "s" : ""} waiting for approval`, why: "Nothing is sent without a person approving it", href: "/outreach", weight: 70 });
  const topUnworked = RANKED.filter(({ p }) => { const d = db.deals.find((x) => x.id === p.id); return d && d.stage === "qualified" && d.contacts.length === 0; }).slice(0, 3);
  for (const { p, score } of topUnworked) actions.push({ text: `${p.company}: find and verify the infrastructure owner`, why: `Fit ${score}. ${p.tfCommits90d} Terraform commits in 90 days, no contact on file`, href: `/accounts/${p.id}`, weight: 40 + score / 4 });
  actions.sort((a, b) => b.weight - a.weight);

  return (
    <>
      <PageHeader title="Command center" lede="The state of the revenue function on one page. Every figure opens the records behind it, and every figure says whether it was observed, simulated for this demo, or is a target I propose." />

      <div className="mb-6 grid gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        <Stat kind="observed" label="Accounts researched" value={realDeals.length} sub={`${PROSPECTS.filter((p) => tier(RANKED.find((r) => r.p.id === p.id)!.score) === "A").length} tier A · target ${target("m3")}`} href="/discovery" />
        <Stat kind="inferred" label="Qualified real accounts" value={realQualified.length} sub={`scored tier A · target ${target("m4")} by day 7`} href="/pipeline?filter=qualified" />
        <Stat kind="simulated" label="Pipeline value, monthly" value={usd(m.pipelineValue)} sub={`${usd(m.weightedValue)} probability-weighted`} href="/pipeline?filter=qualified" />
        <Stat kind="simulated" label="Discovery meetings" value={m.meetings.length} sub={`target ${target("m7")} by day 14`} href="/pipeline?stage=discovery" />
        <Stat kind="simulated" label="Active technical evaluations" value={m.activeEvals.length} sub={`target ${target("m9")} by day 21`} href="/evaluations?status=active" />
        <Stat kind="simulated" label="Evaluation to paid" value={m.evalConversion === null ? "n/a" : `${Math.round(m.evalConversion * 100)}%`} sub={`${m.finishedEvals} finished evaluations`} href="/evaluations?status=finished" />
        <Stat kind="simulated" label="Monthly recurring revenue" value={usd(m.mrr)} sub={`${paying} paying · published list prices`} href="/customers" />
        <Stat kind="simulated" label="Customers activated" value={`${m.activated.length}/${paying}`} sub="first review and an environment checked" href="/customers?view=activation" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <Panel title="Highest-impact actions today" aside={<span>{actions.length} open</span>}>
          <ol className="divide-y divide-line">
            {actions.slice(0, 7).map((a, i) => (
              <li key={i}>
                <Link href={a.href} className="flex gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-page">
                  <span className="num w-4 shrink-0 font-mono text-[12px] text-muted">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px]">{a.text}</span>
                    <span className="block text-[12px] text-muted">{a.why}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Funnel, reported as four separate figures" aside={<Tag kind="simulated" />}>
          <div className="px-4 py-3">
            <p className="mb-3 text-[12.5px] text-muted">The job description asks for registrations, active evaluations, retained organisations and paying customers as distinct figures. They are never summed.</p>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[8px] border border-line bg-line">
              {[
                ["Registrations", db.customers.filter((c) => c.installAt).length + m.activeEvals.length, "GitHub App installed", "/customers"],
                ["Active evaluations", m.activeEvals.length, "Criteria agreed, running", "/evaluations?status=active"],
                ["Retained organisations", retained, "Reviews in the last 30 days", "/customers?view=activation"],
                ["Paying customers", paying, usd(m.mrr) + " monthly", "/customers"],
              ].map(([k, v, s, href]) => (
                <Link key={k as string} href={href as string} className="bg-surface p-3 transition-colors duration-150 hover:bg-page">
                  <dt className="text-[12px] text-muted">{k}</dt>
                  <dd className="num font-display text-[22px] font-semibold">{v}</dd>
                  <dd className="text-[11.5px] text-muted">{s}</dd>
                </Link>
              ))}
            </dl>
          </div>
        </Panel>

        <Panel title="Pipeline by stage" aside={m.bottleneck ? <Link href={`/pipeline?stage=${m.bottleneck.stage}`} className="text-risk underline underline-offset-2">Bottleneck: {STAGE_LABEL[m.bottleneck.stage]}, {m.bottleneck.avgAge} days average</Link> : null}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[13px]">
              <thead className="text-left text-[11.5px] text-muted">
                <tr className="border-b border-line"><th className="px-4 py-2 font-normal">Stage</th><th className="px-2 py-2 text-right font-normal">Deals</th><th className="px-2 py-2 text-right font-normal">Monthly value</th><th className="px-2 py-2 text-right font-normal">Avg days</th><th className="px-4 py-2 text-right font-normal">At risk</th></tr>
              </thead>
              <tbody className="num divide-y divide-line">
                {m.byStage.map((s) => (
                  <tr key={s.stage} className="hover:bg-page">
                    <td className="px-4 py-1.5"><Link href={`/pipeline?stage=${s.stage}`} className="hover:underline">{STAGE_LABEL[s.stage]}</Link></td>
                    <td className="px-2 py-1.5 text-right">{s.count}</td>
                    <td className="px-2 py-1.5 text-right">{OPEN_STAGES.includes(s.stage) && STAGES.indexOf(s.stage) < 3 ? <span className="text-muted">not valued</span> : usd(s.value)}</td>
                    <td className="px-2 py-1.5 text-right">{s.count ? s.avgAge : ""}</td>
                    <td className="px-4 py-1.5 text-right">{s.risky ? <Chip tone="risk">{s.risky}</Chip> : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Revenue forecast, next three months" aside={<Tag kind="simulated" />}>
          <div className="px-4 py-4">
            <div className="flex items-end gap-5" role="img" aria-label={`Forecast: ${fc.map((f) => `month ${f.month} expected ${usd(f.expected)}`).join(", ")}`}>
              {fc.map((f) => (
                <Link key={f.month} href="/pipeline?filter=qualified" className="group flex-1">
                  <div className="relative h-36 border-b border-ink/60">
                    <div className="hatch absolute inset-x-0 bottom-0 rounded-t-[3px] border border-b-0 border-line" style={{ height: `${(f.best / maxFc) * 100}%` }} />
                    <div className="absolute inset-x-0 bottom-0 rounded-t-[3px] bg-accent-2/55" style={{ height: `${(f.expected / maxFc) * 100}%` }} />
                    <div className="absolute inset-x-0 bottom-0 bg-accent" style={{ height: `${(f.committed / maxFc) * 100}%` }} />
                  </div>
                  <div className="num mt-1.5 text-[12px]"><span className="font-medium">{usd(f.expected)}</span><span className="text-muted"> · month {f.month}</span></div>
                </Link>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted">
              <span><i className="mr-1 inline-block h-2 w-2 bg-accent" />Current MRR</span>
              <span><i className="mr-1 inline-block h-2 w-2 bg-accent-2/55" />Probability-weighted</span>
              <span><i className="hatch mr-1 inline-block h-2 w-2 border border-line" />If every late-stage deal closes</span>
            </div>
            <p className="mt-2 text-[11.5px] text-muted">Stage probabilities are my working assumptions (discovery 20%, evaluation 40%, negotiation 65%). They should be replaced with Proofline&apos;s own history as soon as there is any.</p>
          </div>
        </Panel>

        <Panel title="Expansion opportunities" aside={<Tag kind="simulated" />} className="lg:col-span-2">
          <ul className="divide-y divide-line">
            {m.expansion.map((c) => (
              <li key={c.id}><Link href={`/customers?c=${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 hover:bg-page"><span>{c.name}</span><span className="text-[12.5px] text-muted">{c.expansion}</span></Link></li>
            ))}
            {m.expansion.length === 0 && <li className="px-4 py-3 text-[13px] text-muted">None recorded yet.</li>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
