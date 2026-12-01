"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useDb } from "@/components/db";
import { BasisTag, Btn, Empty, EvList, Note, Page, Pill, Sec, day, field, lab } from "@/components/ui";
import { MISSION_STATUS, PERSONAS, type Persona } from "@/lib/types";
import { SEGMENTS } from "@/lib/thesis";
import { uid } from "@/lib/reducer";

export default function MissionPage() {
  const { id } = useParams<{ id: string }>();
  const { ws, mutate, env } = useDb();
  const router = useRouter();
  const [lens, setLens] = useState<Persona>("Staff engineer");
  const [note, setNote] = useState("");
  if (!ws) return null;
  const m = ws.missions.find((x) => x.id === id);
  if (!m) return <Empty title="No such mission in this environment">It may exist in the other environment. Switch at the top right, or go back to <Link className="text-go underline" href="/missions">missions</Link>.</Empty>;
  const room = ws.rooms.find((r) => r.missionId === m.id);
  const seg = SEGMENTS.find((s) => s.id === m.segment);
  const patch = (p: Record<string, unknown>, ok?: string) => void mutate({ type: "patch", collection: "missions", id: m.id, patch: p }, ok);
  const sub = (list: string, itemId: string, p: Record<string, unknown>, ok?: string) => void mutate({ type: "sub.patch", collection: "missions", id: m.id, list, itemId, patch: p }, ok);
  const who = m.stakeholders.find((s) => s.persona === lens)!;
  const openRoom = async () => {
    if (room) return router.push(`/rooms/${room.id}`);
    const rid = `room-${m.id}`;
    const ok = await mutate({ type: "add", collection: "rooms", item: { id: rid, missionId: m.id, problem: "", repo: m.repo, path: "", scope: "One repository, one environment, one deployment path, two weeks.", participants: "", timeline: "", decisionOwner: "", nextSteps: "", criteria: [], evidence: [], objections: [], blockers: [] } }, "Decision room opened");
    if (ok) router.push(`/rooms/${rid}`);
  };

  return (
    <Page kicker={`Mission · ${m.status}`} title={m.company} lede={m.thesis}
      actions={<><select aria-label="Mission status" className={`${field} !w-auto`} value={m.status} onChange={(e) => patch({ status: e.target.value }, "Status updated")}>{MISSION_STATUS.map((s) => <option key={s}>{s}</option>)}</select><Btn kind="primary" onClick={() => void openRoom()}>{room ? "Open decision room" : "Open a decision room"}</Btn></>}>
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
        <BasisTag basis={m.basis} />
        {m.repoUrl && <a className="mono text-go underline decoration-go/30 underline-offset-2" href={m.headSha ? `${m.repoUrl}/tree/${m.headSha}` : m.repoUrl} target="_blank" rel="noreferrer noopener">{m.repo}{m.headSha ? ` @ ${m.headSha.slice(0, 7)}` : ""}</a>}
        {seg && <Link href={`/thesis#${seg.id}`} className="text-go underline decoration-go/30 underline-offset-2">Segment: {seg.name}</Link>}
      </div>

      <div className="grid gap-x-10 lg:grid-cols-[1.2fr_1fr]">
        <div className="min-w-0">
          <Sec n="01" title="Technical environment">{m.environment.length ? <EvList items={m.environment} /> : <p className="text-[13.5px] text-muted">Nothing observed yet.</p>}</Sec>
          <Sec n="02" title="Release and deployment workflow">{m.workflow.length ? <EvList items={m.workflow} /> : <p className="text-[13.5px] text-muted">Nothing observed yet.</p>}</Sec>
          <Sec n="03" title="Relevant infrastructure changes" aside={m.changes.length ? <BasisTag basis="observed" /> : null}>
            {m.changes.length === 0 ? <p className="text-[13.5px] text-muted">None recorded.</p> : (
              <ul className="divide-y divide-line text-[13.5px]">{m.changes.map((c) => (
                <li key={c.url} className="py-2"><div className="flex flex-wrap items-baseline justify-between gap-x-3"><a className="text-go underline decoration-go/30 underline-offset-2" href={c.url} target="_blank" rel="noreferrer noopener">{c.title}</a><span className="mono text-[11px] text-muted">{day(c.date)}</span></div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5"><span className="mono truncate text-[11px] text-muted">{c.file}</span>{c.families.map((f) => <Pill key={f}>{f}</Pill>)}</div></li>))}</ul>)}
            {m.changes.length > 0 && <p className="mt-1.5 text-[12px] text-muted">Tags show which failure family a diff touches, by pattern. They are not findings and say nothing about whether the change was sound.</p>}
          </Sec>
          <Sec n="04" title="Documented incidents"><EvList items={m.incidents} /></Sec>
          <Sec n="05" id="risks" title="Potential deployment risks" aside={<span>Hypotheses, not confirmed failures</span>}>{m.risks.length ? <EvList items={m.risks} /> : <p className="text-[13.5px] text-muted">None proposed.</p>}</Sec>
          <Sec n="06" title="Current review and reliability tools"><EvList items={m.tools} /></Sec>
          <Sec n="07" title="Proposed Proofline use case">{m.useCase.length ? <EvList items={m.useCase} /> : <p className="text-[13.5px] text-muted">Not proposed yet.</p>}</Sec>
          <Sec n="08" title="Risks to adoption">{m.adoptionRisks.length ? <EvList items={m.adoptionRisks} /> : <p className="text-[13.5px] text-muted">None recorded.</p>}</Sec>
        </div>

        <div className="min-w-0">
          <Sec n="09" title="Next action">
            <label htmlFor="na" className={lab}>What happens next</label>
            <textarea id="na" rows={2} className={field} defaultValue={m.nextAction} onBlur={(e) => e.target.value !== m.nextAction && patch({ nextAction: e.target.value }, "Next action saved")} />
            <div className="mt-2 grid grid-cols-[150px_1fr] gap-2">
              <div><label htmlFor="nd" className={lab}>Due</label><input id="nd" type="date" className={field} value={m.nextDue} onChange={(e) => patch({ nextDue: e.target.value }, "Due date saved")} /></div>
              <div><label htmlFor="ne" className={lab}>Evidence that supports doing this</label><input id="ne" className={field} defaultValue={m.nextEvidence} onBlur={(e) => e.target.value !== m.nextEvidence && patch({ nextEvidence: e.target.value }, "Saved")} /></div>
            </div>
            {!m.nextEvidence.trim() && <p className="mt-1 text-[12px] text-risk">A next action with no evidence behind it is a guess.</p>}
          </Sec>

          <Sec n="10" id="committee" title="Buying committee, by lens" aside={<span>{m.stakeholders.filter((s) => s.name).length} of 5 identified</span>}>
            <div className="no-print mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Lens">
              {PERSONAS.map((p) => <button key={p} role="tab" aria-selected={lens === p} onClick={() => setLens(p)} className={`rounded-[4px] border px-2 py-1 text-[12.5px] ${lens === p ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-ink/50"}`}>{p}{m.stakeholders.find((s) => s.persona === p)?.name ? " ●" : ""}</button>)}
            </div>
            <p className="text-[13.5px]"><span className="mono text-[10.5px] uppercase tracking-wide text-muted">What this person judges</span><br />{who.cares}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div><label htmlFor="sn" className={lab}>Name, once verified</label><input id="sn" key={`n${who.id}`} className={field} defaultValue={who.name} onBlur={(e) => e.target.value !== who.name && sub("stakeholders", who.id, { name: e.target.value }, "Contact saved")} /></div>
              <div><label htmlFor="ss" className={lab}>Public source</label><input id="ss" key={`s${who.id}`} className={field} placeholder="https://" defaultValue={who.sourceUrl} onBlur={(e) => e.target.value !== who.sourceUrl && sub("stakeholders", who.id, { sourceUrl: e.target.value }, "Source saved")} /></div>
            </div>
            {!who.name && <p className="mt-1 text-[12px] text-muted">Not identified. No one has been looked up; add a name only with a source you have checked.</p>}
            <p className="mono mt-4 mb-1 text-[10.5px] uppercase tracking-wide text-muted">Discovery questions for this lens</p>
            <ul className="space-y-1.5">{m.questions.filter((q) => q.persona === lens).map((q) => <li key={q.id}><label className="flex cursor-pointer items-start gap-2 text-[13.5px]"><input type="checkbox" className="mt-1 accent-[#0c3b26]" checked={q.asked} onChange={(e) => sub("questions", q.id, { asked: e.target.checked })} /><span className={q.asked ? "text-muted" : ""}>{q.text}</span></label></li>)}</ul>
          </Sec>

          <Sec n="11" title="Missing discovery information" aside={<span>{m.unknowns.filter((u) => !u.answer.trim()).length} open</span>}>
            <ul className="space-y-3">{m.unknowns.map((u) => (
              <li key={u.id}><label htmlFor={`u-${u.id}`} className="block text-[13.5px]">{u.question}</label>
                <div className="mt-1 flex items-start gap-2"><input id={`u-${u.id}`} className={field} placeholder="Unknown. Fill in only what the customer tells you" defaultValue={u.answer} onBlur={(e) => e.target.value !== u.answer && sub("unknowns", u.id, { answer: e.target.value }, "Answer recorded")} />{u.answer.trim() ? <BasisTag basis={env === "demo" ? "simulated" : "customer"} /> : null}</div></li>))}</ul>
          </Sec>

          <Sec n="12" title="Assumptions" aside={<span>Update after each conversation</span>}>
            {m.assumptions.length === 0 ? <p className="text-[13.5px] text-muted">None recorded.</p> : (
              <ul className="space-y-3">{m.assumptions.map((a) => (
                <li key={a.id} className="grid gap-2 sm:grid-cols-[1fr_140px]">
                  <div><p className="text-[13.5px]">{a.text}</p><input aria-label={`Note on: ${a.text}`} className={`${field} mt-1`} placeholder="What you learned" defaultValue={a.note} onBlur={(e) => e.target.value !== a.note && sub("assumptions", a.id, { note: e.target.value }, "Note saved")} /></div>
                  <select aria-label={`Status of: ${a.text}`} className={`${field} self-start ${a.status === "confirmed" ? "text-go" : a.status === "refuted" ? "text-risk" : ""}`} value={a.status} onChange={(e) => sub("assumptions", a.id, { status: e.target.value }, "Assumption updated")}><option>unvalidated</option><option>confirmed</option><option>refuted</option></select>
                </li>))}</ul>)}
            <form className="no-print mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const el = (e.currentTarget.elements.namedItem("assume") as HTMLInputElement); if (!el.value.trim()) return; void mutate({ type: "sub.add", collection: "missions", id: m.id, list: "assumptions", item: { id: uid("a"), text: el.value.trim(), status: "unvalidated", note: "" } }, "Assumption added"); el.value = ""; }}>
              <input name="assume" aria-label="New assumption" className={field} placeholder="Add an assumption you are relying on" /><Btn type="submit" small>Add</Btn>
            </form>
          </Sec>

          <Sec n="13" title="Evaluation plan and decision criteria">
            {room ? <p className="text-[13.5px]"><Link href={`/rooms/${room.id}`} className="text-go underline decoration-go/30 underline-offset-2">Decision room</Link>: {room.criteria.length} criteria, {room.criteria.filter((c) => c.state === "passed").length} passed. {room.scope}</p> : <Note>No evaluation is planned. Open a decision room when the customer has stated a problem worth testing.</Note>}
            <ul className="mt-2 list-disc pl-4 text-[13.5px]">{m.decisionCriteria.map((c) => <li key={c}>{c}</li>)}</ul>
          </Sec>

          <Sec n="14" title="Conversation log">
            <form className="no-print mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; void mutate({ type: "sub.add", collection: "missions", id: m.id, list: "log", item: { id: uid("l"), at: new Date().toISOString(), text: note.trim() } }, "Logged").then((ok) => ok && setNote("")); }}>
              <input aria-label="Log entry" className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was said, by whom" /><Btn type="submit" small disabled={!note.trim()}>Log</Btn>
            </form>
            {m.log.length === 0 ? <p className="text-[13px] text-muted">No conversations yet.</p> : <ol className="space-y-1.5 border-l border-line pl-3 text-[13px]">{m.log.map((l) => <li key={l.id}><span className="mono text-[11px] text-muted">{day(l.at)}</span> {l.text}</li>)}</ol>}
          </Sec>
        </div>
      </div>
    </Page>
  );
}
