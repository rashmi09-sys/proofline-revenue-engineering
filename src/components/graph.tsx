"use client";
import type { GraphEdge, GraphNode } from "@/lib/lab";

const W = 168, H = 50, GX = 228, GY = 92, PAD = 20;
/** Interactive deployment dependency graph. Colours come from the theme, so it reads in dark and light. */
export function DepGraph({ nodes, edges, affected, broken, selected, onSelect, state, facts, maxHeight = 330 }: { nodes: GraphNode[]; edges: GraphEdge[]; affected: string[]; broken: [string, string][]; selected?: string | null; onSelect?: (id: string) => void; state: "idle" | "running" | "finding" | "clear"; facts?: Record<string, number>; maxHeight?: number }) {
  const pos = (n: GraphNode) => ({ x: PAD + n.x * GX, y: PAD + n.y * GY });
  const minY = Math.min(...nodes.map((n) => n.y));
  const width = PAD * 2 + Math.max(...nodes.map((n) => n.x)) * GX + W, height = PAD * 2 + (Math.max(...nodes.map((n) => n.y)) - minY) * GY + H;
  const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const C = { line: "var(--line-2)", risk: "var(--risk)", ok: "var(--ok)", text: "var(--text)", sub: "var(--text-3)", panel: "var(--raised)", accent: "var(--accent)" };
  return (
    <svg viewBox={`0 ${minY * GY} ${width} ${height}`} className="w-full" style={{ maxHeight }} role="group" aria-label={`Dependency graph: ${edges.map((e) => `${by[e.from].label} to ${by[e.to].label}`).join(", ")}${broken.length ? `. At risk: ${broken.map(([a, b]) => `${by[a].label} to ${by[b].label}`).join(", ")}` : ""}`}>
      <defs>{(["line", "risk", "ok"] as const).map((k) => <marker key={k} id={`arr-${k}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0l8 4-8 4z" fill={C[k]} /></marker>)}</defs>
      {edges.map((e, i) => {
        const a = pos(by[e.from]), b = pos(by[e.to]);
        const isBroken = broken.some(([f, t]) => f === e.from && t === e.to);
        const x1 = a.x + (b.x > a.x ? W : b.x < a.x ? 0 : W / 2), y1 = a.y + (b.x === a.x ? (b.y > a.y ? H : 0) : H / 2);
        const x2 = b.x + (b.x > a.x ? -3 : b.x < a.x ? W + 3 : W / 2), y2 = b.y + (b.x === a.x ? (b.y > a.y ? -3 : H + 3) : H / 2);
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const d = b.x === a.x ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
        const k = isBroken ? "risk" : state === "clear" ? "ok" : "line";
        return (
          <g key={i}>
            <path d={d} fill="none" stroke={C[k]} strokeWidth={isBroken ? 1.8 : 1.2} className={isBroken || state === "running" ? "flow" : ""} markerEnd={`url(#arr-${k})`} />
            {isBroken && <g><circle cx={mx} cy={my} r="8" fill={C.panel} stroke={C.risk} strokeWidth="1.4" /><path d={`M${mx - 3} ${my - 3}l6 6M${mx - 3} ${my + 3}l6 -6`} stroke={C.risk} strokeWidth="1.6" /></g>}
            {e.label && <text x={mx} y={my - (isBroken ? 13 : 6)} textAnchor="middle" className="mono" fontSize="9.5" fill={isBroken ? C.risk : C.sub}>{e.label}</text>}
          </g>
        );
      })}
      {nodes.map((n) => {
        const p = pos(n), hit = affected.includes(n.id), on = selected === n.id, nf = facts?.[n.id] ?? 0;
        return (
          <g key={n.id} tabIndex={0} role="button" aria-pressed={on} aria-label={`${n.label}, ${n.sub}${hit ? ", at risk" : ""}`} onClick={() => onSelect?.(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect?.(n.id)} className="cursor-pointer outline-none">
            <rect x={p.x} y={p.y} width={W} height={H} rx="8" fill={hit ? "var(--risk-soft)" : on ? "var(--accent-soft)" : C.panel} stroke={hit ? C.risk : on ? C.accent : C.line} strokeWidth={on || hit ? 1.5 : 1} />
            <text x={p.x + 12} y={p.y + 21} fontSize="12.5" fontWeight="550" fill={C.text}>{n.label}</text>
            <text x={p.x + 12} y={p.y + 37} className="mono" fontSize="9.5" fill={C.sub}>{n.sub}</text>
            {hit ? <g><circle cx={p.x + W - 15} cy={p.y + 15} r="7" fill={C.risk} /><text x={p.x + W - 15} y={p.y + 18.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">!</text></g>
              : nf > 0 && <text x={p.x + W - 12} y={p.y + 19} textAnchor="end" className="mono" fontSize="9.5" fill={C.sub}>{nf}</text>}
          </g>
        );
      })}
    </svg>
  );
}
