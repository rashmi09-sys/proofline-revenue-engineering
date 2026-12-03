"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { PageBar } from "@/components/shell";
import { AddBtn, Side, sideBtn, sideInput } from "@/components/board";
import { I } from "@/components/icons";
import { CSV_HEADER, CSV_TEMPLATE, hours, pct, summarise, summaryText, type Comparison, type ReviewerStats } from "@/lib/compare";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
function Badge({ c }: { c: Comparison }) {
  return c.basis === "simulated"
    ? <span className="inline-flex h-[22px] items-center gap-1.5 rounded-[5px] bg-warnsoft px-2 text-[11.5px] font-medium text-warn"><span className="h-1.5 w-1.5 rounded-full bg-warn" />Simulated example</span>
    : <span className="inline-flex h-[22px] items-center gap-1.5 rounded-[5px] bg-oksoft px-2 text-[11.5px] font-medium text-ok"><span className="h-1.5 w-1.5 rounded-full bg-ok" />Measured · imported</span>;
}
/** One reviewer: what the customer's team did with its findings. */
function Bar({ r, max }: { r: ReviewerStats; max: number }) {
  const w = (n: number) => `${(n / Math.max(1, max)) * 100}%`;
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-raised" role="img" aria-label={`${r.name}: ${r.fixed} fixed, ${r.dismissed} dismissed, ${r.open} open`}>
      <span className="bg-ok" style={{ width: w(r.fixed) }} /><span className="bg-fg3" style={{ width: w(r.dismissed) }} /><span className="bg-warn" style={{ width: w(r.open) }} />
    </div>
  );
}
const ROWS: { label: string; hint: string; get: (r: ReviewerStats) => string; strong?: boolean }[] = [
  { label: "Findings raised", hint: "Every finding in the import", get: (r) => String(r.findings) },
  { label: "Fixed by the team", hint: "The team changed the code because of the finding", get: (r) => `${r.fixed} · ${pct(r.fixed, r.findings)}` },
  { label: "Dismissed", hint: "The team closed it without a change", get: (r) => `${r.dismissed} · ${pct(r.dismissed, r.findings)}` },
  { label: "Raised by both", hint: "Another reviewer flagged the same file within three lines on the same pull request", get: (r) => String(r.overlapping) },
  { label: "Raised by this reviewer alone", hint: "No other reviewer flagged that place", get: (r) => String(r.unique) },
  { label: "Fixed, and raised by this reviewer alone", hint: "Defects that would have merged with the other reviewer only", get: (r) => String(r.uniqueFixed), strong: true },
  { label: "Median review to merge", hint: "From the reviewer's review to merge, where both times were imported", get: (r) => hours(r.medianHours) },
];

function Inner() {
  const { ws, env, setEnv, adopt, mutate, notify } = useDb();
  const router = useRouter();
  const want = useSearchParams().get("c");
  const [importing, setImporting] = useState(false);
  const [form, setForm] = useState({ name: "", source: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const list = useMemo(() => ws?.comparisons ?? [], [ws]);
  const cur = list.find((c) => c.id === want) ?? list[0];
  const sum = useMemo(() => (cur ? summarise(cur) : null), [cur]);
  useEffect(() => { setOpen(null); }, [cur?.id]);
  if (!ws) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErrs([]);
    try {
      const res = await fetch("/api/compare", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ env, ...form }) });
      const data = await res.json();
      if (!res.ok) { setErrs(data.errors?.length ? data.errors : [data.error ?? "Import failed"]); return; }
      adopt(data.db); setImporting(false); setForm({ name: "", source: "", text: "" });
      notify("ok", `${data.imported} findings imported${data.skipped.length ? `, ${data.skipped.length} rows skipped` : ""}`);
      router.replace(`/prove/compare?c=${data.id}`);
    } catch (x) { setErrs([(x as Error).message]); } finally { setBusy(false); }
  };
  const pick = async (f?: File) => { if (!f) return; if (f.size > 600_000) { setErrs(["The file is larger than 600 kB"]); return; } const text = await f.text(); setForm((v) => ({ ...v, text, name: v.name || f.name.replace(/\.(csv|json)$/i, "") })); };
  const template = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv" })); a.download = "reviewer-comparison-template.csv"; a.click(); URL.revokeObjectURL(a.href); };
  const copy = async () => { if (!cur) return; try { await navigator.clipboard.writeText(summaryText(cur)); notify("ok", "Summary copied"); } catch { notify("error", "Copy is not available in this browser"); } };
  const max = Math.max(1, ...(sum?.reviewers.map((r) => r.findings) ?? [1]));

  return (
    <div className="flex h-full flex-col">
      <PageBar title="Reviewer comparison" count={list.length}
        left={list.length > 1 ? <div role="tablist" aria-label="Comparisons" className="flex min-w-0 gap-1 overflow-x-auto">{list.map((c) => <button key={c.id} role="tab" aria-selected={c.id === cur?.id} onClick={() => router.replace(`/prove/compare?c=${c.id}`)} className={`h-7 max-w-[220px] shrink-0 truncate rounded-[6px] px-2.5 text-[12.5px] ${c.id === cur?.id ? "bg-active text-fg" : "text-fg2 hover:bg-hover"}`}>{c.name}</button>)}</div> : undefined}
        right={<AddBtn label="Import evaluation results" onClick={() => { setErrs([]); setImporting(true); }} />} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-24 pt-5 sm:px-6">
        {!cur || !sum ? (
          <div className="mx-auto mt-[12vh] max-w-[440px] text-center">
            <p className="text-[15px] font-medium">No measured comparison yet</p>
            <p className="mt-1.5 text-fg2">Run Proofline and the customer&apos;s current reviewer on the same pull requests, export what each found and what the team did with it, and import it here.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2"><button className={`${sideBtn} !border-transparent bg-accent !text-white`} onClick={() => setImporting(true)}><I.plus size={13} />Import results</button>{env === "live" && <button className={sideBtn} onClick={() => setEnv("demo")}>See a simulated example</button>}</div>
            <p className="mt-4 text-[12px] text-fg3">Nothing is shown here until real results are imported.</p>
          </div>
        ) : (
          <div className="mx-auto max-w-[920px]">
            <div className="flex flex-wrap items-center gap-2"><Badge c={cur} /><span className="text-[12px] text-fg3">{sum.prs} pull requests · {cur.findings.length} findings · {cur.basis === "simulated" ? "seeded" : "imported"} {day(cur.importedAt)}</span>
              <span className="ml-auto flex gap-1.5"><button className={sideBtn} onClick={copy}><I.doc size={12} />Copy summary</button><button className={sideBtn} aria-label="Remove this comparison" title="Remove this comparison" onClick={() => void mutate({ type: "remove", collection: "comparisons", id: cur.id }, "Comparison removed")}><I.x size={12} /></button></span></div>
            <h1 className="mt-2.5 text-[18px] font-medium leading-snug">{cur.name}</h1>
            <p className="mt-1 text-[12.5px] text-fg3">{cur.basis === "simulated" ? "Invented rows that show the shape of the report. Not a measurement and not a Proofline result." : <>Source: {cur.source}. Counted from the imported rows; this application did not verify the export.</>}</p>

            <div className="mt-5 grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(240px, 1fr))` }}>
              {sum.reviewers.map((r) => (
                <section key={r.name} aria-label={r.name} className="min-w-0 rounded-[10px] bg-raised/60 p-4 ring-1 ring-line">
                  <h2 className="truncate text-[13px] font-medium" title={r.name}>{r.name}</h2>
                  <p className="mt-3 flex items-baseline gap-2"><span className="num text-[30px] font-medium leading-none">{r.uniqueFixed}</span><span className="text-[12px] text-fg2">fixed defects only this reviewer raised</span></p>
                  <div className="mt-4"><Bar r={r} max={max} /></div>
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-fg2"><span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-ok" />{r.fixed} fixed</span><span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-fg3" />{r.dismissed} dismissed</span><span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-warn" />{r.open} open</span></p>
                </section>))}
            </div>

            <div className="mt-5 overflow-x-auto rounded-[10px] ring-1 ring-line">
              <table className="w-full text-[13px]" style={{ minWidth: sum.reviewers.length > 2 ? 200 + sum.reviewers.length * 130 : undefined }}>
                <thead><tr className="text-left text-[11.5px] text-fg3"><th className="px-3 py-2.5 align-bottom font-normal sm:px-4">Measure</th>{sum.reviewers.map((r) => <th key={r.name} className="px-3 py-2.5 text-right align-bottom font-normal sm:px-4">{r.name}</th>)}</tr></thead>
                <tbody>{ROWS.map((row) => <tr key={row.label} className="border-t border-line" title={row.hint}><td className={`px-3 py-2.5 sm:px-4 ${row.strong ? "font-medium" : "text-fg2"}`}>{row.label}</td>{sum.reviewers.map((r) => <td key={r.name} className={`num whitespace-nowrap px-3 py-2.5 text-right sm:px-4 ${row.strong ? "font-medium text-fg" : ""} ${row.get(r) === "Not imported" ? "text-fg3" : ""}`}>{row.get(r)}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className="mt-2 text-[12px] text-fg3">{sum.sharedIssues} {sum.sharedIssues === 1 ? "place was" : "places were"} flagged by more than one reviewer. Counts only: severity is not judged, and a small sample proves little.</p>

            <div className="mt-5 flex flex-wrap gap-1.5">{sum.reviewers.filter((r) => r.uniqueFixed > 0).map((r) => <button key={r.name} aria-expanded={open === r.name} onClick={() => setOpen(open === r.name ? null : r.name)} className={`${sideBtn} ${open === r.name ? "bg-active !text-fg" : ""}`}><I.chevron size={12} className={open === r.name ? "rotate-90" : ""} />{r.uniqueFixed} fixed only via {r.name}</button>)}</div>
            {open && <ul className="rise mt-2 divide-y divide-line rounded-[10px] ring-1 ring-line">{sum.reviewers.find((r) => r.name === open)?.uniqueFixedList.slice(0, 40).map((f, i) => <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2.5"><span className="num w-12 shrink-0 text-fg3">#{f.pr}</span><span className="min-w-0 flex-1">{f.title || "Untitled finding"}</span><span className="mono truncate text-[11.5px] text-fg3">{f.file}{f.line ? `:${f.line}` : ""}</span></li>)}</ul>}
          </div>)}
      </div>

      {importing && (
        <Side title="Import evaluation results" kicker={<span>Stored in your own workspace · {env === "live" ? "Live" : "Demo"}</span>} onClose={() => setImporting(false)}>
          <form onSubmit={submit} className="space-y-3.5">
            <div><label htmlFor="cn" className="mb-1 block text-[12px] text-fg2">Name</label><input id="cn" required maxLength={120} className={sideInput} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Customer, repositories and dates" /></div>
            <div><label htmlFor="cs" className="mb-1 block text-[12px] text-fg2">Where the results came from</label><input id="cs" required maxLength={300} className={sideInput} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="Who exported it, from which tools, covering which weeks" /></div>
            <div>
              <div className="mb-1 flex items-center gap-2"><label htmlFor="ct" className="text-[12px] text-fg2">CSV or JSON</label><span className="ml-auto flex gap-1.5"><button type="button" className={sideBtn} onClick={() => file.current?.click()}>Choose file</button><button type="button" className={sideBtn} onClick={template}>Template</button></span><input ref={file} type="file" accept=".csv,.json,text/csv,application/json" className="hidden" aria-label="Results file" onChange={(e) => void pick(e.target.files?.[0])} /></div>
              <textarea id="ct" required rows={9} spellCheck={false} className={`${sideInput} mono text-[11.5px] leading-relaxed`} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder={CSV_HEADER} />
              <p className="mt-1.5 text-[12px] text-fg3">One row per finding. Outcome is fixed, dismissed or open. The two dates are optional and give review-to-merge time.</p>
            </div>
            {errs.length > 0 && <ul role="alert" className="space-y-0.5 text-[12.5px] text-risk">{errs.map((x) => <li key={x}>{x}</li>)}</ul>}
            <button type="submit" disabled={busy} className={`${sideBtn} !border-transparent bg-accent !text-white`}>{busy ? "Importing…" : "Import"}</button>
          </form>
        </Side>)}
    </div>
  );
}
export default function Compare() { return <Suspense><Inner /></Suspense>; }
