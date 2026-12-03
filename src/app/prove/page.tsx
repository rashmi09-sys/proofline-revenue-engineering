"use client";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import data from "../../../data/benchmark/benchmark.json";
import audit from "../../../data/benchmark/audit.json";
import { PageBar } from "@/components/shell";
import { Side, Tag, sideBtn } from "@/components/board";
import { I } from "@/components/icons";

type Result = { caseId: string; reviewer: string; outcome: string; findings: number; duplicates: number; ranAt: string; raw: string; rawFile: string; note: string };
const results = data.results as Result[];
const VTONE: Record<string, string> = { "known defect": "text-ok", actionable: "text-ok", minor: "text-fg2", "false positive": "text-risk", duplicate: "text-fg3", uncertain: "text-warn" };
const RATES = audit.rates as Record<string, { findings: number; knownDefect: number; actionable: number; minor: number; falsePositive: number; duplicate: number; uncertain: number; validUnique: number; validShared: number; casesReviewed: number; knownDefectsFound: number }>;
const pc = (n: number, d: number) => `${n} of ${d} · ${d ? Math.round((n / d) * 100) : 0}%`;
const AROWS: [string, string, (r: (typeof RATES)[string]) => string][] = [
  ["Known defects found", "Out of the cases the reviewer completed. Ground truth: the maintainers' fixes", (r) => pc(r.knownDefectsFound, r.casesReviewed)],
  ["Actionable findings", "Known defect or a real defect worth fixing, out of all inline findings", (r) => pc(r.knownDefect + r.actionable, r.findings)],
  ["Valid but minor", "Edge cases, test gaps, documentation points", (r) => pc(r.minor, r.findings)],
  ["False positives", "Contradicted by the code or toolchain", (r) => pc(r.falsePositive, r.findings)],
  ["Duplicates", "Repeats another finding in the same review", (r) => pc(r.duplicate, r.findings)],
  ["Uncertain", "Could not be confirmed or refuted from the code read", (r) => pc(r.uncertain, r.findings)],
  ["Valid findings only this reviewer raised", "Valid = known defect, actionable or minor", (r) => `${r.validUnique} (${r.validShared} more raised by both)`],
];
const gh = (repo: string, pr: number) => `https://github.com/${repo}/pull/${pr}`;
const A = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer noopener" className="text-accentfg hover:underline">{children}</a>;

function Inner() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp.get("case"), method = sp.get("method") === "1";
  const cur = data.cases.find((c) => c.id === id);
  const tested = data.reviewers.filter((r) => r.status === "tested"), untested = data.reviewers.filter((r) => r.status !== "tested");
  const cell = (caseId: string, reviewer: string) => { const r = results.find((x) => x.caseId === caseId && x.reviewer === reviewer); return !r || r.outcome === "none" ? <span className="text-fg3">No review</span> : <span title={r.note}><span className={`inline-flex items-center gap-1.5 ${r.outcome === "hit" ? "font-medium text-ok" : "text-fg2"}`}><span className={`h-1.5 w-1.5 rounded-full ${r.outcome === "hit" ? "bg-ok" : "bg-fg3"}`} />{r.outcome === "hit" ? "Found" : "Missed"}</span></span>; };
  return (
    <div className="flex h-full flex-col">
      <PageBar title="Reviewer benchmark" count={data.cases.length} right={<button className={sideBtn} onClick={() => router.replace("/prove?method=1")}><I.doc size={12} />Method and limits</button>} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-24 pt-5 sm:px-6">
        <div className="mx-auto max-w-[860px]">
          <p className="text-fg2">Seven real bugs that maintainers later fixed. Each reviewer saw the same pull request.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{tested.map((r) => { const x = RATES[r.id]; return (
            <section key={r.id} aria-label={r.name} className="rounded-[10px] bg-raised/60 p-4 ring-1 ring-line"><h2 className="text-[13px] font-medium">{r.name}</h2>
              <p className="mt-3 flex items-baseline gap-2"><span className="num text-[30px] font-medium leading-none">{x.knownDefectsFound}<span className="text-fg3"> / {x.casesReviewed}</span></span><span className="text-[12px] text-fg2">known bugs found</span></p>
              <p className="mt-3 text-[12px] text-fg2">{x.findings} findings · {x.knownDefect + x.actionable} actionable · {x.falsePositive} false positive</p></section>); })}</div>
          <div className="mt-4 overflow-x-auto rounded-[10px] ring-1 ring-line">
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-[11.5px] text-fg3"><th className="px-4 py-2.5 font-normal">Bug</th>{tested.map((r) => <th key={r.id} className="px-3 py-2.5 font-normal">{r.name}</th>)}</tr></thead>
              <tbody>{data.cases.map((c) => <tr key={c.id} className="cursor-pointer border-t border-line hover:bg-hover" onClick={() => router.replace(`/prove?case=${c.id}`)}>
                <td className="px-4 py-2.5"><button className="text-left" aria-label={c.id}><span className="font-[450]">{c.short}</span><span className="ml-2 text-[11.5px] text-fg3">{c.repo.split("/")[1]} #{c.introducing.pr}</span></button></td>
                {tested.map((r) => <td key={r.id} className="whitespace-nowrap px-3 py-2.5 text-[12.5px]">{cell(c.id, r.id)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] text-fg3">Too few cases to rank anyone. Not tested: {untested.map((r) => r.name).join(", ")}. Verdicts on findings are AI-assisted.</p>
        </div>
      </div>
      {method && (
        <Side title="Method and limits" kicker={<>Measured {data.updatedAt} · raw output stored</>} onClose={() => router.replace("/prove")}>
          <h3 className="text-[12px] text-fg3">How cases were chosen</h3><p className="mt-1 leading-relaxed">{data.selection}</p>
          <h3 className="mt-4 text-[12px] text-fg3">What is judged</h3><p className="mt-1 leading-relaxed">{data.judged}</p>
          <h3 className="mt-4 text-[12px] text-fg3">Audit of all {audit.items.length} findings</h3><p className="mt-1 text-[12.5px] text-warn">{audit.basis}</p>
          <table className="mt-1 w-full text-[12.5px]"><thead><tr className="text-left text-fg3"><th className="py-1.5 font-normal">Measure</th><th className="py-1.5 font-normal">Proofline</th><th className="py-1.5 font-normal">CodeRabbit</th></tr></thead>
            <tbody>{AROWS.map(([label, hint, get]) => <tr key={label} className="border-t border-line" title={hint}><td className="py-1.5 pr-2">{label}</td><td className="num whitespace-nowrap py-1.5 pr-2">{get(RATES.proofline)}</td><td className="num whitespace-nowrap py-1.5">{get(RATES.coderabbit)}</td></tr>)}</tbody></table>
          <h3 className="mt-4 text-[12px] text-fg3">Limits</h3><ul className="mt-1 list-disc space-y-1 pl-4 leading-relaxed">{data.limits.map((l) => <li key={l}>{l}</li>)}</ul>
          <h3 className="mt-4 text-[12px] text-fg3">Reviewer status</h3><ul className="mt-1 space-y-2">{data.reviewers.map((r) => <li key={r.id}><span className="font-[450]">{r.name}</span> <span className="text-fg3">· {r.status}</span><span className="block text-[12.5px] text-fg2">{r.why}. <A href={r.source}>{r.access}</A></span></li>)}</ul>
        </Side>)}
      {cur && (
        <Side title={cur.defect} kicker={<>{cur.repo} · validated {cur.validated}</>} onClose={() => router.replace("/prove")}
          actions={<><a className={sideBtn} href={gh(cur.repo, cur.introducing.pr)} target="_blank" rel="noreferrer noopener"><I.external size={12} />Change #{cur.introducing.pr}</a><a className={sideBtn} href={gh(cur.repo, cur.fix.pr)} target="_blank" rel="noreferrer noopener"><I.check size={12} />Fix #{cur.fix.pr}</a></>}>
          <h3 className="text-[12px] text-fg3">The change under review</h3><p className="mt-1">{cur.introducing.title} <span className="text-fg3">· merged {cur.introducing.date} · {cur.introducing.commit}</span></p>
          <h3 className="mt-4 text-[12px] text-fg3">How it was validated</h3><p className="mt-1 leading-relaxed">{cur.validation}</p><p className="mt-1 text-fg2">Fixed by the maintainers on {cur.fix.date} in {cur.fix.commit}.</p>
          <h3 className="mt-4 text-[12px] text-fg3">Test pull request</h3><p className="mt-1"><A href={cur.pullRequest}>{cur.pullRequest.replace("https://github.com/", "")}</A> <span className="mono text-[11.5px] text-fg3">{cur.branches.base} → {cur.branches.head}</span></p>
          <h3 className="mt-4 text-[12px] text-fg3">Reproduce</h3><pre className="mono mt-1 overflow-x-auto whitespace-pre-wrap rounded-[6px] bg-raised p-2.5 text-[11px] leading-relaxed text-fg2">{cur.reproduce}</pre>
          <h3 className="mt-4 text-[12px] text-fg3">Results</h3>
          {results.filter((r) => r.caseId === cur.id).length === 0 ? <p className="mt-1 text-fg2">None. No reviewer has been run on this case.</p> : <ul className="mt-1 space-y-2">{results.filter((r) => r.caseId === cur.id).map((r) => <li key={r.reviewer}><span className="font-[450]">{data.reviewers.find((x) => x.id === r.reviewer)?.name}</span>: {r.outcome === "none" ? "no review posted" : r.outcome === "hit" ? "found the known defect" : "missed the known defect"}{r.outcome !== "none" && <span className="text-fg2"> · {r.findings} inline findings, {r.duplicates} duplicated · {r.ranAt.slice(0, 16).replace("T", " ")} UTC</span>} · <A href={r.raw}>{r.outcome === "hit" ? "the finding" : "raw output"}</A>{r.note && <span className="mt-0.5 block text-[12.5px] text-fg2">{r.note}</span>}</li>)}</ul>}
          <h3 className="mt-4 text-[12px] text-fg3">Every finding on this case · AI-assisted verdicts</h3>
          <ul className="mt-1 divide-y divide-line">{audit.items.filter((x) => x.case === cur.id).map((x) => <li key={x.id} className="py-2"><p className="flex flex-wrap items-baseline gap-x-2"><span className={`text-[11.5px] font-medium uppercase tracking-wide ${VTONE[x.verdict]}`}>{x.verdict}</span><span className="text-[11.5px] text-fg3">{x.reviewer === "proofline" ? "Proofline" : "CodeRabbit"}{x.sharedWith ? " · raised by both" : ""}</span></p><p className="mt-0.5"><A href={x.url}>{x.title}</A></p><p className="mt-0.5 text-[12.5px] text-fg2">{x.reason}</p></li>)}</ul>
          <h3 className="mt-4 text-[12px] text-fg3">Scoring</h3><ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12.5px] text-fg2">{data.scoring.map((s) => <li key={s}>{s}</li>)}</ul>
        </Side>)}
    </div>
  );
}
export default function Benchmark() { return <Suspense><Inner /></Suspense>; }
