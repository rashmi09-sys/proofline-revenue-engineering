"use client";
import { diffLines } from "@/lib/lab";

export function Diff({ before, after, mode }: { before: string; after: string; mode: "unified" | "split" }) {
  const lines = diffLines(before, after);
  if (before === after) return <pre className="mono overflow-x-auto rounded-[6px] border border-line bg-surface p-3 text-[12px] leading-[1.6] text-ink/80">{after}</pre>;
  if (mode === "unified")
    return (
      <div className="mono overflow-x-auto rounded-[6px] border border-line bg-surface text-[12px] leading-[1.6]" role="table" aria-label="Unified diff">
        {lines.map((l, i) => (
          <div key={i} role="row" className={`grid min-w-max grid-cols-[34px_34px_16px_1fr] ${l.type === "add" ? "bg-add" : l.type === "del" ? "bg-del" : ""}`}>
            <span className="num select-none px-1.5 text-right text-muted/70">{l.a ?? ""}</span>
            <span className="num select-none px-1.5 text-right text-muted/70">{l.b ?? ""}</span>
            <span className={`select-none text-center ${l.type === "add" ? "text-go" : l.type === "del" ? "text-risk" : "text-transparent"}`}>{l.type === "add" ? "+" : l.type === "del" ? "−" : "."}</span>
            <span className="whitespace-pre pr-3">{l.text || " "}</span>
          </div>
        ))}
      </div>
    );
  const left = lines.filter((l) => l.type !== "add"), right = lines.filter((l) => l.type !== "del");
  const col = (ls: typeof lines, side: "a" | "b") => (
    <div className="min-w-0 overflow-x-auto">
      {ls.map((l, i) => (
        <div key={i} className={`grid min-w-max grid-cols-[34px_1fr] ${l.type === "add" ? "bg-add" : l.type === "del" ? "bg-del" : ""}`}>
          <span className="num select-none px-1.5 text-right text-muted/70">{side === "a" ? l.a : l.b}</span><span className="whitespace-pre pr-3">{l.text || " "}</span>
        </div>
      ))}
    </div>
  );
  return <div className="mono grid grid-cols-2 divide-x divide-line overflow-hidden rounded-[6px] border border-line bg-surface text-[12px] leading-[1.6]" aria-label="Side by side diff">{col(left, "a")}{col(right, "b")}</div>;
}
