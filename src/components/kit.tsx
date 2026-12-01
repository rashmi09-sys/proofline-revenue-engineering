"use client";
import { useEffect, useRef } from "react";
import type { Basis } from "@/lib/types";
import { BASIS_HELP, BASIS_LABEL } from "@/lib/types";

/** Tooltip on hover and keyboard focus. Text only. */
export function Tip({ text, children, side = "top" }: { text: string; children: React.ReactNode; side?: "top" | "bottom" }) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span role="tooltip" className={`rise pointer-events-none absolute left-1/2 z-50 hidden w-max max-w-[240px] -translate-x-1/2 rounded-[6px] bg-solid px-2.5 py-1.5 text-left text-[11.5px] font-normal normal-case leading-snug tracking-normal text-white shadow-lg group-hover/tip:block group-focus-within/tip:block ${side === "top" ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]"}`}>{text}</span>
    </span>
  );
}

const DOT: Record<Basis, string> = { documented: "bg-accent", observed: "bg-go", customer: "bg-ink", inferred: "border border-dashed border-risk bg-risk-soft", proposed: "bg-lime", simulated: "hatch border border-muted/50 bg-quiet" };
/** What a statement rests on, as a dot. The label is in the tooltip and for screen readers. */
export function Dot({ basis }: { basis: Basis }) {
  return <Tip text={`${BASIS_LABEL[basis]}. ${BASIS_HELP[basis]}`}><span tabIndex={0} aria-label={BASIS_LABEL[basis]} className={`inline-block h-2 w-2 shrink-0 rounded-full ${DOT[basis]}`} /></Tip>;
}
export function Legend({ kinds }: { kinds: Basis[] }) {
  return <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">{kinds.map((k) => <span key={k} className="inline-flex items-center gap-1.5"><span className={`inline-block h-2 w-2 rounded-full ${DOT[k]}`} />{BASIS_LABEL[k]}</span>)}</span>;
}

export function Drawer({ open, onClose, title, kicker, children, wide }: { open: boolean; onClose: () => void; title: React.ReactNode; kicker?: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    ref.current?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Details"}>
      <button aria-label="Close details" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className={`drawer-in relative flex h-full w-full flex-col border-l border-line bg-surface shadow-2xl outline-none ${wide ? "max-w-[640px]" : "max-w-[460px]"}`}>
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0">{kicker && <div className="mono mb-0.5 text-[10.5px] uppercase tracking-[0.08em] text-muted">{kicker}</div>}<h2 className="text-[17px] leading-tight">{title}</h2></div>
          <button onClick={onClose} className="rounded-[5px] border border-line px-2 py-1 text-[12.5px] hover:border-ink/50">Close</button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-[13.5px]">{children}</div>
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs, label }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-5 overflow-x-auto border-b border-line">
      {tabs.map((t) => <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={`-mb-px whitespace-nowrap border-b-2 pb-2 text-[13.5px] transition-colors duration-150 ${value === t.id ? "border-ink font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}>{t.label}{t.count !== undefined && <span className="num ml-1.5 rounded-full bg-quiet px-1.5 text-[11px]">{t.count}</span>}</button>)}
    </div>
  );
}

export function Ring({ value, size = 64, label, tone = "go" }: { value: number; size?: number; label?: string; tone?: "go" | "risk" | "muted" }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  const col = tone === "risk" ? "var(--risk)" : tone === "muted" ? "var(--text-3)" : "var(--accent)";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label ?? "Progress"}: ${Math.round(v)} percent`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--hover)" strokeWidth="5" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * v) / 100} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset 300ms ease-out" }} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="font-display" fontSize={size * 0.3} fontWeight="600" fill="var(--text)">{Math.round(v)}</text>
    </svg>
  );
}

export function Card({ title, action, children, className = "", pad = true, id }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean; id?: string }) {
  return (
    <section id={id} className={`min-w-0 rounded-[10px] border border-line bg-surface ${className}`}>
      {(title || action) && <div className="flex min-h-[40px] items-center justify-between gap-3 border-b border-line px-4 py-2"><h2 className="mono text-[10.5px] font-normal uppercase tracking-[0.08em] text-muted">{title}</h2>{action && <div className="flex items-center gap-2 text-[12px] text-muted">{action}</div>}</div>}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

/** Console-style page frame: where you are, what this is for in one line, and the one thing to do. */
export function Frame({ stage, title, purpose, action, children }: { stage: string; title: string; purpose: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="mono text-[10.5px] uppercase tracking-[0.08em] text-muted">{stage}</p>
          <h1 className="mt-0.5 text-[24px] leading-tight">{title}</h1>
          <p className="mt-0.5 text-[13.5px] text-muted">{purpose}</p>
        </div>
        {action && <div className="no-print flex flex-wrap items-center gap-2">{action}</div>}
      </header>
      {children}
    </>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "risk" | "go" }) {
  const body = (
    <div tabIndex={hint ? 0 : undefined} className="min-w-0">
      <div className="mono text-[10px] uppercase tracking-[0.08em] text-muted">{label}</div>
      <div className={`font-display text-[22px] font-semibold leading-tight ${tone === "risk" ? "text-risk" : tone === "go" ? "text-go" : ""}`}>{value}</div>
    </div>
  );
  return hint ? <Tip text={hint} side="bottom">{body}</Tip> : body;
}
export function More({ summary, children }: { summary: string; children: React.ReactNode }) {
  return <details className="group/more"><summary className="cursor-pointer list-none text-[12.5px] text-go underline decoration-go/30 underline-offset-2 hover:decoration-go"><span className="group-open/more:hidden">{summary}</span><span className="hidden group-open/more:inline">Hide</span></summary><div className="mt-2">{children}</div></details>;
}
export const SimBadge = ({ children = "Simulator" }: { children?: React.ReactNode }) => <Tip text="Produced by a local simulator on fixtures. Not a response from Proofline or Kian."><span tabIndex={0} className="mono hatch inline-flex items-center gap-1 rounded-[4px] border border-ink/40 bg-lime/30 px-1.5 text-[10.5px] uppercase leading-[18px] tracking-wide text-ink">{children}</span></Tip>;
