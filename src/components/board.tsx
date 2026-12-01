"use client";
import { useEffect } from "react";
import { I, type IconName } from "./icons";

export type RingSpec = { frac: number; color: string; dashed?: boolean };
export const RINGS = { todo: { frac: 0, color: "var(--text-2)" }, backlog: { frac: 0, color: "var(--text-3)", dashed: true }, started: { frac: 0.4, color: "var(--warn)" }, most: { frac: 0.7, color: "var(--warn)" }, review: { frac: 0.85, color: "var(--accent)" }, done: { frac: 1, color: "var(--ok)" }, lost: { frac: 1, color: "var(--text-3)" } } satisfies Record<string, RingSpec>;
export function Ring({ r }: { r: RingSpec }) {
  const c = 2 * Math.PI * 3;
  return <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="shrink-0"><circle cx="7" cy="7" r="5.5" fill="none" stroke={r.color} strokeWidth="1.5" strokeDasharray={r.dashed ? "2 2" : undefined} />{r.frac > 0 && <circle cx="7" cy="7" r="3" fill="none" stroke={r.color} strokeWidth="6" strokeDasharray={`${c * r.frac} ${c}`} transform="rotate(-90 7 7)" />}</svg>;
}
/** A Linear-style board: columns with a status ring, a name and a count. Empty columns stay narrow. */
export function Columns<T>({ cols, items, of, card, label }: { cols: { id: string; title: string; ring: RingSpec }[]; items: T[]; of: (t: T) => string; card: (t: T) => React.ReactNode; label: string }) {
  return (
    <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-3 pb-24 pt-4 sm:px-5" aria-label={label}>
      {cols.map((c) => { const list = items.filter((t) => of(t) === c.id); return (
        <section key={c.id} aria-label={c.title} className={`flex shrink-0 flex-col ${list.length ? "w-[300px]" : "w-[168px]"}`}>
          <header className="mb-2 flex h-8 items-center gap-2 border-b border-line pb-2"><Ring r={c.ring} /><h2 className={`truncate text-[13px] font-medium ${list.length ? "" : "text-fg3"}`}>{c.title}</h2><span className="num text-[12.5px] text-fg3">{list.length}</span></header>
          <div className="flex flex-col gap-2">{list.map(card)}</div>
        </section>); })}
    </div>
  );
}
export function RecordCard({ title, mark, chips, onClick, label }: { title: string; mark?: React.ReactNode; chips: React.ReactNode; onClick: () => void; label?: string }) {
  return (
    <div role="button" tabIndex={0} aria-label={label ?? title} onClick={onClick} onKeyDown={(e) => e.key === "Enter" && onClick()} className="cursor-pointer rounded-[8px] bg-raised px-3.5 pb-3 pt-3 transition-colors duration-100 hover:bg-hover">
      <div className="flex items-start gap-2.5"><span className="min-w-0 flex-1 text-[13.5px] font-[450] leading-snug">{title}</span>{mark}</div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">{chips}</div>
    </div>
  );
}
export function Tag({ icon, children, dot }: { icon?: IconName; children: React.ReactNode; dot?: string }) {
  const Ico = icon ? I[icon] : null;
  return <span className="inline-flex h-[22px] max-w-full items-center gap-1.5 rounded-[5px] border border-line px-1.5 text-[11.5px] text-fg2">{dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />}{Ico && <Ico size={12} />}<span className="truncate">{children}</span></span>;
}
/** A record opened on demand. */
export function Side({ title, kicker, onClose, children, actions }: { title: string; kicker?: React.ReactNode; onClose: () => void; children: React.ReactNode; actions?: React.ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector('[aria-label="Command palette"]')) onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" tabIndex={-1} className="fade absolute inset-0" style={{ background: "var(--overlay)" }} onClick={onClose} />
      <div className="drawer-in relative flex h-full w-full max-w-[520px] flex-col border-l border-line bg-panel" style={{ boxShadow: "var(--shadow)" }}>
        <div className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-4"><div className="min-w-0 flex-1">{kicker && <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-fg3">{kicker}</div>}<h2 className="text-[15px] font-medium leading-snug">{title}</h2></div><button onClick={onClose} aria-label="Close" className="flex h-7 w-7 items-center justify-center rounded-[6px] text-fg3 hover:bg-hover hover:text-fg"><I.x /></button></div>
        {actions && <div className="flex shrink-0 flex-wrap gap-1.5 px-5 pb-3">{actions}</div>}
        <div className="flex-1 overflow-y-auto border-t border-line px-5 py-4 text-[13px]">{children}</div>
      </div>
    </div>
  );
}
export const sideBtn = "flex h-7 items-center gap-1.5 rounded-[6px] border border-line px-2.5 text-[12.5px] text-fg2 hover:bg-hover hover:text-fg disabled:opacity-40";
export const sideInput = "w-full rounded-[6px] border border-line bg-raised px-2.5 py-1.5 text-[13px] placeholder:text-fg3";
export const AddBtn = ({ onClick, label }: { onClick: () => void; label: string }) => <button onClick={onClick} aria-label={label} title={label} className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-accent text-white hover:brightness-110"><I.plus size={14} /></button>;
