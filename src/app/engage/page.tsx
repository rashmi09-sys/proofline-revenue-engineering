"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useDb } from "@/components/db";
import { useCommand } from "@/components/palette";
import { PageBar } from "@/components/shell";
import { Logo } from "@/components/account";
import { AddBtn, Columns, RINGS, RecordCard, Side, Tag, sideBtn, sideInput } from "@/components/board";
import { I, type IconName } from "@/components/icons";
import { outreachDraft } from "@/lib/intel";
import { PERSONAS, type Mission } from "@/lib/types";
import { uid } from "@/lib/reducer";

type Kind = "buyer" | "outreach" | "discovery" | "followup";
const META: Record<Kind, { title: string; icon: IconName; tag: string }> = { buyer: { title: "Identify the decision owner", icon: "users", tag: "Research" }, outreach: { title: "Prepare outreach", icon: "mail", tag: "Outreach" }, discovery: { title: "Run discovery", icon: "engage", tag: "Discovery" }, followup: { title: "Follow up", icon: "clock", tag: "Follow-up" } };
const COLS = [{ id: "todo", title: "To do", ring: RINGS.todo }, { id: "doing", title: "In progress", ring: RINGS.started }, { id: "done", title: "Done", ring: RINGS.done }];
/** Tasks are derived from what is recorded on each account, so a card moves only when the work is actually done. */
function tasksFor(m: Mission): { id: string; kind: Kind; state: string; m: Mission; note: string }[] {
  const asked = m.questions.filter((q) => q.asked).length, named = m.stakeholders.filter((s) => s.name.trim()).length;
  const out = [
    { kind: "buyer" as Kind, state: named ? "done" : "todo", note: `${named}/5 identified` },
    { kind: "outreach" as Kind, state: m.log.length ? "done" : "todo", note: m.log.length ? "Conversation logged" : "Draft ready" },
    { kind: "discovery" as Kind, state: asked === 0 ? "todo" : asked === m.questions.length ? "done" : "doing", note: `${asked}/${m.questions.length} asked` },
  ];
  if (m.log.length) out.push({ kind: "followup", state: m.nextDue ? "doing" : "todo", note: m.nextDue ? `Due ${m.nextDue}` : "No date set" });
  return out.map((t) => ({ ...t, id: `${m.id}:${t.kind}`, m }));
}

export default function Engage() {
  const { ws, mutate, env, notify } = useDb();
  const cmd = useCommand();
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const tasks = useMemo(() => (ws?.missions ?? []).filter((m) => m.status !== "parked").flatMap(tasksFor), [ws]);
  if (!ws) return null;
  const t = tasks.find((x) => x.id === open);
  const sub = (m: Mission, list: string, itemId: string, patch: Record<string, unknown>, ok?: string) => void mutate({ type: "sub.patch", collection: "missions", id: m.id, list, itemId, patch }, ok);
  const text = t ? draft[t.m.id] ?? (() => { const d = outreachDraft(t.m); return `Subject: ${d.subject}\n\n${d.body}`; })() : "";

  return (
    <div className="flex h-full flex-col">
      <PageBar title="Engage" count={tasks.filter((x) => x.state !== "done").length} right={<AddBtn label="Analyse a repository" onClick={() => cmd.open("analyse")} />} />
      <Columns label="Engage board" cols={COLS} items={tasks} of={(x) => x.state} card={(x) => (
        <RecordCard key={x.id} title={META[x.kind].title} label={`${META[x.kind].title}, ${x.m.company}`} onClick={() => { setOpen(x.id); setNote(""); }} mark={<Logo name={x.m.company} repo={x.m.repo} size={20} />}
          chips={<><Tag>{x.m.company}</Tag><Tag icon={META[x.kind].icon}>{x.note}</Tag></>} />)} />
      {tasks.length === 0 && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-fg3">No active accounts. Analyse a repository to begin.</p>}

      {t && (
        <Side title={META[t.kind].title} onClose={() => setOpen(null)} kicker={<><Logo name={t.m.company} repo={t.m.repo} size={16} />{t.m.company}<span>·</span>{META[t.kind].tag}{t.m.basis === "simulated" && <><span>·</span>Simulated</>}</>}
          actions={<><Link href={`/discover?c=${t.m.id}`} className={sideBtn}><I.discover size={13} />Account</Link><Link href={`/missions/${t.m.id}`} className={sideBtn}><I.external size={12} />Full workspace</Link></>}>
          {t.kind === "buyer" && (<>
            <p className="mb-3 text-[12px] text-fg3">Nobody has been looked up. Add a name only with a public source you have checked.</p>
            <ul className="space-y-3">{PERSONAS.map((p) => { const s = t.m.stakeholders.find((x) => x.persona === p)!; return (
              <li key={p}><p className="mb-1 flex items-center justify-between"><span>{p}</span><span className="text-[11.5px] text-fg3">{s.name ? "Identified" : "Unknown"}</span></p>
                <div className="grid grid-cols-2 gap-1.5"><input aria-label={`${p} name`} className={sideInput} placeholder="Name" defaultValue={s.name} key={`n${s.id}${s.name}`} onBlur={(e) => e.target.value !== s.name && sub(t.m, "stakeholders", s.id, { name: e.target.value }, "Saved")} /><input aria-label={`${p} source`} className={sideInput} placeholder="Source, https://" defaultValue={s.sourceUrl} key={`s${s.id}${s.sourceUrl}`} onBlur={(e) => e.target.value !== s.sourceUrl && sub(t.m, "stakeholders", s.id, { sourceUrl: e.target.value }, "Saved")} /></div></li>); })}</ul>
          </>)}
          {t.kind === "outreach" && (<>
            <p className="mb-2 flex items-center gap-1.5 text-[12px] text-warn"><I.alert size={13} />A draft. Nothing can be sent from here.</p>
            <textarea aria-label="Outreach draft" rows={15} className={`${sideInput} mono text-[12px] leading-[1.6]`} value={text} onChange={(e) => setDraft({ ...draft, [t.m.id]: e.target.value })} />
            <div className="mt-2 flex gap-1.5"><button className={sideBtn} onClick={() => { void navigator.clipboard?.writeText(text); notify("ok", "Copied"); }}>Copy</button><button className={sideBtn} onClick={() => setDraft(({ [t.m.id]: _drop, ...rest }) => rest)}>Reset to evidence</button></div>
            <form className="mt-6 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; void mutate({ type: "sub.add", collection: "missions", id: t.m.id, list: "log", item: { id: uid("l"), at: new Date().toISOString(), text: note.trim() } }, "Conversation logged").then((ok) => ok && setNote("")); }}>
              <label htmlFor="lg" className="mb-1 block text-[12px] text-fg3">After a real conversation, log it. That is what moves this task to Done.</label>
              <div className="flex gap-1.5"><input id="lg" className={sideInput} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was said, by whom" /><button type="submit" disabled={!note.trim()} className={sideBtn}>Log</button></div>
            </form>
            {t.m.log.length > 0 && <ol className="mt-3 space-y-1.5 text-[12.5px] text-fg2">{t.m.log.map((l) => <li key={l.id}><span className="num mr-2 text-fg3">{l.at.slice(0, 10)}</span>{l.text}</li>)}</ol>}
          </>)}
          {t.kind === "discovery" && (<>
            {PERSONAS.map((p) => <div key={p} className="mb-4"><p className="mb-1 text-[12px] text-fg3">{p}</p><ul>{t.m.questions.filter((q) => q.persona === p).map((q) => <li key={q.id}><label className="-mx-1.5 flex cursor-pointer items-start gap-2.5 rounded-[6px] px-1.5 py-1.5 hover:bg-hover"><input type="checkbox" className="mt-0.5 accent-[#5e6ad2]" checked={q.asked} onChange={(e) => sub(t.m, "questions", q.id, { asked: e.target.checked })} /><span className={q.asked ? "text-fg3 line-through" : ""}>{q.text}</span></label></li>)}</ul></div>)}
            <p className="mb-1 text-[12px] text-fg3">Still unknown</p>
            <ul className="space-y-2">{t.m.unknowns.map((u) => <li key={u.id}><p>{u.question}</p><input aria-label={u.question} className={`${sideInput} mt-1`} placeholder="Only what the customer tells you" defaultValue={u.answer} key={u.id + u.answer} onBlur={(e) => e.target.value !== u.answer && sub(t.m, "unknowns", u.id, { answer: e.target.value }, "Answer recorded")} /></li>)}</ul>
          </>)}
          {t.kind === "followup" && (<>
            <label htmlFor="fa" className="mb-1 block text-[12px] text-fg3">Next step</label>
            <textarea id="fa" rows={3} className={sideInput} defaultValue={t.m.nextAction} key={t.m.nextAction} onBlur={(e) => e.target.value !== t.m.nextAction && void mutate({ type: "patch", collection: "missions", id: t.m.id, patch: { nextAction: e.target.value } }, "Saved")} />
            <label htmlFor="fd" className="mb-1 mt-3 block text-[12px] text-fg3">Due</label>
            <input id="fd" type="date" className={sideInput} value={t.m.nextDue} onChange={(e) => void mutate({ type: "patch", collection: "missions", id: t.m.id, patch: { nextDue: e.target.value } }, "Due date saved")} />
            <ol className="mt-5 space-y-1.5 text-[12.5px] text-fg2">{t.m.log.map((l) => <li key={l.id}><span className="num mr-2 text-fg3">{l.at.slice(0, 10)}</span>{l.text}</li>)}</ol>
          </>)}
          {env === "demo" && <p className="mt-5 text-[11.5px] text-fg3">Demo workspace: this account and its history are simulated.</p>}
        </Side>)}
    </div>
  );
}
