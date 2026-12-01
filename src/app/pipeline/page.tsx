"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Button, Chip, PageHeader, Tag, fieldCls, labelCls, shortDate, usd } from "@/components/ui";
import { PLAN_LABEL, PLAN_MRR, QUALIFIED_STAGES, STAGE_PROBABILITY, daysBetween, dealRisks, dealValue, metrics, weighted } from "@/lib/revenue";
import { STAGES, STAGE_LABEL, type Deal, type PlanId, type Stage } from "@/lib/types";
import { prospectById } from "@/lib/prospects";
import { ME } from "@/lib/seed";

function Board() {
  const { db, mutate } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const [show, setShow] = useState<"all" | "observed" | "simulated">("all");
  const [riskOnly, setRiskOnly] = useState(params.get("filter") === "risk");
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [note, setNote] = useState("");
  const openId = params.get("deal");
  const focusStage = params.get("stage") as Stage | null;
  const qualifiedOnly = params.get("filter") === "qualified";

  useEffect(() => {
    if (focusStage) document.getElementById(`col-${focusStage}`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [focusStage]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && openId) router.replace("/pipeline", { scroll: false }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openId, router]);

  if (!db) return null;
  const now = Date.now();
  const m = metrics(db, now);
  const visible = db.deals.filter((d) => (show === "all" || d.provenance === show) && (!riskOnly || dealRisks(d, now).length > 0) && (!qualifiedOnly || QUALIFIED_STAGES.includes(d.stage)));
  const open = db.deals.find((d) => d.id === openId) ?? null;
  const setOpen = (id: string | null) => router.replace(id ? `/pipeline?deal=${id}` : "/pipeline", { scroll: false });
  const move = (id: string, stage: Stage) => {
    const d = db.deals.find((x) => x.id === id);
    if (d && d.stage !== stage) void mutate({ type: "deal.move", id, stage, by: ME }, `${d.name} moved to ${STAGE_LABEL[stage]}`);
  };

  return (
    <>
      <PageHeader
        title="Pipeline"
        lede={<>Drag a card to change its stage, or open it to edit. Real accounts sit in the first stages, where the evidence puts them. Later stages hold simulated records so the mechanics can be seen.</>}
        actions={<>
          <select aria-label="Show records" value={show} onChange={(e) => setShow(e.target.value as typeof show)} className={`${fieldCls} !w-auto`}>
            <option value="all">Real and simulated</option><option value="observed">Real accounts only</option><option value="simulated">Simulated only</option>
          </select>
          <label className="flex items-center gap-1.5 rounded-[6px] border border-line bg-surface px-2.5 py-1.5 text-[13px]"><input type="checkbox" checked={riskOnly} onChange={(e) => setRiskOnly(e.target.checked)} className="accent-[#ac422f]" />At risk only</label>
          {(qualifiedOnly || focusStage) && <Link href="/pipeline" className="text-[13px] text-accent-2 underline underline-offset-2">Clear filter</Link>}
        </>}
      />
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-muted">
        <span>Qualified pipeline <strong className="num font-medium text-ink">{usd(m.pipelineValue)}</strong>/month</span>
        <span>Weighted <strong className="num font-medium text-ink">{usd(m.weightedValue)}</strong>/month</span>
        <span>{visible.length} of {db.deals.length} deals shown{qualifiedOnly ? " · qualified stages only" : ""}</span>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:px-8">
        <div className="flex gap-3" style={{ minWidth: STAGES.length * 236 }}>
          {STAGES.map((stage) => {
            const deals = visible.filter((d) => d.stage === stage);
            const st = m.byStage.find((s) => s.stage === stage)!;
            return (
              <section key={stage} id={`col-${stage}`} aria-label={STAGE_LABEL[stage]}
                onDragOver={(e) => { e.preventDefault(); setOver(stage); }}
                onDragLeave={() => setOver((o) => (o === stage ? null : o))}
                onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain") || dragId; if (id) move(id, stage); setOver(null); setDragId(null); }}
                className={`flex w-[224px] shrink-0 flex-col rounded-[10px] border transition-colors duration-150 ${over === stage ? "border-accent-2 bg-accent/5" : focusStage === stage ? "border-ink/50 bg-quiet/60" : "border-line bg-quiet/50"}`}>
                <header className="border-b border-line px-3 py-2">
                  <div className="flex items-center justify-between"><h2 className="text-[13px]">{STAGE_LABEL[stage]}</h2><span className="num font-mono text-[11.5px] text-muted">{deals.length}</span></div>
                  <div className="num font-mono text-[11px] text-muted">{STAGES.indexOf(stage) < 3 ? `${Math.round(STAGE_PROBABILITY[stage] * 100)}% · not valued yet` : `${usd(st.value)} · ${Math.round(STAGE_PROBABILITY[stage] * 100)}%`}</div>
                </header>
                <ul className="flex min-h-[120px] flex-1 flex-col gap-2 p-2">
                  {deals.map((d) => {
                    const risks = dealRisks(d, now);
                    return (
                      <li key={d.id}>
                        <button draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", d.id); e.dataTransfer.effectAllowed = "move"; setDragId(d.id); }} onDragEnd={() => { setDragId(null); setOver(null); }}
                          onClick={() => setOpen(d.id)} aria-label={`Open ${d.name}`}
                          className={`w-full cursor-grab rounded-[8px] border bg-surface p-2.5 text-left transition-[border-color,opacity] duration-150 hover:border-ink/40 active:cursor-grabbing ${dragId === d.id ? "opacity-40" : ""} ${openId === d.id ? "border-accent" : "border-line"}`}>
                          <div className="flex items-start justify-between gap-2"><span className="text-[13px] font-medium leading-tight">{d.name}</span>{d.provenance === "simulated" && <Tag kind="simulated">Sim</Tag>}</div>
                          <div className="num mt-1 font-mono text-[11px] text-muted">{PLAN_LABEL[d.plan]} {usd(dealValue(d))} · {daysBetween(d.stageSince, now)}d</div>
                          {d.nextAction && <div className="mt-1 line-clamp-2 text-[12px] text-ink/80">{d.nextAction}</div>}
                          {risks.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{risks.slice(0, 2).map((r) => <Chip key={r.code} tone="risk">{r.text}</Chip>)}</div>}
                        </button>
                      </li>
                    );
                  })}
                  {deals.length === 0 && <li className="flex flex-1 items-center justify-center rounded-[8px] border border-dashed border-line px-2 py-6 text-center text-[12px] text-muted">{over === stage ? "Drop here" : "No deals"}</li>}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      {open && <Drawer deal={open} onClose={() => setOpen(null)} note={note} setNote={setNote} onMove={move} />}
    </>
  );
}

function Drawer({ deal, onClose, note, setNote, onMove }: { deal: Deal; onClose: () => void; note: string; setNote: (s: string) => void; onMove: (id: string, s: Stage) => void }) {
  const { mutate } = useDb();
  const [next, setNext] = useState(deal.nextAction);
  const [notes, setNotes] = useState(deal.notes);
  const [owner, setOwner] = useState(deal.owner);
  useEffect(() => { setNext(deal.nextAction); setNotes(deal.notes); setOwner(deal.owner); }, [deal.id, deal.nextAction, deal.notes, deal.owner]);
  const risks = dealRisks(deal);
  const p = prospectById(deal.accountId);
  const save = (patch: Partial<Pick<Deal, "owner" | "nextAction" | "nextActionDue" | "notes" | "plan">>, msg = "Saved") => void mutate({ type: "deal.update", id: deal.id, patch }, msg);

  return (
    <div className="no-print fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={deal.name}>
      <button aria-label="Close" className="absolute inset-0 bg-ink/20" onClick={onClose} />
      <div className="rise relative flex h-full w-full max-w-[460px] flex-col overflow-y-auto border-l border-line bg-surface">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface px-5 py-3">
          <div>
            <h2 className="text-[18px] leading-tight">{deal.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5"><Tag kind={deal.provenance} />{p && <Link href={`/accounts/${p.id}`} className="text-[12.5px] text-accent-2 underline underline-offset-2">Open account workspace</Link>}</div>
          </div>
          <Button small onClick={onClose}>Close</Button>
        </div>
        <div className="space-y-4 px-5 py-4">
          {risks.length > 0 && <div className="rounded-[8px] border border-risk/30 bg-risk-soft px-3 py-2 text-[12.5px] text-risk"><p className="font-medium">Deal risk</p><ul className="mt-0.5 list-disc pl-4">{risks.map((r) => <li key={r.code}>{r.text}</li>)}</ul></div>}
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls} htmlFor="d-stage">Stage</label>
              <select id="d-stage" className={fieldCls} value={deal.stage} onChange={(e) => onMove(deal.id, e.target.value as Stage)}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></div>
            <div><label className={labelCls} htmlFor="d-plan">Plan</label>
              <select id="d-plan" className={fieldCls} value={deal.plan} onChange={(e) => save({ plan: e.target.value as PlanId }, "Plan updated")}>{(Object.keys(PLAN_LABEL) as PlanId[]).map((k) => <option key={k} value={k}>{PLAN_LABEL[k]} · {usd(PLAN_MRR[k])}</option>)}</select></div>
            <div><label className={labelCls} htmlFor="d-owner">Owner</label><input id="d-owner" className={fieldCls} value={owner} onChange={(e) => setOwner(e.target.value)} onBlur={() => owner !== deal.owner && save({ owner }, "Owner updated")} /></div>
            <div><label className={labelCls} htmlFor="d-due">Next step due</label><input id="d-due" type="date" className={fieldCls} value={deal.nextActionDue ?? ""} onChange={(e) => save({ nextActionDue: e.target.value || null }, "Due date updated")} /></div>
          </div>
          <div><label className={labelCls} htmlFor="d-next">Next step</label><input id="d-next" className={fieldCls} value={next} onChange={(e) => setNext(e.target.value)} onBlur={() => next !== deal.nextAction && save({ nextAction: next }, "Next step saved")} placeholder="What happens next, and who does it" /></div>
          <dl className="num grid grid-cols-3 gap-px overflow-hidden rounded-[8px] border border-line bg-line text-[12.5px]">
            <div className="bg-surface px-3 py-2"><dt className="text-[11px] text-muted">Monthly value</dt><dd className="font-medium">{usd(dealValue(deal))}</dd></div>
            <div className="bg-surface px-3 py-2"><dt className="text-[11px] text-muted">Probability</dt><dd className="font-medium">{Math.round(STAGE_PROBABILITY[deal.stage] * 100)}%</dd></div>
            <div className="bg-surface px-3 py-2"><dt className="text-[11px] text-muted">Weighted</dt><dd className="font-medium">{usd(weighted(deal))}</dd></div>
          </dl>
          <div><label className={labelCls} htmlFor="d-notes">Notes: the problem, stakeholders, why this advances or stalls</label><textarea id="d-notes" rows={4} className={fieldCls} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== deal.notes && save({ notes }, "Notes saved")} /></div>
          <div>
            <h3 className="mb-1.5 text-[13px]">Activity</h3>
            <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; void mutate({ type: "deal.note", id: deal.id, text: note, by: ME }, "Note added").then((ok) => ok && setNote("")); }}>
              <input aria-label="Add a note" className={fieldCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Log a call, a reply or a decision" />
              <Button type="submit" small disabled={!note.trim()}>Add</Button>
            </form>
            <ol className="space-y-2 border-l border-line pl-3">
              {deal.activities.map((a) => (
                <li key={a.id} className="text-[12.5px]"><div className="font-mono text-[11px] text-muted">{shortDate(a.at)} · {a.kind} · {a.by}</div><div>{a.text}</div></li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PipelinePage() {
  return <Suspense fallback={null}><Board /></Suspense>;
}
