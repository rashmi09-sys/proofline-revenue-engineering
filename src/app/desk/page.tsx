"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Btn, Copy, Doc, Download, Empty, Note, Num, Pill, Seg, day, field, lab, usd } from "@/components/ui";
import { Card, Drawer, Frame, Tip } from "@/components/kit";
import { DEAL_STAGES, PERSONAS, type Alignment, type Roi } from "@/lib/types";
import { PRICES, U } from "@/lib/sources";
import { ROI_BLANK, roi } from "@/lib/rules";
import { proposal } from "@/lib/reports";
import { uid } from "@/lib/reducer";

const ROI_FIELDS: [keyof Roi, string, number, number][] = [["incidentsPerYear", "Deploy incidents a year", 50, 1], ["hoursPerIncident", "Hours per incident", 24, 1], ["engineersPerIncident", "Engineers involved", 12, 1], ["costPerHour", "Cost per engineer-hour, USD", 300, 5], ["delayedDeploysPerMonth", "Deploys delayed a month", 40, 1], ["hoursPerDelay", "Hours lost per delay", 12, 1], ["shareAddressablePct", "Share a review could address, %", 100, 5]];
const ALIGN: Record<Alignment, string> = { supportive: "bg-go text-white border-go", neutral: "bg-quiet border-line", opposed: "bg-risk text-white border-risk", unknown: "border-dashed border-muted/60 text-muted" };
const NEXT: Record<Alignment, Alignment> = { unknown: "supportive", supportive: "neutral", neutral: "opposed", opposed: "unknown" };

function Slide({ id, label, value, max, step, onCommit }: { id: string; label: string; value: number; max: number; step: number; onCommit: (v: number) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => v !== value && onCommit(v);
  return (
    <div className="grid grid-cols-[1fr_74px] items-center gap-x-3">
      <label htmlFor={`s-${id}`} className="col-span-2 text-[12px] text-muted">{label}</label>
      <input id={`s-${id}`} type="range" min={0} max={Math.max(max, value)} step={step} value={v} onChange={(e) => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="w-full" />
      <Num id={`roi-${id}`} label={`${label}, exact`} value={v} onCommit={(n) => onCommit(n ?? 0)} />
    </div>
  );
}

function Desk() {
  const { ws, mutate } = useDb();
  const params = useSearchParams();
  const router = useRouter();
  const [drawer, setDrawer] = useState<"proposal" | "objections" | null>(null);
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
  const starters = without.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">Open a case for{without.map((x) => <Btn key={x.id} small onClick={() => void start(x.id)}>{x.company}</Btn>)}</div>;

  if (!d || !m) return (
    <Frame stage="Convert" title="Commercial desk" purpose="List prices only. Anything else waits for the founder.">
      <Empty title="No commercial case is open">With no customer conversations the forecast is zero, and it says zero.</Empty>{starters}
    </Frame>);

  const r = roi(d.roi);
  const price = d.billing === "annual" ? PRICES[d.plan].annual : PRICES[d.plan].monthly;
  const hasInputs = Object.values(d.roi).some((v) => v > 0);
  const doc = proposal(d, m, room);
  const si = DEAL_STAGES.indexOf(d.stage);
  const scale = Math.max(r.total, price * 12, 1);
  const bars: [string, number, string][] = [["Cost of the problem, a year", r.total, "bg-ink/50"], [`Share they judge addressable (${d.roi.shareAddressablePct}%)`, r.addressable, "bg-go"], ["Plan at list, a year", price * 12, "bg-lime"]];
  const openO = d.objections.filter((o) => !o.answer.trim()).length;

  return (
    <Frame stage="Convert" title="Commercial desk" purpose="List prices only. Anything else waits for the founder."
      action={<>{ws.deals.length > 1 && <select aria-label="Commercial case" className={`${field} !w-auto`} value={d.id} onChange={(e) => router.replace(`/desk?d=${e.target.value}`, { scroll: false })}>{ws.deals.map((x) => <option key={x.id} value={x.id}>{ws.missions.find((k) => k.id === x.missionId)?.company}</option>)}</select>}<Btn kind="primary" onClick={() => setDrawer("proposal")}>Open proposal</Btn></>}>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-[18px]">{m.company}</h2><Link className="text-[12.5px] text-go underline underline-offset-2" href={`/missions/${m.id}`}>mission</Link>{room && <Link className="text-[12.5px] text-go underline underline-offset-2" href={`/rooms/${room.id}`}>decision room</Link>}</div>

      <Card title="Deal milestones" action={<span>click to move</span>}>
        <ol className="grid grid-cols-3 gap-y-3 sm:grid-cols-6">{DEAL_STAGES.map((s, i) => { const lost = s === "lost"; return (
          <li key={s} className="relative text-center">{i > 0 && <span className={`absolute right-1/2 top-[9px] hidden h-0.5 w-full sm:block ${i <= si && !lost ? "bg-go" : "bg-quiet"}`} aria-hidden />}
            <button onClick={() => patch({ stage: s }, "Stage updated")} aria-pressed={i === si} aria-label={`Stage: ${s}`} className="relative mx-auto block"><span className={`mx-auto block h-5 w-5 rounded-full border-2 ${i === si ? (lost ? "border-risk bg-risk" : "border-go bg-go ring-4 ring-lime/50") : i < si && !lost ? "border-go bg-go" : "border-line bg-surface hover:border-ink/50"}`} /><span className={`mt-1 block text-[11.5px] ${i === si ? "font-medium" : "text-muted"}`}>{s}</span></button></li>); })}</ol>
        <input aria-label="Reason the deal is advancing or stalled" className={`${field} mt-4`} placeholder="Why it is advancing or stalled, in one sentence" defaultValue={d.stallReason} key={d.id} onBlur={(e) => e.target.value !== d.stallReason && patch({ stallReason: e.target.value })} />
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card title="Pricing comparison" action={<><a className="underline underline-offset-2" href={U.pricing} target="_blank" rel="noreferrer noopener">published list</a><Seg label="Billing" value={d.billing} onChange={(v) => patch({ billing: v }, "Billing updated")} options={[{ value: "monthly", label: "Monthly" }, { value: "annual", label: "Annual" }]} /></>}>
          <div className="grid gap-2 sm:grid-cols-3">{(Object.keys(PRICES) as (keyof typeof PRICES)[]).map((k) => { const on = d.plan === k; const pr = d.billing === "annual" ? PRICES[k].annual : PRICES[k].monthly; return (
            <button key={k} onClick={() => patch({ plan: k }, "Plan updated")} aria-pressed={on} className={`rounded-[10px] border p-3 text-left transition-colors duration-150 ${on ? "border-ink bg-add/50 ring-1 ring-ink" : "border-line hover:border-ink/50"}`}>
              <span className="mono text-[10.5px] uppercase tracking-wide text-muted">{PRICES[k].label}</span>
              <span className="num mt-1 block font-display text-[24px] font-semibold leading-none">{usd(pr)}</span><span className="text-[11px] text-muted">a month</span>
              <span className="mt-2 block text-[11.5px] leading-snug">{PRICES[k].adds}</span></button>); })}</div>
          <p className="num mt-3 text-[12.5px] text-muted">First year at list: <strong className="text-ink">{usd(price * 12)}</strong>. <Tip text="The pricing page says workspace subscriptions are not active yet and allowances are proposed."><span tabIndex={0} className="underline decoration-dotted">Not yet purchasable.</span></Tip> Forecast counts it only at &ldquo;won&rdquo;.</p>
          <div className="mt-4 rounded-[8px] border border-line bg-page p-3">
            <div className="flex flex-wrap items-center gap-2"><span className="text-[12.5px] font-medium">Founder approval</span><Pill tone={d.approval === "approved" ? "go" : d.approval === "rejected" ? "risk" : d.approval === "requested" ? "lime" : "plain"}>{d.approval}</Pill>
              <span className="no-print ml-auto flex gap-1.5">{d.approval === "requested" && <><Btn small onClick={() => patch({ approval: "approved" }, "Recorded as approved by the founder")}>Record approval</Btn><Btn small kind="danger" onClick={() => patch({ approval: "rejected" }, "Recorded as rejected")}>Record rejection</Btn></>}{d.approval === "not requested" && <Btn small onClick={() => patch({ approval: "requested" }, "Approval requested")}>Request approval to send</Btn>}</span></div>
            <textarea id="dk" aria-label="Packaging request outside the published plans" rows={2} className={`${field} mt-2`} placeholder="Packaging request outside the published plans: none" defaultValue={d.packagingAsk} key={d.id} onBlur={(e) => e.target.value !== d.packagingAsk && patch({ packagingAsk: e.target.value, approval: e.target.value.trim() ? (d.approval === "not requested" ? "requested" : d.approval) : "not requested" }, "Request recorded for founder approval")} />
          </div>
        </Card>

        <Card title="Return calculator" action={<span>the customer&apos;s figures only</span>}>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">{ROI_FIELDS.map(([k, l, max, step]) => <Slide key={`${d.id}-${k}`} id={k} label={l} max={max} step={step} value={d.roi[k]} onCommit={(v) => patch({ roi: { ...d.roi, [k]: v } }, "Figure recorded")} />)}
            <div className="self-end"><label htmlFor="rs" className={lab}>Who gave these figures</label><input id="rs" className={field} placeholder="No customer figures yet" defaultValue={d.roiSource} key={d.id} onBlur={(e) => e.target.value !== d.roiSource && patch({ roiSource: e.target.value })} /></div></div>
          {!hasInputs ? <p className="mt-4 rounded-[8px] border border-dashed border-line px-3 py-3 text-[13px] text-muted">No figures entered. It stays empty until the customer supplies them; no industry averages.</p> : (
            <div className="mt-4 space-y-2.5">{bars.map(([label, v, tone]) => <div key={label}><div className="flex justify-between text-[12.5px]"><span>{label}</span><span className="num font-medium">{usd(v)}</span></div><div className="mt-1 h-2.5 rounded-full bg-quiet"><div className={`h-2.5 rounded-full ${tone}`} style={{ width: `${Math.max(1, (v / scale) * 100)}%`, transition: "width 200ms ease-out" }} /></div></div>)}
              <p className="num mono text-[11px] text-muted">{Math.round(r.incidentHours).toLocaleString("en-US")} h on incidents · {Math.round(r.delayHours).toLocaleString("en-US")} h on delays · arithmetic, not a promise of savings</p></div>)}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <Card title="Stakeholder alignment" action={<span>click to change</span>}>
          <div className="grid grid-cols-5 gap-2">{PERSONAS.map((p) => { const a = d.alignment[p] ?? "unknown"; return (
            <button key={p} aria-label={`Alignment: ${p}, ${a}`} title={`${p}: ${a}`} onClick={() => patch({ alignment: { ...d.alignment, [p]: NEXT[a] } }, "Alignment updated")} className="text-center"><span className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full border text-[13px] font-semibold ${ALIGN[a]}`}>{a === "unknown" ? "?" : a === "supportive" ? "✓" : a === "opposed" ? "✕" : "–"}</span><span className="mt-1 block truncate text-[11px] text-muted">{p.replace(" engineer", "").replace("Engineering", "Eng")}</span></button>); })}</div>
          <button onClick={() => setDrawer("objections")} className={`mt-4 flex w-full items-center justify-between rounded-[8px] border px-3 py-1.5 text-[13px] hover:border-ink/60 ${openO ? "border-risk/40 bg-risk-soft/50" : "border-line bg-page"}`}>Commercial objections<span className={`num rounded-full px-1.5 text-[11px] ${openO ? "bg-risk text-white" : "bg-quiet"}`}>{d.objections.length}</span></button>
        </Card>
        <Card title="Commercial decision timeline" action={<span className="num">{d.history.length} entries</span>}>
          <div className="flex items-stretch gap-0 overflow-x-auto pb-1">
            {[...d.history].reverse().map((h) => <div key={h.id} className="relative w-[170px] shrink-0 border-t-2 border-go pr-3 pt-2"><i className="absolute -top-[5px] left-0 h-2 w-2 rounded-full bg-go" /><span className="mono block text-[10.5px] text-muted">{day(h.at)}</span><span className="line-clamp-3 text-[12px] leading-snug">{h.text}</span></div>)}
            <div className={`relative w-[150px] shrink-0 border-t-2 border-dashed pt-2 ${d.approval === "requested" ? "border-risk" : "border-line"}`}><i className={`absolute -top-[5px] left-0 h-2 w-2 rounded-full ${d.approval === "requested" ? "bg-risk" : d.approval === "approved" ? "bg-go" : "bg-line"}`} /><span className="mono block text-[10.5px] text-muted">next</span><span className="text-[12px] font-medium">{d.approval === "requested" ? "Founder decides packaging" : d.stage === "won" || d.stage === "lost" ? `Closed: ${d.stage}` : d.approval === "approved" ? "Send proposal" : "Customer decision"}</span></div>
          </div>
          <form className="no-print mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("nh") as HTMLInputElement; if (!t.value.trim()) return; void mutate({ type: "sub.add", collection: "deals", id: d.id, list: "history", item: { id: uid("h"), at: new Date().toISOString(), text: t.value.trim() } }, "Logged"); t.value = ""; }}><input name="nh" aria-label="Negotiation note" className={field} placeholder="Log what was asked, offered or agreed" /><Btn type="submit">Log</Btn></form>
        </Card>
      </div>
      {starters}

      <Drawer open={drawer === "objections"} onClose={() => setDrawer(null)} title="Commercial objections" kicker={`${openO} unanswered`}>
        <ul className="space-y-3">{d.objections.map((o) => <li key={o.id}><p className="font-medium">&ldquo;{o.text}&rdquo;</p><textarea aria-label={`Answer: ${o.text}`} rows={2} className={`${field} mt-1`} placeholder="Unanswered" defaultValue={o.answer} onBlur={(e) => e.target.value !== o.answer && void mutate({ type: "sub.patch", collection: "deals", id: d.id, list: "objections", itemId: o.id, patch: { answer: e.target.value } }, "Saved")} /></li>)}</ul>
        <form className="no-print flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = e.currentTarget.elements.namedItem("co") as HTMLInputElement; if (!t.value.trim()) return; void mutate({ type: "sub.add", collection: "deals", id: d.id, list: "objections", item: { id: uid("o"), text: t.value.trim(), answer: "" } }, "Objection recorded"); t.value = ""; }}><input name="co" aria-label="New commercial objection" className={field} placeholder="As they said it" /><Btn type="submit">Add</Btn></form>
      </Drawer>
      <Drawer open={drawer === "proposal"} onClose={() => setDrawer(null)} title="Proposal" kicker={m.company} wide>
        {d.approval !== "approved" && <Note tone="risk">Draft. It cannot go to the customer until founder approval is recorded, and this application has no way to send it.</Note>}
        <div className="no-print flex gap-1.5"><Copy text={doc} /><Download text={doc} name={`proposal-${d.id}.md`} /></div>
        <Doc text={doc} />
      </Drawer>
    </Frame>
  );
}
export default function DeskPage() { return <Suspense fallback={null}><Desk /></Suspense>; }
