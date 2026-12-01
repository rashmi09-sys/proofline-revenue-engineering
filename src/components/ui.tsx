"use client";
import { useEffect, useState } from "react";
import type { Basis, Ev } from "@/lib/types";
import { BASIS_HELP, BASIS_LABEL } from "@/lib/types";

const BASIS_CLS: Record<Basis, { bar: string; tag: string }> = {
  documented: { bar: "bg-accent", tag: "text-accent border-accent/40" },
  observed: { bar: "bg-go", tag: "text-go border-go/40" },
  customer: { bar: "bg-ink", tag: "text-ink border-ink/40" },
  inferred: { bar: "bg-risk/70", tag: "text-risk border-risk/40 border-dashed" },
  proposed: { bar: "bg-lime", tag: "text-ink border-ink/30 border-dashed bg-lime/20" },
  simulated: { bar: "hatch bg-quiet", tag: "text-muted border-line hatch" },
};
export function BasisTag({ basis, children }: { basis: Basis; children?: React.ReactNode }) {
  return <span title={BASIS_HELP[basis]} className={`mono inline-flex shrink-0 items-center rounded-[3px] border px-1.5 text-[10.5px] leading-[17px] whitespace-nowrap ${BASIS_CLS[basis].tag}`}>{children ?? BASIS_LABEL[basis]}</span>;
}
/** One statement, with what it rests on. The unit this application is built from. */
export function EvRow({ ev }: { ev: Ev }) {
  const external = ev.url?.startsWith("http");
  return (
    <li className="grid grid-cols-[3px_1fr] gap-3 py-1.5">
      <span className={`rounded-full ${BASIS_CLS[ev.basis].bar}`} aria-hidden />
      <div className="min-w-0">
        <span>{ev.text}</span>{" "}
        <span className="inline-flex items-center gap-1.5 align-middle"><BasisTag basis={ev.basis} />{ev.url && <a href={ev.url} target={external ? "_blank" : undefined} rel="noreferrer noopener" className="mono text-[11px] text-go underline decoration-go/30 underline-offset-2 hover:decoration-go">{external ? new URL(ev.url).hostname.replace("www.", "") + new URL(ev.url).pathname.replace(/\/$/, "").slice(0, 34) : "open"}</a>}</span>
      </div>
    </li>
  );
}
export function EvList({ items }: { items: Ev[] }) { return <ul className="text-[13.5px]">{items.map((e, i) => <EvRow key={i} ev={e} />)}</ul>; }

export function Page({ kicker, title, lede, actions, children }: { kicker: string; title: string; lede?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-line pb-5">
        <div className="max-w-[70ch]">
          <p className="mono text-[11px] uppercase tracking-[0.08em] text-go">{kicker}</p>
          <h1 className="mt-1 text-[28px] leading-[1.12]">{title}</h1>
          {lede && <p className="mt-2 text-[14.5px] text-muted">{lede}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </>
  );
}
/** A numbered section: a ruled heading, not a card. */
export function Sec({ n, title, aside, children, id }: { n?: string; title: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="mb-8 scroll-mt-28">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2 border-b border-ink/70 pb-1.5">
        <h2 className="text-[15.5px]">{n && <span className="mono mr-2 text-[11px] font-normal text-muted">{n}</span>}{title}</h2>
        {aside && <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">{aside}</div>}
      </div>
      {children}
    </section>
  );
}
export function Btn({ children, onClick, kind = "plain", disabled, type = "button", title, small }: { children: React.ReactNode; onClick?: () => void; kind?: "primary" | "plain" | "quiet" | "danger"; disabled?: boolean; type?: "button" | "submit"; title?: string; small?: boolean }) {
  const k = { primary: "bg-solid text-white border-ink hover:bg-accent hover:border-accent", plain: "bg-surface border-line hover:border-ink/50", quiet: "border-transparent text-go hover:bg-quiet", danger: "bg-surface text-risk border-risk/40 hover:bg-risk-soft" }[kind];
  return <button type={type} title={title} onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-1.5 rounded-[5px] border font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${small ? "px-2 py-[3px] text-[12.5px]" : "px-3 py-1.5 text-[13.5px]"} ${k}`}>{children}</button>;
}
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-[5px] border border-line bg-surface p-0.5">
      {options.map((o) => <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={`rounded-[3px] px-2.5 py-1 text-[12.5px] transition-colors duration-150 ${value === o.value ? "bg-active text-fg" : "text-fg2 hover:bg-quiet"}`}>{o.label}</button>)}
    </div>
  );
}
export function Term({ command, exit, stdout, stderr }: { command: string; exit?: number; stdout?: string; stderr?: string }) {
  return (
    <div className="overflow-hidden rounded-[6px] border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line bg-quiet/60 px-3 py-1"><span className="mono text-[11px] text-muted">terminal · simulated</span>{exit !== undefined && <span className={`mono text-[11px] ${exit === 0 ? "text-go" : "text-risk"}`}>exit {exit}</span>}</div>
      <pre className="mono overflow-x-auto px-3 py-2.5 text-[12px] leading-[1.6]"><span className="text-go">$ </span>{command}{stdout ? `\n${stdout}` : ""}{stderr ? <span className="text-risk">{`\n${stderr}`}</span> : null}</pre>
    </div>
  );
}
export function Doc({ text }: { text: string }) { return <pre className="mono max-h-[460px] overflow-auto whitespace-pre-wrap rounded-[6px] border border-line bg-surface p-4 text-[12px] leading-[1.65]">{text}</pre>; }
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="rounded-[6px] border border-dashed border-line px-5 py-8 text-center"><p className="font-display text-[15px] font-semibold">{title}</p>{children && <div className="mx-auto mt-1 max-w-[56ch] text-[13.5px] text-muted">{children}</div>}</div>;
}
export function ErrorBox({ title, children, onRetry }: { title: string; children?: React.ReactNode; onRetry?: () => void }) {
  return <div role="alert" className="rounded-[6px] border border-risk/40 bg-risk-soft px-4 py-3 text-[13.5px] text-risk"><p className="font-medium">{title}</p>{children && <div className="mt-0.5">{children}</div>}{onRetry && <div className="mt-2"><Btn small kind="danger" onClick={onRetry}>Try again</Btn></div>}</div>;
}
export function Note({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "risk" }) {
  return <div className={`rounded-[6px] border px-3 py-2 text-[12.5px] ${tone === "risk" ? "border-risk/30 bg-risk-soft text-risk" : "border-line bg-quiet/50 text-muted"}`}>{children}</div>;
}
export function Pill({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "risk" | "go" | "lime" }) {
  const c = { plain: "bg-quiet text-ink", risk: "bg-risk-soft text-risk", go: "bg-add text-accent", lime: "bg-lime/40 text-ink" }[tone];
  return <span className={`inline-flex items-center rounded-[3px] px-1.5 text-[11.5px] leading-[18px] whitespace-nowrap ${c}`}>{children}</span>;
}
export function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  return <Btn small onClick={() => void navigator.clipboard?.writeText(text)}>{label}</Btn>;
}
export function Download({ text, name, label = "Download .md" }: { text: string; name: string; label?: string }) {
  return <a download={name} href={`data:text/markdown;charset=utf-8,${encodeURIComponent(text)}`} className="rounded-[5px] border border-line bg-surface px-2 py-[3px] text-[12.5px] font-medium hover:border-ink/50">{label}</a>;
}
export const field = "w-full rounded-[5px] border border-line bg-surface px-2.5 py-1.5 text-[13.5px] placeholder:text-muted/70 hover:border-ink/40";
export const lab = "mb-1 block text-[12px] text-muted";
export const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** Numeric input that keeps its own text while typing and commits on blur or Enter. */
export function Num({ id, value, onCommit, label, nullable }: { id: string; value: number | null; onCommit: (v: number | null) => void; label?: string; nullable?: boolean }) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => setText(value === null ? "" : String(value)), [value]);
  const commit = () => {
    const v = text.trim() === "" ? (nullable ? null : 0) : Math.max(0, Number(text));
    if (v !== null && !Number.isFinite(v)) { setText(value === null ? "" : String(value)); return; }
    if (v !== value) onCommit(v); else setText(value === null ? "" : String(value));
  };
  return <input id={id} aria-label={label} type="number" min={0} inputMode="decimal" className={`${field} num`} value={text} placeholder={nullable ? "none" : undefined} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />;
}
