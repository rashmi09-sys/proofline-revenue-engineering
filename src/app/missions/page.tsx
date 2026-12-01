"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, Empty, ErrorBox, Pill, field, lab } from "@/components/ui";
import { Card, Dot, Drawer, Frame, Tabs, Tip } from "@/components/kit";
import { PERSONAS } from "@/lib/types";
import { LENS } from "@/lib/missions";
import { PROSPECTS, type Prospect } from "@/lib/prospects";
import { fit } from "@/lib/scan";

const famOf = (p: Prospect, f: string) => p.awsFamilies.find(([k]) => k === f)?.[1] ?? 0;
/** A first sort of the scanned dataset. The precise verdict comes from the live read when a mission is built. */
function signal(p: Prospect): { label: string; tone: "go" | "plain" | "risk"; rank: number } {
  const ecs = famOf(p, "ecs"), eks = famOf(p, "eks");
  if (ecs && p.workflowsTerraform) return { label: "Likely fit", tone: "go", rank: 0 };
  if (ecs) return { label: "ECS, pipeline unclear", tone: "plain", rank: 1 };
  if (eks) return { label: "EKS: not read today", tone: "risk", rank: 3 };
  return { label: "Code review only", tone: "plain", rank: 2 };
}

export default function Missions() {
  const { ws, env, setEnv, mutate, adopt, notify } = useDb();
  const router = useRouter();
  const [tab, setTab] = useState<"missions" | "discover">("missions");
  const [repo, setRepo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [scanErr, setScanErr] = useState("");
  const [form, setForm] = useState({ company: "", repo: "", thesis: "" });
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  if (!ws) return null;

  const scan = async (target: string, go = true): Promise<boolean> => {
    setScanErr(""); setBusy(target);
    try {
      const res = await fetch("/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: target }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      adopt(data.db); if (env !== "live") setEnv("live");
      notify("ok", data.existing ? "This repository already has a mission" : "Mission built from the repository");
      if (go) router.push(`/missions/${data.id}`);
      return true;
    } catch (e) { setScanErr((e as Error).message); return false; } finally { setBusy(null); }
  };
  const candidates = PROSPECTS.filter((p) => !ws.missions.some((m) => m.repo.toLowerCase() === p.repo.toLowerCase())).map((p) => ({ p, s: signal(p) })).sort((a, b) => a.s.rank - b.s.rank || b.p.tfCommits90d - a.p.tfCommits90d);
  const buildTop = async () => { for (const { p } of candidates.filter((c) => c.s.rank === 0).slice(0, 3)) if (!(await scan(p.repo, false))) break; setTab("missions"); };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = form.repo.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
    if (!form.company.trim()) return setErr("Name the company.");
    if (r && !/^[\w.-]+\/[\w.-]+$/.test(r)) return setErr("Repository should look like owner/name.");
    if (form.thesis.trim().length < 20) return setErr("Say in a sentence why this account, and what evidence you have. A mission without a reason is a lead list.");
    setErr("");
    const id = `m-${form.company.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`;
    const ok = await mutate({ type: "add", collection: "missions", item: {
      id, company: form.company.trim(), website: "", repo: r, repoUrl: r ? `https://github.com/${r}` : "", headSha: "", basis: env === "demo" ? "simulated" : "observed", status: "researching", segment: "", thesis: form.thesis.trim(),
      environment: [], workflow: [], changes: [], incidents: [{ text: "None verified.", basis: "observed" }], risks: [], tools: [], unknowns: [{ id: "u1", question: "What is their deployment path, and who reviews changes to it?", answer: "" }, { id: "u2", question: "Who owns the buying decision?", answer: "" }],
      stakeholders: PERSONAS.map((persona, i) => ({ id: `s${i + 1}`, persona, cares: LENS[persona].cares, name: "", sourceUrl: "" })), questions: PERSONAS.flatMap((persona, i) => LENS[persona].questions.map((text, j) => ({ id: `q${i}${j}`, persona, text, asked: false }))),
      useCase: [], assumptions: [], decisionCriteria: [], adoptionRisks: [], nextAction: "Read their public repositories and record what is observed.", nextDue: "", nextEvidence: form.thesis.trim(), log: [],
    } }, "Mission created");
    if (ok) router.push(`/missions/${id}`);
  };

  return (
    <Frame stage="Understand" title="Customer missions" purpose="Paste a public GitHub repository; the mission builds itself.">
      <form className="mb-4 rounded-[10px] border border-accent/25 bg-add/50 p-3 sm:p-4" onSubmit={(e) => { e.preventDefault(); if (repo.trim() && !busy) void scan(repo); }}>
        <label htmlFor="scan" className="mono mb-1.5 block text-[10.5px] uppercase tracking-[0.1em] text-go">Analyse any company</label>
        <div className="flex flex-wrap gap-2">
          <input id="scan" className={`${field} mono min-w-[220px] flex-1 !py-2`} placeholder="owner/name or https://github.com/owner/name" value={repo} onChange={(e) => setRepo(e.target.value)} disabled={Boolean(busy)} />
          <Btn type="submit" kind="primary" disabled={!repo.trim() || Boolean(busy)}>{busy && busy === repo ? "Reading the repository…" : "Analyse"}</Btn>
          <Btn kind="quiet" onClick={() => setOpen(true)}>Enter by hand</Btn>
          <Tip text="Reads Terraform, workflows and 90 days of commits from GitHub's public API. Every line it writes is observed, with a link to the file at the commit read, or inferred by a named rule and labelled. It looks nobody up and writes nothing to GitHub."><span tabIndex={0} className="self-center text-[12px] text-muted underline decoration-dotted">How it works</span></Tip>
        </div>

        {busy && <div aria-busy="true" className="mt-3 flex items-center gap-2 text-[12.5px]"><span className="skeleton h-2 w-40" />Reading {busy}: files, workflows, 90 days of commits</div>}
        {scanErr && <div className="mt-3"><ErrorBox title="The repository could not be analysed">{scanErr}</ErrorBox></div>}
      </form>

      <Tabs label="Mission views" value={tab} onChange={setTab} tabs={[{ id: "missions", label: "Missions", count: ws.missions.length }, { id: "discover", label: "Discover", count: candidates.length }]} />

      {tab === "missions" && (ws.missions.length === 0 ? <div className="mt-4"><Empty title="No missions">Analyse a repository above.</Empty></div> : (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ws.missions.map((m) => {
            const unknown = m.unknowns.filter((u) => !u.answer.trim()).length, untested = m.assumptions.filter((a) => a.status === "unvalidated").length; const v = m.scan ? fit(m.scan) : null;
            return (
              <Link key={m.id} href={`/missions/${m.id}`} className="group flex flex-col rounded-[10px] border border-line bg-surface p-4 transition-colors duration-150 hover:border-ink/50">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate text-[18px] leading-tight">{m.company}</h2><p className="mono mt-0.5 truncate text-[11px] text-muted">{m.repo || "no repository"}</p></div><span className="flex items-center gap-1.5"><Dot basis={m.basis} /><Pill tone={m.status === "parked" ? "plain" : "go"}>{m.status}</Pill></span></div>
                {v && <p className="mt-2"><Pill tone={v.tone}>{v.label}</Pill>{m.scan?.source === "live" && <span className="mono ml-2 text-[10px] uppercase tracking-wide text-muted">auto</span>}</p>}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[[m.changes.length, "infra changes"], [unknown, "unknowns"], [untested, "untested"]].map(([n, l]) => <div key={l as string} className="rounded-[6px] bg-page py-1.5"><div className="font-display text-[18px] font-semibold leading-none">{n}</div><div className="mono mt-1 text-[9.5px] uppercase tracking-wide text-muted">{l}</div></div>)}
                </div>
                <p className="mt-4 border-t border-line pt-3 text-[12.5px]"><span className="mono mr-1.5 text-[10px] uppercase tracking-wide text-go">Next</span><span className="line-clamp-2 inline">{m.nextAction}</span></p>
              </Link>);
          })}
        </div>))}

      {tab === "discover" && (
        <Card className="mt-4" title="Repositories already scanned, ranked by a rule" action={<Btn small kind="primary" disabled={Boolean(busy) || !candidates.some((c) => c.s.rank === 0)} onClick={() => void buildTop()}>{busy ? "Building…" : "Build the top 3"}</Btn>} pad={false}>
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[13px]">
            <thead><tr className="border-b border-line text-left text-[10.5px] uppercase tracking-wide text-muted"><th className="mono px-4 py-2 font-normal">Company</th><th className="mono px-2 py-2 text-right font-normal">ECS</th><th className="mono px-2 py-2 text-right font-normal">EKS</th><th className="mono px-2 py-2 text-right font-normal"><Tip text="Workflows that run Terraform" side="bottom"><span tabIndex={0}>Pipelines</span></Tip></th><th className="mono px-2 py-2 text-right font-normal"><Tip text="Commits touching Terraform in 90 days" side="bottom"><span tabIndex={0}>Infra commits</span></Tip></th><th className="mono px-2 py-2 font-normal">Signal</th><th className="px-4 py-2" /></tr></thead>
            <tbody className="divide-y divide-line">{candidates.map(({ p, s }) => (
              <tr key={p.id} className="hover:bg-page">
                <td className="px-4 py-2"><span className="block font-medium">{p.company}</span><a className="mono text-[11px] text-go underline decoration-go/30 underline-offset-2" href={p.repoUrl} target="_blank" rel="noreferrer noopener">{p.repo}</a></td>
                <td className="num px-2 py-2 text-right">{famOf(p, "ecs") || "–"}</td><td className="num px-2 py-2 text-right">{famOf(p, "eks") || "–"}</td><td className="num px-2 py-2 text-right">{p.workflowsTerraform || "–"}</td><td className="num px-2 py-2 text-right">{p.tfCommits90d}</td>
                <td className="px-2 py-2"><Pill tone={s.tone}>{s.label}</Pill></td>
                <td className="px-4 py-2 text-right"><Btn small disabled={Boolean(busy)} onClick={() => void scan(p.repo)}>{busy === p.repo ? "Reading…" : "Build mission"}</Btn></td>
              </tr>))}</tbody>
          </table></div>
          <p className="border-t border-line px-4 py-2 text-[11.5px] text-muted">Counts are from the dataset read on 29 November 2026. Building a mission reads the repository again, live. Terraform volume is not intent to buy.</p>
        </Card>)}

      <Drawer open={open} onClose={() => setOpen(false)} title="Enter a mission by hand" kicker="For a company with no public repository">
        <form onSubmit={create} className="space-y-3">
          <div><label htmlFor="mc" className={lab}>Company</label><input id="mc" className={field} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
          <div><label htmlFor="mr" className={lab}>Public repository, if any</label><input id="mr" className={`${field} mono`} placeholder="owner/name" value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} /></div>
          <div><label htmlFor="mt" className={lab}>Why this account: the evidence so far</label><textarea id="mt" rows={3} className={field} value={form.thesis} onChange={(e) => setForm({ ...form, thesis: e.target.value })} /></div>
          {err && <p role="alert" className="text-[12.5px] text-risk">{err}</p>}
          <Btn type="submit" kind="primary">Create mission</Btn>
        </form>
      </Drawer>
    </Frame>
  );
}
