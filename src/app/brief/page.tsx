"use client";
import Link from "next/link";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Button, Ext, PageHeader, Tag, shortDate, usd } from "@/components/ui";
import { PROSPECTS, RANKED } from "@/lib/prospects";
import { KIND_LABEL } from "@/lib/scoring";
import { customerHealth, dealRisks, metrics } from "@/lib/revenue";
import { STAGE_LABEL } from "@/lib/types";

function Section({ q, children, tag }: { q: string; children: React.ReactNode; tag?: React.ReactNode }) {
  return (
    <section className="grid gap-x-8 gap-y-2 border-t border-line py-5 md:grid-cols-[240px_1fr]">
      <div><h2 className="text-[16px] leading-snug">{q}</h2>{tag && <div className="mt-1.5">{tag}</div>}</div>
      <div className="max-w-[72ch] space-y-2 text-[14px]">{children}</div>
    </section>
  );
}

export default function Brief() {
  const { db } = useDb();
  const [view, setView] = useState<"daily" | "weekly">("weekly");
  if (!db) return null;
  const now = Date.now();
  const m = metrics(db, now);
  const n = PROSPECTS.length;
  const withAws = PROSPECTS.filter((p) => (p.providers.aws ?? 0) > 0).length;
  const iamTop = PROSPECTS.filter((p) => p.awsFamilies[0]?.[0] === "iam").length;
  const ci = PROSPECTS.filter((p) => p.workflowsTerraform > 0).length;
  const gcp = PROSPECTS.filter((p) => (p.providers.google ?? 0) > 0).length;
  const own = PROSPECTS.filter((p) => p.repoKind === "own-infra").length;
  const active = PROSPECTS.filter((p) => p.tfCommits90d >= 5).length;
  const top = RANKED.slice(0, 5);
  const risky = db.deals.map((d) => ({ d, r: dealRisks(d, now) })).filter((x) => x.r.length > 0);
  const feedback = db.customers.flatMap((c) => c.feedback.map((f) => ({ ...f, name: c.name }))).sort((a, b) => b.at.localeCompare(a.at));
  const day = 86400000;
  const recent = db.deals.flatMap((d) => d.activities.filter((a) => now - new Date(a.at).getTime() < 2 * day && a.kind !== "system").map((a) => ({ ...a, name: d.name, id: d.id })));
  const dueToday = db.deals.filter((d) => d.nextActionDue && new Date(d.nextActionDue).getTime() <= now + day && d.nextAction);
  const pending = db.drafts.filter((d) => d.status === "pending_approval");
  const atRiskCustomers = db.customers.map((c) => ({ c, h: customerHealth(c, now) })).filter((x) => x.h.risks.length);

  return (
    <article>
      <PageHeader
        title="Founder brief"
        lede={<>{new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. Generated from the workspace, so it changes as the pipeline does.</>}
        actions={<>
          <div role="tablist" aria-label="Brief view" className="flex rounded-[6px] border border-line bg-surface p-0.5">
            {(["daily", "weekly"] as const).map((v) => <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-[4px] px-3 py-1 text-[13px] capitalize transition-colors duration-150 ${view === v ? "bg-accent text-white" : "text-ink hover:bg-quiet"}`}>{v}</button>)}
          </div>
          <Button onClick={() => window.print()}>Print</Button>
        </>}
      />

      {view === "daily" ? (
        <>
          <Section q="What needs you today?">
            {pending.length === 0 ? <p>No outreach is waiting for your approval.</p> : <p><Link href="/outreach" className="text-accent-2 underline underline-offset-2">{pending.length} outreach draft{pending.length > 1 ? "s" : ""}</Link> waiting for approval. Nothing is sent until you approve, and sending itself is disabled in this build.</p>}
            <p>One decision is open with you: how the first customers pay, since the pricing page says workspace subscriptions are not active yet. <Link href="/plan#phase-4" className="text-accent-2 underline underline-offset-2">See the plan</Link>.</p>
          </Section>
          <Section q="What is due?" tag={<Tag kind="simulated">Mixed: real accounts and simulated deals</Tag>}>
            <ul className="space-y-1.5">{dueToday.slice(0, 8).map((d) => <li key={d.id}><Link href={`/pipeline?deal=${d.id}`} className="font-medium hover:underline">{d.name}</Link>: {d.nextAction} <span className="text-[12px] text-muted">({STAGE_LABEL[d.stage]}, due {d.nextActionDue})</span></li>)}</ul>
            {dueToday.length === 0 && <p>Nothing is due today.</p>}
          </Section>
          <Section q="What changed since yesterday?">
            {recent.length === 0 ? <p>No calls, notes or stage changes were logged in the last two days. Move a deal or add a note in the pipeline and it appears here.</p> : <ul className="space-y-1.5">{recent.map((a) => <li key={a.id + a.at}><Link href={`/pipeline?deal=${a.id}`} className="font-medium hover:underline">{a.name}</Link>: {a.text} <span className="text-[12px] text-muted">({shortDate(a.at)})</span></li>)}</ul>}
          </Section>
          <Section q="Who is at risk?" tag={<Tag kind="simulated" />}>
            <ul className="space-y-1.5">
              {risky.filter((x) => x.d.provenance === "simulated").slice(0, 4).map(({ d, r }) => <li key={d.id}><Link href={`/pipeline?deal=${d.id}`} className="font-medium hover:underline">{d.name}</Link>: {r.map((x) => x.text.toLowerCase()).join("; ")}</li>)}
              {atRiskCustomers.map(({ c, h }) => <li key={c.id}><Link href={`/customers?c=${c.id}`} className="font-medium hover:underline">{c.name}</Link> (customer): {h.risks[0].toLowerCase()}</li>)}
            </ul>
          </Section>
        </>
      ) : (
        <>
          <Section q="What did we learn about the market?" tag={<Tag kind="observed">Observed, {n} public repositories</Tag>}>
            <p><strong className="font-medium">Public Terraform is mostly not a company&apos;s own production.</strong> Of {n} organisations with Terraform in a public repository, {own} publish what looks like their own infrastructure. The rest publish modules for customers, reference architectures or examples. GitHub search finds companies that use AWS and Terraform; it does not show how they deploy. That has to be asked.</p>
            <p><strong className="font-medium">IAM is the largest declared family in {iamTop} of the {withAws} repositories that declare AWS resources.</strong> Permission changes are the most common thing a reviewer is asked to approve without sight of what is running, and a permission failure is one of Proofline&apos;s own published examples.</p>
            <p>{active} of {n} had five or more commits to Terraform in 90 days. {ci} run Terraform or OpenTofu from GitHub Actions, which is the path Proofline&apos;s CLI already hooks into. {gcp} also declare Google Cloud resources.</p>
          </Section>
          <Section q="Which accounts should we prioritise?" tag={<Tag kind="inferred">Scored from observed signals</Tag>}>
            <ol className="space-y-2">
              {top.map(({ p, score }) => <li key={p.id}><Link href={`/accounts/${p.id}`} className="font-medium text-accent-2 underline underline-offset-2">{p.company}</Link> <span className="num font-mono text-[12px] text-muted">{score}</span>: {KIND_LABEL[p.repoKind].toLowerCase()}, {p.providers.aws ?? 0} AWS resources, {p.tfCommits90d} Terraform commits by {p.tfAuthors90d} people in 90 days.</li>)}
            </ol>
            <p className="text-[12.5px] text-muted">Headcount is not verified for any of them. Proofline&apos;s stated fit is 20 to 150 engineers; at least some of the high scorers are larger or are not software companies, and should be checked before time is spent.</p>
          </Section>
          <Section q="Where is the pipeline blocked?" tag={<Tag kind="simulated" />}>
            {m.bottleneck ? <p>The slowest stage is <Link href={`/pipeline?stage=${m.bottleneck.stage}`} className="text-accent-2 underline underline-offset-2">{STAGE_LABEL[m.bottleneck.stage]}</Link>: {m.bottleneck.count} deals, {m.bottleneck.avgAge} days on average, {m.bottleneck.risky} flagged.</p> : <p>No stage has enough deals to call a bottleneck.</p>}
            <p>{risky.length} deals carry a risk flag. The commonest: {Object.entries(risky.flatMap((x) => x.r).reduce<Record<string, number>>((a, r) => ({ ...a, [r.code]: (a[r.code] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k.replace(/_/g, " ")} (${v})`).join(", ")}.</p>
            <p>Weighted pipeline is {usd(m.weightedValue)} a month against {usd(m.mrr)} of current revenue. Real accounts are all still before first contact, which is the honest state on day one.</p>
          </Section>
          <Section q="What objections are customers raising?" tag={<Tag kind="simulated">Logged feedback is simulated</Tag>}>
            <ul className="space-y-1.5">{feedback.filter((f) => f.kind !== "praise").slice(0, 5).map((f) => <li key={f.id}><span className="text-[12px] text-muted">{f.name}, {f.kind}:</span> {f.text}</li>)}</ul>
            <p>What I expect to hear first from real accounts, from reading the product pages: cloud access for a vendor, whether a clean review means anything, and how this differs from the code review tool they already pay for. Answers that stay inside what Proofline states are on each <Link href="/discovery" className="text-accent-2 underline underline-offset-2">account page</Link>.</p>
          </Section>
          <Section q="What product changes could accelerate revenue?" tag={<Tag kind="observed">From Proofline&apos;s own pages</Tag>}>
            <p><strong className="font-medium">Make it possible to pay.</strong> The pricing page lists plans and also says workspace subscriptions are not active yet. Until that changes, &ldquo;paying customer&rdquo; needs a definition we both accept. <Ext href="https://proofline.sh/pricing/">Pricing</Ext></p>
            <p><strong className="font-medium">The free month does not require a cloud connection, and the product&apos;s claim does.</strong> A team can finish the trial having only seen code-only review. I would make &ldquo;environment connected&rdquo; a named step of every evaluation and measure it. <Ext href="https://proofline.sh/free-code-review/">Free month</Ext></p>
            <p><strong className="font-medium">Plans are separated by features the how-it-works page puts on the roadmap.</strong> It says change checks are available now, with deploy verification, alarm investigations and scheduled scans to come. If that is current, the step from Starter to Team cannot be sold yet. I may be reading a stale page; worth five minutes to confirm. <Ext href="https://proofline.sh/how-it-works/">How it works</Ext></p>
            <p><strong className="font-medium">Google Cloud inventory.</strong> The site says the runtime model does not yet collect it. {gcp} of the {n} accounts here declare Google resources alongside AWS, so it will come up, but AWS-first is the right order.</p>
          </Section>
          <Section q="What should we do next?">
            <p><strong className="font-medium">Founder:</strong> decide how early customers are billed; confirm which products are generally available; introduce me to two design partners so the ICP is tested against people already using it.</p>
            <p><strong className="font-medium">Revenue lead:</strong> verify an infrastructure owner at each of the top five accounts from public sources; draft and submit the first five messages for approval; extend research beyond public Terraform, since it under-represents the companies that fit best.</p>
          </Section>
        </>
      )}
    </article>
  );
}
