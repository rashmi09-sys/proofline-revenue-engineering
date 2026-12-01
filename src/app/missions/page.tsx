"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, Empty, Pill, field, lab } from "@/components/ui";
import { Dot, Drawer, Frame } from "@/components/kit";
import { PERSONAS } from "@/lib/types";
import { LENS } from "@/lib/missions";

export default function Missions() {
  const { ws, env, mutate } = useDb();
  const router = useRouter();
  const [form, setForm] = useState({ company: "", repo: "", thesis: "" });
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  if (!ws) return null;
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const repo = form.repo.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
    if (!form.company.trim()) return setErr("Name the company.");
    if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) return setErr("Repository should look like owner/name.");
    if (form.thesis.trim().length < 20) return setErr("Say in a sentence why this account, and what evidence you have. A mission without a reason is a lead list.");
    setErr("");
    const id = `m-${form.company.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`;
    const ok = await mutate({ type: "add", collection: "missions", item: {
      id, company: form.company.trim(), website: "", repo, repoUrl: repo ? `https://github.com/${repo}` : "", headSha: "", basis: env === "demo" ? "simulated" : "observed", status: "researching", segment: "", thesis: form.thesis.trim(),
      environment: [], workflow: [], changes: [], incidents: [{ text: "None verified.", basis: "observed" }], risks: [], tools: [], unknowns: [{ id: "u1", question: "What is their deployment path, and who reviews changes to it?", answer: "" }, { id: "u2", question: "Who owns the buying decision?", answer: "" }],
      stakeholders: PERSONAS.map((persona, i) => ({ id: `s${i + 1}`, persona, cares: LENS[persona].cares, name: "", sourceUrl: "" })), questions: PERSONAS.flatMap((persona, i) => LENS[persona].questions.map((text, j) => ({ id: `q${i}${j}`, persona, text, asked: false }))),
      useCase: [], assumptions: [], decisionCriteria: [], adoptionRisks: [], nextAction: "Read their public repositories and record what is observed.", nextDue: "", nextEvidence: form.thesis.trim(), log: [],
    } }, "Mission created");
    if (ok) router.push(`/missions/${id}`);
  };
  return (
    <Frame stage="Understand" title="Customer missions" purpose="An account with a reason: observed, suspected, unasked, next." action={<Btn kind="primary" onClick={() => setOpen(true)}>New mission</Btn>}>
      {ws.missions.length === 0 ? <Empty title="No missions">Start one from the button above.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ws.missions.map((m) => {
            const unknown = m.unknowns.filter((u) => !u.answer.trim()).length, untested = m.assumptions.filter((a) => a.status === "unvalidated").length;
            return (
              <Link key={m.id} href={`/missions/${m.id}`} className="group flex flex-col rounded-[10px] border border-line bg-surface p-4 transition-colors duration-150 hover:border-ink/50">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate text-[18px] leading-tight">{m.company}</h2><p className="mono mt-0.5 truncate text-[11px] text-muted">{m.repo || "no repository"}</p></div><span className="flex items-center gap-1.5"><Dot basis={m.basis} /><Pill tone={m.status === "parked" ? "plain" : "go"}>{m.status}</Pill></span></div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[[m.changes.length, "infra changes"], [unknown, "unknowns"], [untested, "untested"]].map(([n, l]) => <div key={l as string} className="rounded-[6px] bg-page py-1.5"><div className="font-display text-[18px] font-semibold leading-none">{n}</div><div className="mono mt-1 text-[9.5px] uppercase tracking-wide text-muted">{l}</div></div>)}
                </div>
                <p className="mt-4 border-t border-line pt-3 text-[12.5px]"><span className="mono mr-1.5 text-[10px] uppercase tracking-wide text-go">Next</span><span className="line-clamp-2 inline">{m.nextAction}</span></p>
              </Link>);
          })}
        </div>)}
      <Drawer open={open} onClose={() => setOpen(false)} title="Start a mission">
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
