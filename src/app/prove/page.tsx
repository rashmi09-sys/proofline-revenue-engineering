"use client";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import data from "../../../data/benchmark/benchmark.json";
import { PageBar } from "@/components/shell";
import { Side, Tag, sideBtn } from "@/components/board";
import { I } from "@/components/icons";

type Result = { caseId: string; reviewer: string; outcome: "hit" | "miss"; other: number; falsePositives: number; duplicates: number; ranAt: string; raw: string };
const results = data.results as Result[];
const gh = (repo: string, pr: number) => `https://github.com/${repo}/pull/${pr}`;
const A = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer noopener" className="text-accentfg hover:underline">{children}</a>;

function Inner() {
  const router = useRouter();
  const id = useSearchParams().get("case");
  const cur = data.cases.find((c) => c.id === id);
  const cell = (caseId: string, reviewer: string) => { const r = results.find((x) => x.caseId === caseId && x.reviewer === reviewer); return r ? <span className={r.outcome === "hit" ? "text-ok" : "text-risk"}>{r.outcome === "hit" ? "Hit" : "Miss"}</span> : <span className="text-fg3">Not tested</span>; };
  return (
    <div className="flex h-full flex-col">
      <PageBar title="Reviewer benchmark" count={data.cases.length} right={<span className="hidden text-[12px] text-fg3 sm:inline">{results.length ? `${results.length} measured results` : "No reviewer has been run yet"} · updated {data.updatedAt}</span>} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-24 pt-5 sm:px-6">
        <div className="mx-auto max-w-[1040px]">
          <p className="max-w-[720px] text-fg2">Seven real defects from public projects. Each is a merged change that the maintainers later fixed, naming the change that caused it. Every reviewer sees the same pull request; the maintainers&apos; fix is the answer key.</p>
          <div className="mt-4 overflow-x-auto rounded-[10px] ring-1 ring-line">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead><tr className="text-left text-[11.5px] text-fg3"><th className="px-4 py-2.5 font-normal">Case</th>{data.reviewers.map((r) => <th key={r.id} className="px-3 py-2.5 font-normal" title={r.why}>{r.name}</th>)}</tr></thead>
              <tbody>{data.cases.map((c) => <tr key={c.id} className="cursor-pointer border-t border-line hover:bg-hover" onClick={() => router.replace(`/prove?case=${c.id}`)}>
                <td className="px-4 py-2.5"><button className="text-left" aria-label={c.id}><span className="block font-[450]">{c.defect}</span><span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-fg3">{c.repo} #{c.introducing.pr}{c.kind === "cross-file" && <Tag>interaction</Tag>}</span></button></td>
                {data.reviewers.map((r) => <td key={r.id} className="whitespace-nowrap px-3 py-2.5 text-[12.5px]">{cell(c.id, r.id)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <section className="rounded-[10px] p-4 ring-1 ring-line"><h2 className="text-[13px] font-medium">Reviewer status</h2><ul className="mt-2 space-y-2">{data.reviewers.map((r) => <li key={r.id} className="text-[12.5px]"><span className="font-[450]">{r.name}</span> <span className="text-fg3">· not tested</span><span className="block text-fg2">{r.why}. <A href={r.source}>{r.access}</A></span></li>)}</ul></section>
            <section className="rounded-[10px] p-4 ring-1 ring-line"><h2 className="text-[13px] font-medium">How cases were chosen</h2><p className="mt-2 text-[12.5px] text-fg2">{data.selection}</p><h2 className="mt-4 text-[13px] font-medium">Limits</h2><ul className="mt-2 list-disc space-y-1 pl-4 text-[12.5px] text-fg2">{data.limits.map((l) => <li key={l}>{l}</li>)}</ul></section>
          </div>
        </div>
      </div>
      {cur && (
        <Side title={cur.defect} kicker={<>{cur.repo} · validated {cur.validated}</>} onClose={() => router.replace("/prove")}
          actions={<><a className={sideBtn} href={gh(cur.repo, cur.introducing.pr)} target="_blank" rel="noreferrer noopener"><I.external size={12} />Change #{cur.introducing.pr}</a><a className={sideBtn} href={gh(cur.repo, cur.fix.pr)} target="_blank" rel="noreferrer noopener"><I.check size={12} />Fix #{cur.fix.pr}</a></>}>
          <h3 className="text-[12px] text-fg3">The change under review</h3><p className="mt-1">{cur.introducing.title} <span className="text-fg3">· merged {cur.introducing.date} · {cur.introducing.commit}</span></p>
          <h3 className="mt-4 text-[12px] text-fg3">How it was validated</h3><p className="mt-1 leading-relaxed">{cur.validation}</p><p className="mt-1 text-fg2">Fixed by the maintainers on {cur.fix.date} in {cur.fix.commit}.</p>
          <h3 className="mt-4 text-[12px] text-fg3">Test branches (no pull request opened yet)</h3><p className="mono mt-1 text-[11.5px] text-fg2">{cur.fork}: {cur.branches.base} → {cur.branches.head}</p>
          <h3 className="mt-4 text-[12px] text-fg3">Reproduce</h3><pre className="mono mt-1 overflow-x-auto whitespace-pre-wrap rounded-[6px] bg-raised p-2.5 text-[11px] leading-relaxed text-fg2">{cur.reproduce}</pre>
          <h3 className="mt-4 text-[12px] text-fg3">Results</h3>
          {results.filter((r) => r.caseId === cur.id).length === 0 ? <p className="mt-1 text-fg2">None. No reviewer has been run on this case.</p> : <ul className="mt-1 space-y-1">{results.filter((r) => r.caseId === cur.id).map((r) => <li key={r.reviewer}>{r.reviewer}: {r.outcome}, {r.other} other valid, {r.falsePositives} false positives, {r.duplicates} duplicates · {r.ranAt} · <A href={r.raw}>raw output</A></li>)}</ul>}
          <h3 className="mt-4 text-[12px] text-fg3">Scoring</h3><ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12.5px] text-fg2">{data.scoring.map((s) => <li key={s}>{s}</li>)}</ul>
        </Side>)}
    </div>
  );
}
export default function Benchmark() { return <Suspense><Inner /></Suspense>; }
