"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useDb } from "@/components/db";
import { Button, Chip, Empty, Ext, Notice, PageHeader, Panel, Tag, fieldCls, labelCls, shortDate, usd } from "@/components/ui";
import { prospectById } from "@/lib/prospects";
import { KIND_LABEL, blobUrl, changeUrl, painHypotheses, recommendedPlan, scoreProspect, tier } from "@/lib/scoring";
import { PLAN_LABEL, PLAN_MRR, dealRisks } from "@/lib/revenue";
import { STAGE_LABEL, type Contact } from "@/lib/types";

const COMMITTEE: { role: Contact["committeeRole"]; find: string; why: string }[] = [
  { role: "champion", find: "Staff or platform engineer who reviews Terraform", why: "Feels the problem and can install the GitHub App" },
  { role: "economic buyer", find: "VP Engineering or CTO", why: "Owns availability and the release decision" },
  { role: "technical evaluator", find: "Engineer on the service most often deployed", why: "Judges whether findings are correct" },
  { role: "security reviewer", find: "Whoever approves cloud access for vendors", why: "Signs off the read-only role and data flow" },
];

export default function Account() {
  const { id } = useParams<{ id: string }>();
  const { db, mutate } = useDb();
  const p = prospectById(id);
  const [form, setForm] = useState({ name: "", role: "", committeeRole: "champion" as Contact["committeeRole"], sourceUrl: "" });
  const [formError, setFormError] = useState("");
  if (!db) return null;
  if (!p) return <Panel><Empty title="Account not found">This workspace only opens accounts from the verified dataset. <Link className="underline" href="/discovery">Back to discovery</Link></Empty></Panel>;
  const deal = db.deals.find((d) => d.id === p.id);
  const s = scoreProspect(p);
  const hyps = painHypotheses(p);
  const plan = recommendedPlan(p);
  const multiCloud = (p.providers.google ?? 0) > 0;
  const risks = deal ? dealRisks(deal) : [];
  const evals = db.evaluations.filter((e) => e.accountId === p.id);
  const drafts = db.drafts.filter((d) => d.accountId === p.id);

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.role.trim()) return setFormError("Name and role are required.");
    if (form.sourceUrl && !/^https?:\/\//.test(form.sourceUrl)) return setFormError("The source must be a full URL starting with http.");
    setFormError("");
    const ok = await mutate({ type: "deal.contact.add", id: p.id, contact: { ...form, name: form.name.trim(), role: form.role.trim(), verified: Boolean(form.sourceUrl) } }, "Contact saved");
    if (ok) setForm({ name: "", role: "", committeeRole: "champion", sourceUrl: "" });
  };

  const objections = [
    ["We do not give vendors access to AWS.", "Access is read-only, through a role you create and scope to the accounts and regions you choose. Telemetry is queried in place within bounds; Proofline says it keeps no telemetry store, and the model itself gets no provider credentials.", "https://proofline.sh/how-it-works/"],
    ["Will it block merges or touch infrastructure?", "No. Reviews are advisory by default. It never merges and never changes infrastructure. A merge gate exists only if an administrator sets that policy.", "https://proofline.sh/product/change-checks/"],
    ["We already have tests, staging and a review tool.", "It does not replace tests or staging. What it adds is a review against the recorded state of the environment the change deploys into, with the facts cited.", "https://proofline.sh/"],
    ["What does a clean review mean?", "Only that there were no findings. Proofline states that an absence of findings does not establish that a deployment will succeed, and missing evidence shows up as a setup task.", "https://proofline.sh/product/change-checks/"],
    ["What does it cost as we grow?", `Flat monthly plans with unlimited people: Starter ${usd(PLAN_MRR.starter)}, Team ${usd(PLAN_MRR.team)}, Business ${usd(PLAN_MRR.business)}. The first calendar month of hosted review is free with no card. The pricing page says workspace subscriptions are not active yet, so confirm billing with the founder before quoting.`, "https://proofline.sh/pricing/"],
    ...(multiCloud ? [["Part of our estate is on Google Cloud.", "Be direct: Proofline's site says its runtime model does not yet collect inventory for Google Cloud customer projects. Reviews there are code-only for now. Start the evaluation on the AWS path.", "https://proofline.sh/"]] : []),
  ];

  return (
    <>
      <p className="no-print mb-2 text-[12.5px]"><Link href="/discovery" className="text-accent-2 hover:underline">Account discovery</Link> <span className="text-muted">/ {p.company}</span></p>
      <PageHeader
        title={p.company}
        lede={<>{p.segment} · <Ext href={p.website}>{p.website.replace(/^https?:\/\/(www\.)?/, "")}</Ext> · <Ext href={`${p.repoUrl}/tree/${p.headSha}`} mono>{p.repo}</Ext></>}
        actions={<>
          <Link href={`/evaluations?repo=${encodeURIComponent(p.repo)}&account=${p.id}`} className="rounded-[6px] border border-accent bg-accent px-3 py-1.5 text-[13.5px] font-medium text-white hover:bg-accent-2">Plan evaluation</Link>
          <Link href={`/outreach?account=${p.id}`} className="rounded-[6px] border border-line bg-surface px-3 py-1.5 text-[13.5px] font-medium hover:border-ink/40">Draft outreach</Link>
        </>}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Panel title="Why Proofline for this account" aside={<Tag kind="inferred" />}>
            <div className="space-y-2 px-4 py-3 text-[14px]">
              <p>{p.repoSummary}</p>
              <p>{p.tfCommits90d > 0 ? <>{p.tfCommits90d} commits changed that Terraform in the last 90 days, by {p.tfAuthors90d} {p.tfAuthors90d === 1 ? "person" : "people"}. </> : <>That Terraform did not change in the last 90 days. </>}
                {hyps[0] ? <>The largest share of what is declared is {hyps[0].area}, which is where a reviewer most needs to know what is running. </> : null}
                Proofline&apos;s change check reviews a pull request at its exact commit against the recorded state of a connected AWS environment and cites the facts behind each finding.</p>
              {p.repoKind !== "own-infra" && <Notice>Open question before outreach: this repository is {KIND_LABEL[p.repoKind].toLowerCase()}. Whether {p.company}&apos;s own production changes follow the same path cannot be seen from outside and must be asked.</Notice>}
            </div>
          </Panel>

          <Panel title="Infrastructure intelligence" aside={<><Tag kind="observed" /><span>read {p.observedAt} at <span className="font-mono">{p.headSha.slice(0, 7)}</span></span></>}>
            <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
              {[["Terraform files", p.tfFiles], ["AWS resources declared", p.providers.aws ?? 0], ["Google / Azure resources", `${p.providers.google ?? 0} / ${p.providers.azurerm ?? 0}`], [`Workflow files, ${p.workflowsTerraform} with Terraform`, p.workflows]].map(([k, v]) => (
                <div key={k as string} className="bg-surface px-4 py-3"><dt className="text-[12px] text-muted">{k}</dt><dd className="num font-display text-[20px] font-semibold">{v}</dd></div>
              ))}
            </dl>
            <div className="grid gap-6 border-t border-line px-4 py-3 md:grid-cols-2">
              <div>
                <h3 className="mb-1.5 text-[13px]">Where the Terraform lives</h3>
                <ul className="space-y-1 font-mono text-[12px]">
                  {p.tfDirs.map(([d, n]) => <li key={d} className="flex justify-between gap-3"><Ext href={d === "(root)" ? `${p.repoUrl}/tree/${p.headSha}` : `${p.repoUrl}/tree/${p.headSha}/${d}`} mono>{d}</Ext><span className="num text-muted">{n} files</span></li>)}
                </ul>
              </div>
              <div>
                <h3 className="mb-1.5 text-[13px]">AWS resource families</h3>
                {p.awsFamilies.length === 0 ? <p className="text-[12.5px] text-muted">No aws_ resources are declared directly in this repository.</p> : (
                  <ul className="space-y-1">
                    {p.awsFamilies.slice(0, 8).map(([f, n]) => {
                      const max = p.awsFamilies[0][1];
                      return (
                        <li key={f} className="grid grid-cols-[176px_1fr_32px] items-center gap-2 font-mono text-[12px]">
                          {p.awsExampleFile[f] ? <Ext href={blobUrl(p, p.awsExampleFile[f])} mono>aws_{f}_*</Ext> : <span>aws_{f}_*</span>}
                          <span className="h-2 rounded-[2px] bg-quiet"><span className="block h-2 rounded-[2px] bg-accent-2/70" style={{ width: `${(n / max) * 100}%` }} /></span>
                          <span className="num text-right text-muted">{n}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="Recent infrastructure changes" aside={<><Tag kind="observed" /><span>{p.tfCommits90d} since {p.windowSince}</span></>}>
            {p.recentTfChanges.length === 0 ? <Empty title="No Terraform changes in the window">The repository has Terraform, but nothing touched it since {p.windowSince}. That lowers the fit score.</Empty> : (
              <ul className="divide-y divide-line">
                {p.recentTfChanges.map((c) => (
                  <li key={c.sha} className="px-4 py-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <Ext href={changeUrl(p, c)}>{c.subject}</Ext>
                      <span className="num font-mono text-[11.5px] text-muted">{shortDate(c.date)} · +{c.additions} −{c.deletions}</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11.5px] text-muted">{c.tfFiles.slice(0, 3).join("  ")}{c.tfFiles.length > 3 ? "  …" : ""}</div>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-line px-4 py-2 text-[11.5px] text-muted">Pull request numbers are parsed from squash-merge commit subjects. Where a commit has none, the link goes to the commit.</div>
          </Panel>

          <Panel title="Pain hypotheses" aside={<Tag kind="inferred" />}>
            {hyps.length === 0 ? <Empty title="Nothing to infer yet">No AWS resources are declared directly here, so there is no evidence to hang a hypothesis on. Ask in discovery.</Empty> : (
              <ul className="divide-y divide-line">
                {hyps.map((h) => (
                  <li key={h.area} className="grid gap-x-6 gap-y-1 px-4 py-3 md:grid-cols-[180px_1fr]">
                    <div><div className="font-medium">{h.failureType}</div><div className="text-[11.5px] text-muted">A failure type Proofline names on its site</div></div>
                    <div>
                      <p>{h.text}</p>
                      <p className="mt-1 text-[12px] text-muted"><Tag kind="observed" /> <span className="ml-1">{h.basis}{h.sourcePath ? <> · e.g. <Ext href={blobUrl(p, h.sourcePath)} mono>{h.sourcePath}</Ext></> : null}</span></p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Objection handling" aside={<span>Answers use only what Proofline states publicly</span>}>
            <ul className="divide-y divide-line">
              {objections.map(([q, a, src]) => (
                <li key={q} className="px-4 py-3">
                  <p className="font-medium">&ldquo;{q}&rdquo;</p>
                  <p className="mt-0.5 text-ink/90">{a}</p>
                  <p className="mt-0.5 text-[11.5px]"><Ext href={src} mono>{src.replace("https://", "")}</Ext></p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <aside className="min-w-0 space-y-6">
          <Panel title="Qualification" aside={<Tag kind="inferred" />}>
            <div className="px-4 py-3">
              <div className="flex items-baseline gap-2"><span className="num font-display text-[34px] font-semibold leading-none">{s.total}</span><span className="text-muted">/ 100 · tier {tier(s.total)}</span></div>
              <ul className="mt-3 space-y-2.5">
                {s.parts.map((x) => (
                  <li key={x.key}>
                    <div className="flex justify-between text-[12.5px]"><span>{x.label}</span><span className="num font-mono text-muted">{x.points}/{x.max}</span></div>
                    <div className="mt-1 h-1.5 rounded-[2px] bg-quiet"><div className="h-1.5 rounded-[2px] bg-accent" style={{ width: `${(x.points / x.max) * 100}%` }} /></div>
                    <div className="mt-0.5 text-[11.5px] text-muted">{x.basis}</div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-line pt-2 text-[11.5px] text-muted">Company size is not in the score. Proofline&apos;s stated fit is roughly 20 to 150 engineers; headcount here is unverified.</p>
            </div>
          </Panel>

          <Panel title="Pipeline">
            <div className="space-y-2 px-4 py-3 text-[13px]">
              {deal ? (<>
                <div className="flex justify-between"><span className="text-muted">Stage</span><Link href={`/pipeline?deal=${deal.id}`} className="text-accent-2 hover:underline">{STAGE_LABEL[deal.stage]}</Link></div>
                <div className="flex justify-between"><span className="text-muted">Owner</span><span>{deal.owner}</span></div>
                <div><span className="text-muted">Next action</span><p>{deal.nextAction || "None recorded"}</p></div>
                {risks.map((r) => <Chip key={r.code} tone="risk">{r.text}</Chip>)}
              </>) : <span className="text-muted">Not in the pipeline.</span>}
              <div className="flex justify-between border-t border-line pt-2"><span className="text-muted">Evaluations</span><span>{evals.length}</span></div>
              <div className="flex justify-between"><span className="text-muted">Outreach drafts</span><span>{drafts.length}</span></div>
            </div>
          </Panel>

          <Panel title="Commercial opportunity" aside={<Tag kind="target" />}>
            <div className="px-4 py-3 text-[13px]">
              <div className="flex items-baseline justify-between"><span className="font-medium">{PLAN_LABEL[plan.plan]} plan</span><span className="num font-mono">{usd(PLAN_MRR[plan.plan])}/month</span></div>
              <p className="mt-1 text-muted">{plan.why}</p>
              <p className="mt-2 text-[11.5px] text-muted">List price from proofline.sh/pricing. A proposal for a first conversation, not a quote.</p>
            </div>
          </Panel>

          <Panel title="Buying committee">
            <ul className="divide-y divide-line">
              {COMMITTEE.map((c) => {
                const have = deal?.contacts.filter((x) => x.committeeRole === c.role) ?? [];
                return (
                  <li key={c.role} className="px-4 py-2.5">
                    <div className="flex items-center justify-between"><span className="text-[12px] font-medium capitalize">{c.role}</span>{have.length === 0 && <Chip>not identified</Chip>}</div>
                    {have.length === 0 ? <p className="text-[12px] text-muted">Look for: {c.find}. {c.why}.</p> : have.map((x) => (
                      <div key={x.id} className="mt-1 flex items-start justify-between gap-2 text-[13px]">
                        <span>{x.name}<span className="block text-[12px] text-muted">{x.role} · {x.verified ? <Ext href={x.sourceUrl}>source</Ext> : "unverified"}</span></span>
                        <button aria-label={`Remove ${x.name}`} onClick={() => void mutate({ type: "deal.contact.remove", id: p.id, contactId: x.id }, "Contact removed")} className="text-[12px] text-muted hover:text-risk">Remove</button>
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
            <form onSubmit={addContact} className="space-y-2 border-t border-line px-4 py-3">
              <p className="text-[12px] text-muted">No people were looked up for this demo. Add a contact only with a public source you have checked.</p>
              <div><label className={labelCls} htmlFor="cn">Name</label><input id="cn" className={fieldCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className={labelCls} htmlFor="cr">Job title</label><input id="cr" className={fieldCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></div>
              <div><label className={labelCls} htmlFor="cc">Role in the decision</label>
                <select id="cc" className={fieldCls} value={form.committeeRole} onChange={(e) => setForm({ ...form, committeeRole: e.target.value as Contact["committeeRole"] })}>{COMMITTEE.map((c) => <option key={c.role} value={c.role}>{c.role}</option>)}</select></div>
              <div><label className={labelCls} htmlFor="cs">Public source URL</label><input id="cs" className={fieldCls} placeholder="https://" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} /></div>
              {formError && <p role="alert" className="text-[12.5px] text-risk">{formError}</p>}
              <Button type="submit" small>Add contact</Button>
            </form>
          </Panel>
        </aside>
      </div>
    </>
  );
}
