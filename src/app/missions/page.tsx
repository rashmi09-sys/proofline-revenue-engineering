"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Empty, Page, Pill, Sec, field, lab } from "@/components/ui";
import { SEGMENTS } from "@/lib/thesis";
import { PERSONAS } from "@/lib/types";
import { LENS } from "@/lib/missions";

export default function Missions() {
  const { ws, env, mutate } = useDb();
  const router = useRouter();
  const [form, setForm] = useState({ company: "", repo: "", thesis: "" });
  const [err, setErr] = useState("");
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
    <Page kicker="Understand" title="Customer missions" lede="A mission is an account with a reason: what was observed, what is only suspected, what nobody has asked yet, and the next thing to do about it. Terraform volume is not treated as intent to buy.">
      <Sec title="Missions" aside={<span>{ws.missions.length} in the {env} environment</span>}>
        {ws.missions.length === 0 ? <Empty title="No missions">Create one below.</Empty> : (
          <ul className="divide-y divide-line border-b border-line">
            {ws.missions.map((m) => {
              const seg = SEGMENTS.find((s) => s.id === m.segment);
              const open = m.unknowns.filter((u) => !u.answer.trim()).length;
              return (
                <li key={m.id}>
                  <Link href={`/missions/${m.id}`} className="grid gap-x-8 gap-y-1 py-4 transition-colors duration-150 hover:bg-surface md:grid-cols-[220px_1fr_260px] md:px-2">
                    <div><p className="font-display text-[17px] font-semibold leading-tight">{m.company}</p><p className="mono mt-0.5 text-[11.5px] text-muted">{m.repo || "no repository"}</p><div className="mt-1.5 flex flex-wrap gap-1"><Pill tone={m.status === "parked" ? "plain" : "go"}>{m.status}</Pill><BasisTag basis={m.basis} /></div></div>
                    <div className="text-[13.5px]"><p>{m.thesis}</p>{seg && <p className="mt-1 text-[12px] text-muted">Segment: {seg.name} · {seg.recommendation.toLowerCase()}</p>}</div>
                    <div className="text-[12.5px]"><p className="mono text-[10.5px] uppercase tracking-wide text-muted">Next</p><p>{m.nextAction}</p><p className="mt-1 text-muted">{open} unknown{open === 1 ? "" : "s"} still to ask · {m.assumptions.filter((a) => a.status === "unvalidated").length} assumptions untested</p></div>
                  </Link>
                </li>);
            })}
          </ul>)}
      </Sec>
      <Sec title="Start a mission">
        <form onSubmit={create} className="grid max-w-3xl gap-3 sm:grid-cols-2">
          <div><label htmlFor="mc" className={lab}>Company</label><input id="mc" className={field} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
          <div><label htmlFor="mr" className={lab}>Public repository, if any</label><input id="mr" className={`${field} mono`} placeholder="owner/name" value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} /></div>
          <div className="sm:col-span-2"><label htmlFor="mt" className={lab}>Why this account: the evidence so far</label><textarea id="mt" rows={2} className={field} value={form.thesis} onChange={(e) => setForm({ ...form, thesis: e.target.value })} /></div>
          {err && <p role="alert" className="text-[12.5px] text-risk sm:col-span-2">{err}</p>}
          <div><Btn type="submit" kind="primary">Create mission</Btn></div>
        </form>
      </Sec>
    </Page>
  );
}
