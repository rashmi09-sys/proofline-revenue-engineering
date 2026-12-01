"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, Copy, Doc, Download, Empty, Note, Num, Page, Pill, Sec, day, field, lab, usd } from "@/components/ui";
import { DEAL_STAGES, PERSONAS, type Roi } from "@/lib/types";
import { PRICES, U } from "@/lib/sources";
import { ROI_BLANK, roi, roomSummary } from "@/lib/rules";
import { proposal } from "@/lib/reports";
import { uid } from "@/lib/reducer";

const ROI_FIELDS: [keyof Roi, string][] = [["incidentsPerYear", "Deploy-related incidents a year"], ["hoursPerIncident", "Hours per incident"], ["engineersPerIncident", "Engineers involved"], ["costPerHour", "Loaded cost per engineer-hour, USD"], ["delayedDeploysPerMonth", "Deploys delayed a month"], ["hoursPerDelay", "Hours lost per delay"], ["shareAddressablePct", "Share a pre-deploy review could address, %"]];

function Desk() {
  const { ws, mutate, env } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  if (!ws) return null;
  const d = ws.deals.find((x) => x.id === params.get("d")) ?? ws.deals[0];
  const without = ws.missions.filter((m) => m.status !== "parked" && !ws.deals.some((x) => x.missionId === m.id));
  const start = async (missionId: string) => {
    const id = `deal-${missionId}`;
    const ok = await mutate({ type: "add", collection: "deals", item: { id, missionId, plan: "starter", billing: "monthly", stage: "no case yet", stallReason: "", roi: ROI_BLANK, roiSource: "", alignment: Object.fromEntries(PERSONAS.map((p) => [p, "unknown"])), history: [], objections: [], packagingAsk: "", approval: "not requested" } }, "Commercial case opened");
    if (ok) router.replace(`/desk?d=${id}`, { scroll: false });
  };
  const m = d ? ws.missions.find((x) => x.id === d.missionId) : undefined;
  const room = d ? ws.rooms.find((r) => r.missionId === d.missionId) : undefined;
  const patch = (p: Record<string, unknown>, ok = "Saved") => d && void mutate({ type: "patch", collection: "deals", id: d.id, patch: p }, ok);
  const r = d ? roi(d.roi) : null;
  const price = d ? (d.billing === "annual" ? PRICES[d.plan].annual : PRICES[d.plan].monthly) : 0;
  const hasInputs = d ? Object.values(d.roi).some((v) => v > 0) : false;
  const doc = d && m ? proposal(d, m, room) : "";

  return (
    <Page kicker="Convert" title="Commercial desk" lede="Where an evaluation becomes a decision about money: the customer's own business case, the published plans, who is aligned, what was asked for, and why it is moving or not.">
      <Note>Prices are Proofline&apos;s published list prices. The <a className="text-go underline" href={U.pricing} target="_blank" rel="noreferrer noopener">pricing page</a> says workspace subscriptions are not active yet and that allowances are proposed. No discount policy exists here: any departure from the published plans is recorded as a request and waits for the founder.</Note>
      <div className="mt-6 grid gap-x-10 lg:grid-cols-[250px_1fr]">
        <aside className="no-print mb-6 min-w-0">
          <p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Cases in {env}</p>
          {ws.deals.length === 0 && <p className="text-[13px] text-muted">None yet.</p>}
          <ul className="divide-y divide-line border-y border-line">{ws.deals.map((x) => <li key={x.id}><button onClick={() => router.replace(`/desk?d=${x.id}`, { scroll: false })} className={`w-full px-2 py-2 text-left hover:bg-surface ${d?.id === x.id ? "bg-surface shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}><span className="block text-[13.5px] font-medium">{ws.missions.find((k) => k.id === x.missionId)?.company}</span><span className="mono text-[11px] text-muted">{x.stage} · {PRICES[x.plan].label}</span></button></li>)}</ul>
          {without.length > 0 && <div className="mt-4"><p className="mono mb-1 text-[10.5px] uppercase tracking-wide text-muted">Missions without a case</p><ul className="space-y-1.5">{without.map((x) => <li key={x.id} className="flex items-center justify-between gap-2 text-[13px]"><span className="truncate">{x.company}</span><Btn small onClick={() => void start(x.id)}>Open case</Btn></li>)}</ul></div>}
        </aside>

        {!d || !m ? <Empty title="No commercial case is open">A case is opened from a mission once there is something to price. With no customer conversations, the forecast is zero, and it says zero.</Empty> : (
          <div className="min-w-0">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-[21px] leading-tight">{m.company}</h2><p className="text-[12.5px] text-muted"><Link className="text-go underline decoration-go/30 underline-offset-2" href={`/missions/${m.id}`}>Mission</Link>{room && <> · <Link className="text-go underline decoration-go/30 underline-offset-2" href={`/rooms/${room.id}`}>Decision room</Link> ({roomSummary(room.criteria).verdict.toLowerCase()})</>}</p></div>
              <div className="flex gap-2"><div><label htmlFor="ds" className={lab}>Stage</label><select id="ds" className={field} value={d.stage} onChange={(e) => patch({ stage: e.target.value }, "Stage updated")}>{DEAL_STAGES.map((s) => <option key={s}>{s}</option>)}</select></div></div></div>
            <div className="grid gap-x-10 xl:grid-cols-2">
              <div className="min-w-0">
                <Sec n="01" title="Why it is advancing or stalled"><textarea aria-label="Reason the deal is advancing or stalled" rows={2} className={field} placeholder="One sentence a stranger could act on" defaultValue={d.stallReason} onBlur={(e) => e.target.value !== d.stallReason && patch({ stallReason: e.target.value })} /></Sec>
                <Sec n="02" title="Stakeholder alignment">
                  <ul className="divide-y divide-line border-y border-line">{PERSONAS.map((p) => <li key={p} className="flex items-center justify-between gap-3 py-1.5 text-[13.5px]"><span>{p}</span><select aria-label={`Alignment: ${p}`} className={`${field} !w-36 ${d.alignment[p] === "opposed" ? "text-risk" : d.alignment[p] === "supportive" ? "text-go" : ""}`} value={d.alignment[p] ?? "unknown"} onChange={(e) => patch({ alignment: { ...d.alignment, [p]: e.target.value } }, "Alignment updated")}><option>unknown</option><option>supportive</option><option>neutral</option><option>opposed</option></select></li>)}</ul>
                </Sec>
                <Sec n="03" title="Pricing and packaging">
                  <div className="grid grid-cols-2 gap-3"><div><label htmlFor="dp" className={lab}>Plan</label><select id="dp" className={field} value={d.plan} onChange={(e) => patch({ plan: e.target.value }, "Plan updated")}>{(Object.keys(PRICES) as (keyof typeof PRICES)[]).map((k) => <option key={k} value={k}>{PRICES[k].label}</option>)}</select></div><div><label htmlFor="db" className={lab}>Billing</label><select id="db" className={field} value={d.billing} onChange={(e) => patch({ billing: e.target.value }, "Billing updated")}><option>monthly</option><option>annual</option></select></div></div>
                  <p className="mt-2 text-[13.5px]"><span className="num font-display text-[20px] font-semibold">{usd(price)}</span> a month at list{d.billing === "annual" ? ", billed annually" : ""}. Adds: {PRICES[d.plan].adds.toLowerCase()}.</p>
                  <p className="num text-[12.5px] text-muted">Expected contract value, first year at list: {usd(price * 12)}. Counted in the forecast only at stage &ldquo;won&rdquo;.</p>
                  <div className="mt-3"><label htmlFor="dk" className={lab}>Packaging request outside the published plans</label><textarea id="dk" rows={2} className={field} placeholder="None" defaultValue={d.packagingAsk} onBlur={(e) => e.target.value !== d.packagingAsk && patch({ packagingAsk: e.target.value, approval: e.target.value.trim() ? (d.approval === "not requested" ? "requested" : d.approval) : "not requested" }, "Request recorded for founder approval")} /></div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]"><span className="text-muted">Founder approval:</span><Pill tone={d.approval === "approved" ? "go" : d.approval === "rejected" ? "risk" : d.approval === "requested" ? "lime" : "plain"}>{d.approval}</Pill>
                    {d.approval === "requested" && <span className="no-print flex gap-1.5"><Btn small onClick={() => patch({ approval: "approved" }, "Recorded as approved by the founder")}>Record founder approval</Btn><Btn small kind="danger" onClick={() => patch({ approval: "rejected" }, "Recorded as rejected")}>Record rejection</Btn></span>}
                    {d.approval === "not requested" && <Btn small onClick={() => patch({ approval: "requested" }, "Approval requested")}>Request approval to send</Btn>}</div>
                </Sec>
                <Sec n="04" title="Commercial objections">
                  <ul className="space-y-3">{d.objections.map((o) => <li key={o.id}><p className="text-[13.5px] font-medium">&ldquo;{o.text}&rdquo;</p><textarea aria-label={`Answer: ${o.text}`} rows={2} className={`${field} mt-1`} placeholder="Unanswered" defaultValue={o.answer} onBlur={(e) => e.target.value !== o.answer && void mutate({ type: "sub.patch", collection: "deals", id: d.id, list: "objections", itemId: o.id, patch: { answer: e.target.value } }, "Saved")} /></li>)}</ul>
                  <form className="no-print mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("co") as HTMLInputElement; if (!t.value.trim()) return; void mutate({ type: "sub.add", collection: "deals", id: d.id, list: "objections", item: { id: uid("o"), text: t.value.trim(), answer: "" } }, "Objection recorded"); t.value = ""; }}><input name="co" aria-label="New commercial objection" className={field} placeholder="As they said it" /><Btn type="submit" small>Add</Btn></form>
                </Sec>
                <Sec n="05" title="Negotiation history">
                  <form className="no-print mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("nh") as HTMLInputElement; if (!t.value.trim()) return; void mutate({ type: "sub.add", collection: "deals", id: d.id, list: "history", item: { id: uid("h"), at: new Date().toISOString(), text: t.value.trim() } }, "Logged"); t.value = ""; }}><input name="nh" aria-label="Negotiation note" className={field} placeholder="What was asked, offered or agreed" /><Btn type="submit" small>Log</Btn></form>
                  {d.history.length === 0 ? <p className="text-[13px] text-muted">Nothing yet.</p> : <ol className="space-y-1.5 border-l border-line pl-3 text-[13px]">{d.history.map((h) => <li key={h.id}><span className="mono text-[11px] text-muted">{day(h.at)}</span> {h.text}</li>)}</ol>}
                </Sec>
              </div>
              <div className="min-w-0">
                <Sec n="06" title="Business case, on the customer's figures">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2">{ROI_FIELDS.map(([k, l]) => <div key={k} className={k === "shareAddressablePct" ? "col-span-2" : ""}><label htmlFor={`roi-${k}`} className={lab}>{l}</label><Num id={`roi-${k}`} value={d.roi[k]} onCommit={(v) => patch({ roi: { ...d.roi, [k]: v ?? 0 } }, "Figure recorded")} /></div>)}</div>
                  <div className="mt-2"><label htmlFor="rs" className={lab}>Who gave these figures, and when</label><input id="rs" className={field} placeholder="No customer figures yet" defaultValue={d.roiSource} onBlur={(e) => e.target.value !== d.roiSource && patch({ roiSource: e.target.value })} /></div>
                  {!hasInputs || !r ? <p className="mt-3 rounded-[6px] border border-dashed border-line px-3 py-3 text-[13px] text-muted">No figures entered. The model stays empty until the customer supplies them; I do not fill it with industry averages.</p> : (
                    <dl className="num mt-3 divide-y divide-line rounded-[6px] border border-line bg-surface text-[13px]">
                      <div className="flex justify-between px-3 py-1.5"><dt>Engineer-hours on incidents, a year</dt><dd>{Math.round(r.incidentHours).toLocaleString("en-US")}</dd></div>
                      <div className="flex justify-between px-3 py-1.5"><dt>Engineer-hours on delays, a year</dt><dd>{Math.round(r.delayHours).toLocaleString("en-US")}</dd></div>
                      <div className="flex justify-between px-3 py-1.5"><dt>Cost at their hourly figure</dt><dd>{usd(r.total)}</dd></div>
                      <div className="flex justify-between px-3 py-1.5 font-medium"><dt>Share they judge addressable ({d.roi.shareAddressablePct}%)</dt><dd>{usd(r.addressable)}</dd></div>
                      <div className="flex justify-between px-3 py-1.5 text-muted"><dt>Plan at list, a year</dt><dd>{usd(price * 12)}</dd></div>
                    </dl>)}
                  <p className="mt-1.5 text-[12px] text-muted">Arithmetic on the inputs above, all of them visible. Not a forecast, and not a promise of savings.</p>
                </Sec>
                <Sec n="07" title="Proposal" aside={<span className="no-print flex gap-1.5"><Copy text={doc} /><Download text={doc} name={`proposal-${d.id}.md`} /></span>}>
                  {d.approval !== "approved" && <div className="mb-2"><Note tone="risk">Draft. It cannot go to the customer until founder approval is recorded, and this application has no way to send it.</Note></div>}
                  <Doc text={doc} />
                </Sec>
              </div>
            </div>
          </div>)}
      </div>
    </Page>
  );
}
export default function DeskPage() { return <Suspense fallback={null}><Desk /></Suspense>; }
