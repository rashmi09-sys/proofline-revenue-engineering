"use client";
import Link from "next/link";
import type { Provenance } from "@/lib/types";

const PROV: Record<Provenance, { label: string; cls: string; title: string }> = {
  observed: { label: "Observed", cls: "border-accent-2 text-accent-2", title: "Read from a public source on the date shown, with a link" },
  simulated: { label: "Simulated", cls: "border-line text-muted hatch", title: "Invented for this demonstration. Not a real company, deal or figure" },
  target: { label: "Proposed target", cls: "border-ink/40 text-ink border-dashed", title: "A target I propose. Not stated by Proofline" },
  inferred: { label: "Inferred", cls: "border-risk/50 text-risk border-dashed", title: "A hypothesis drawn from observed evidence. To be validated with the account" },
};

export function Tag({ kind, children }: { kind: Provenance; children?: React.ReactNode }) {
  const p = PROV[kind];
  return (
    <span title={p.title} className={`inline-flex items-center rounded-[4px] border px-1.5 py-px font-mono text-[10.5px] leading-4 whitespace-nowrap ${p.cls}`}>
      {children ?? p.label}
    </span>
  );
}

export function Chip({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "risk" | "good" }) {
  const cls = tone === "risk" ? "bg-risk-soft text-risk" : tone === "good" ? "bg-accent/10 text-accent" : "bg-quiet text-ink";
  return <span className={`inline-flex items-center rounded-[4px] px-1.5 py-px text-[11.5px] leading-4 whitespace-nowrap ${cls}`}>{children}</span>;
}

export function PageHeader({ title, lede, actions }: { title: string; lede?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="max-w-[68ch]">
        <h1 className="text-[26px] leading-[1.15]">{title}</h1>
        {lede && <p className="mt-1.5 text-[14.5px] text-muted">{lede}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, aside, children, className = "", id }: { title?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`rounded-[10px] border border-line bg-surface ${className}`}>
      {(title || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <h2 className="text-[15px]">{title}</h2>
          {aside && <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Button({ children, onClick, variant = "secondary", disabled, type = "button", title, small }: { children: React.ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "ghost" | "danger"; disabled?: boolean; type?: "button" | "submit"; title?: string; small?: boolean }) {
  const v = {
    primary: "bg-accent text-white hover:bg-accent-2 border-accent",
    secondary: "bg-surface text-ink border-line hover:border-ink/40",
    ghost: "bg-transparent text-accent-2 border-transparent hover:bg-quiet",
    danger: "bg-surface text-risk border-risk/40 hover:bg-risk-soft",
  }[variant];
  return (
    <button type={type} title={title} onClick={onClick} disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[6px] border font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${small ? "px-2 py-1 text-[12.5px]" : "px-3 py-1.5 text-[13.5px]"} ${v}`}>
      {children}
    </button>
  );
}

export function Stat({ label, value, sub, href, kind }: { label: string; value: React.ReactNode; sub?: React.ReactNode; href: string; kind: Provenance }) {
  return (
    <Link href={href} className="group grid min-h-[118px] grid-rows-[36px_1fr] bg-surface p-4 transition-colors duration-150 hover:bg-page">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12.5px] text-muted group-hover:text-ink">{label}</span>
        <Tag kind={kind} />
      </div>
      <div className="self-end">
        <div className="font-display text-[28px] font-semibold leading-none tracking-[-0.02em]">{value}</div>
        {sub && <div className="mt-1.5 text-[12px] text-muted">{sub}</div>}
      </div>
    </Link>
  );
}

export function Ext({ href, children, mono }: { href: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={`text-accent-2 underline decoration-accent-2/30 underline-offset-2 hover:decoration-accent-2 ${mono ? "font-mono text-[12px]" : ""}`}>
      {children}
    </a>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-6 py-10 text-center">
      <p className="font-display text-[15px] font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-[52ch] text-[13.5px] text-muted">{children}</div>}
    </div>
  );
}

export function ErrorBox({ title, children, onRetry }: { title: string; children?: React.ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-[10px] border border-risk/40 bg-risk-soft px-4 py-3 text-[13.5px] text-risk">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-0.5 text-risk/90">{children}</div>}
      {onRetry && <div className="mt-2"><Button small variant="danger" onClick={onRetry}>Try again</Button></div>}
    </div>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[8px] border border-line bg-quiet/60 px-3 py-2 text-[12.5px] text-muted">{children}</div>;
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-8 w-64" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28" />)}</div>
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-14" />)}
    </div>
  );
}

export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const fieldCls = "w-full rounded-[6px] border border-line bg-surface px-2.5 py-1.5 text-[13.5px] placeholder:text-muted/70 hover:border-ink/30";
export const labelCls = "mb-1 block text-[12px] text-muted";
