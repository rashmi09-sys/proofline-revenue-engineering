"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useDb } from "@/components/db";
import { Chip, Empty, Ext, PageHeader, Panel, Tag, fieldCls } from "@/components/ui";
import { PROSPECTS } from "@/lib/prospects";
import { KIND_LABEL, RELEVANT_FAMILIES, scoreProspect, tier } from "@/lib/scoring";
import { STAGE_LABEL, type RepoKind } from "@/lib/types";

type Sort = "score" | "velocity" | "aws" | "authors";
const SIGNALS = [
  { id: "aws", label: "AWS in Terraform" },
  { id: "active", label: "Active infrastructure changes" },
  { id: "ci", label: "Terraform in CI" },
  { id: "multi", label: "More than one cloud" },
] as const;

export default function Discovery() {
  const { db } = useDb();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<RepoKind | "all">("all");
  const [signals, setSignals] = useState<string[]>([]);
  const [sort, setSort] = useState<Sort>("score");

  const rows = useMemo(() => {
    const scored = PROSPECTS.map((p) => ({ p, s: scoreProspect(p) }));
    const f = scored.filter(({ p }) => {
      if (q && !`${p.company} ${p.repo} ${p.segment}`.toLowerCase().includes(q.toLowerCase())) return false;
      if (kind !== "all" && p.repoKind !== kind) return false;
      if (signals.includes("aws") && !(p.providers.aws > 0)) return false;
      if (signals.includes("active") && p.tfCommits90d < 5) return false;
      if (signals.includes("ci") && p.workflowsTerraform === 0) return false;
      if (signals.includes("multi") && !((p.providers.google ?? 0) > 0 || (p.providers.azurerm ?? 0) > 0)) return false;
      return true;
    });
    const key: Record<Sort, (x: (typeof f)[number]) => number> = {
      score: (x) => x.s.total,
      velocity: (x) => x.p.tfCommits90d,
      aws: (x) => x.p.providers.aws ?? 0,
      authors: (x) => x.p.tfAuthors90d,
    };
    return f.sort((a, b) => key[sort](b) - key[sort](a));
  }, [q, kind, signals, sort]);

  if (!db) return null;
  const toggle = (id: string) => setSignals((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <>
      <PageHeader
        title="Account discovery"
        lede={<>{PROSPECTS.length} real organisations whose public GitHub repositories contain Terraform. Each was cloned and read on 29 November 2026; counts cover commits since 31 August. Nothing here is estimated.</>}
        actions={<a href="/api/dataset" className="rounded-[6px] border border-line bg-surface px-3 py-1.5 text-[13.5px] font-medium hover:border-ink/40">Download dataset (CSV)</a>}
      />

      <div className="no-print mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <label htmlFor="q" className="mb-1 block text-[12px] text-muted">Search</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company, repository or segment" className={fieldCls} />
        </div>
        <div>
          <label htmlFor="kind" className="mb-1 block text-[12px] text-muted">Repository type</label>
          <select id="kind" value={kind} onChange={(e) => setKind(e.target.value as RepoKind | "all")} className={fieldCls}>
            <option value="all">All types</option>
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="sort" className="mb-1 block text-[12px] text-muted">Sort by</label>
          <select id="sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={fieldCls}>
            <option value="score">Fit score</option>
            <option value="velocity">Terraform commits, 90 days</option>
            <option value="aws">AWS resources declared</option>
            <option value="authors">People changing infrastructure</option>
          </select>
        </div>
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="mb-1 text-[12px] text-muted">Signals</legend>
          {SIGNALS.map((s) => (
            <button key={s.id} aria-pressed={signals.includes(s.id)} onClick={() => toggle(s.id)}
              className={`rounded-[6px] border px-2.5 py-1.5 text-[12.5px] transition-colors duration-150 ${signals.includes(s.id) ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-ink/40"}`}>{s.label}</button>
          ))}
        </fieldset>
        <span className="ml-auto text-[12.5px] text-muted">{rows.length} of {PROSPECTS.length}</span>
      </div>

      <Panel>
        {rows.length === 0 ? (
          <Empty title="No accounts match these filters">Clear a filter, or widen the search. The dataset only contains organisations with verified repository evidence.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-[13px]">
              <thead className="text-left text-[11.5px] text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-normal">Account</th>
                  <th className="px-2 py-2 font-normal">Fit</th>
                  <th className="px-2 py-2 font-normal">Repository and what it is</th>
                  <th className="px-2 py-2 font-normal">Observed signals</th>
                  <th className="px-2 py-2 font-normal">Stage</th>
                  <th className="px-4 py-2 font-normal">Next action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {rows.map(({ p, s }) => {
                  const deal = db.deals.find((d) => d.id === p.id);
                  const areas = [...new Set(p.awsFamilies.filter(([f]) => RELEVANT_FAMILIES[f]).map(([f]) => RELEVANT_FAMILIES[f]))];
                  return (
                    <tr key={p.id} className="hover:bg-page">
                      <td className="px-4 py-2.5">
                        <Link href={`/accounts/${p.id}`} className="font-medium text-ink hover:text-accent-2 hover:underline">{p.company}</Link>
                        <div className="text-[12px] text-muted">{p.segment}</div>
                        <Ext href={p.website} mono>{p.website.replace(/^https?:\/\/(www\.)?/, "")}</Ext>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="num font-display text-[18px] font-semibold leading-none">{s.total}</div>
                        <div className="mt-1 font-mono text-[10.5px] text-muted">tier {tier(s.total)}</div>
                      </td>
                      <td className="max-w-[260px] px-2 py-2.5">
                        <Ext href={`${p.repoUrl}/tree/${p.headSha}`} mono>{p.repo}</Ext>
                        <div className="mt-0.5"><Chip>{KIND_LABEL[p.repoKind]}</Chip></div>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="num font-mono text-[12px] leading-5">
                          {p.providers.aws ?? 0} aws resources · {p.tfFiles} .tf files<br />
                          {p.tfCommits90d} tf commits · {p.tfAuthors90d} authors<br />
                          {p.workflowsTerraform} ci workflows with terraform
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">{areas.map((a) => <Chip key={a}>{a}</Chip>)}</div>
                      </td>
                      <td className="px-2 py-2.5">{deal ? <Chip tone={deal.stage === "discovered" ? "plain" : "good"}>{STAGE_LABEL[deal.stage]}</Chip> : ""}</td>
                      <td className="max-w-[240px] px-4 py-2.5 text-[12.5px] text-muted">{deal?.nextAction}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="mt-4 grid gap-3 text-[12.5px] text-muted md:grid-cols-3">
        <p><Tag kind="observed" /> <span className="ml-1">Repository contents, commit counts, authors and pull request numbers. Each links to the commit that was read.</span></p>
        <p><Tag kind="inferred" /> <span className="ml-1">Pain hypotheses and the fit score. The score formula is shown in full on each account.</span></p>
        <p><strong className="font-medium text-ink">Not collected in this pass:</strong> hiring, incident history, headcount and named decision-makers. Those need sources I did not verify, so the fields are empty, not guessed.</p>
      </div>
    </>
  );
}
