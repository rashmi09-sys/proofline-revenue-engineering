"use client";
import type { GraphEdge, GraphNode } from "@/lib/lab";

const W = 176, H = 54, GX = 236, GY = 96, PAD = 22;
/** Interactive deployment dependency graph. Nodes are selectable; a finding marks nodes at risk and breaks edges. */
export function DepGraph({ nodes, edges, affected, broken, selected, onSelect, state, facts }: { nodes: GraphNode[]; edges: GraphEdge[]; affected: string[]; broken: [string, string][]; selected?: string | null; onSelect?: (id: string) => void; state: "idle" | "running" | "finding" | "clear"; facts?: Record<string, number> }) {
  const pos = (n: GraphNode) => ({ x: PAD + n.x * GX, y: PAD + n.y * GY });
  const minY = Math.min(...nodes.map((n) => n.y));
  const width = PAD * 2 + Math.max(...nodes.map((n) => n.x)) * GX + W, height = PAD * 2 + (Math.max(...nodes.map((n) => n.y)) - minY) * GY + H;
  const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
  return (
    <svg viewBox={`0 ${minY * GY} ${width} ${height}`} className="w-full" style={{ maxHeight: 330 }} role="group" aria-label={`Dependency graph: ${edges.map((e) => `${by[e.from].label} to ${by[e.to].label}`).join(", ")}${broken.length ? `. At risk: ${broken.map(([a, b]) => `${by[a].label} to ${by[b].label}`).join(", ")}` : ""}`}>
      <defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l8 4-8 4z" fill="#9a989c" /></marker><marker id="arr-r" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l8 4-8 4z" fill="#ac422f" /></marker><marker id="arr-g" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l8 4-8 4z" fill="#1b6b45" /></marker></defs>
      {edges.map((e, i) => {
        const a = pos(by[e.from]), b = pos(by[e.to]);
        const isBroken = broken.some(([f, t]) => f === e.from && t === e.to);
        const x1 = a.x + (b.x > a.x ? W : b.x < a.x ? 0 : W / 2), y1 = a.y + (b.x === a.x ? (b.y > a.y ? H : 0) : H / 2);
        const x2 = b.x + (b.x > a.x ? -2 : b.x < a.x ? W + 2 : W / 2), y2 = b.y + (b.x === a.x ? (b.y > a.y ? -2 : H + 2) : H / 2);
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const d = b.x === a.x ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
        const col = isBroken ? "#ac422f" : state === "clear" ? "#1b6b45" : "#9a989c";
        return (
          <g key={i}>
            <path d={d} fill="none" stroke={col} strokeWidth={isBroken ? 2 : 1.4} className={isBroken || state === "running" ? "flow" : ""} markerEnd={`url(#${isBroken ? "arr-r" : state === "clear" ? "arr-g" : "arr"})`} />
            {isBroken && <g><circle cx={mx} cy={my} r="9" fill="#fff" stroke="#ac422f" strokeWidth="1.5" /><path d={`M${mx - 3.5} ${my - 3.5}l7 7M${mx - 3.5} ${my + 3.5}l7 -7`} stroke="#ac422f" strokeWidth="1.8" /></g>}
            {e.label && <text x={mx} y={my - (isBroken ? 14 : 7)} textAnchor="middle" className="mono" fontSize="10" fill={isBroken ? "#ac422f" : "#626168"}>{e.label}</text>}
          </g>
        );
      })}
      {nodes.map((n) => {
        const p = pos(n), hit = affected.includes(n.id), on = selected === n.id, nf = facts?.[n.id] ?? 0;
        return (
          <g key={n.id} tabIndex={0} role="button" aria-pressed={on} aria-label={`${n.label}, ${n.sub}${hit ? ", at risk" : ""}`} onClick={() => onSelect?.(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect?.(n.id)} className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[#1b6b45]">
            {hit && <rect x={p.x - 4} y={p.y - 4} width={W + 8} height={H + 8} rx="11" fill="none" stroke="#ac422f" strokeOpacity="0.35" strokeWidth="3" className="skeleton" style={{ background: "none" }} />}
            <rect x={p.x} y={p.y} width={W} height={H} rx="8" fill={hit ? "#f7e4df" : on ? "#e3f1e6" : "#fff"} stroke={hit ? "#ac422f" : on ? "#0c3b26" : "#dcd9d5"} strokeWidth={on || hit ? 1.8 : 1} />
            <text x={p.x + 12} y={p.y + 23} fontSize="13" fontWeight="600" fill="#27272c">{n.label}</text>
            <text x={p.x + 12} y={p.y + 40} className="mono" fontSize="10" fill="#626168">{n.sub}</text>
            {hit ? <g><circle cx={p.x + W - 16} cy={p.y + 16} r="8" fill="#ac422f" /><text x={p.x + W - 16} y={p.y + 20} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">!</text></g>
              : nf > 0 && <g><rect x={p.x + W - 30} y={p.y + 8} width="22" height="15" rx="7.5" fill="#eeece9" /><text x={p.x + W - 19} y={p.y + 19} textAnchor="middle" className="mono" fontSize="9.5" fill="#626168">{nf}</text></g>}
          </g>
        );
      })}
    </svg>
  );
}
