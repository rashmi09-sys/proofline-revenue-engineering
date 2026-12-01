"use client";
import type { GraphEdge, GraphNode } from "@/lib/lab";

const W = 190, H = 46, GX = 250, GY = 84, PAD = 14;
/** Deployment dependency map. Broken paths are drawn in red dashes after a finding. */
export function DepGraph({ nodes, edges, affected, broken }: { nodes: GraphNode[]; edges: GraphEdge[]; affected: string[]; broken: [string, string][] }) {
  const pos = (n: GraphNode) => ({ x: PAD + n.x * GX, y: PAD + n.y * GY });
  const width = PAD * 2 + Math.max(...nodes.map((n) => n.x)) * GX + W, height = PAD * 2 + Math.max(...nodes.map((n) => n.y)) * GY + H;
  const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
  return (
    <div className="overflow-x-auto rounded-[6px] border border-line bg-surface">
      <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth: Math.min(width, 520), width: "100%", maxHeight: 300 }} role="img" aria-label={`Dependency map: ${edges.map((e) => `${by[e.from].label} to ${by[e.to].label}`).join(", ")}${broken.length ? `. Broken: ${broken.map(([a, b]) => `${by[a].label} to ${by[b].label}`).join(", ")}` : ""}`}>
        {edges.map((e, i) => {
          const a = pos(by[e.from]), b = pos(by[e.to]);
          const isBroken = broken.some(([f, t]) => f === e.from && t === e.to);
          const x1 = a.x + (b.x > a.x ? W : b.x < a.x ? 0 : W / 2), y1 = a.y + (b.x === a.x ? (b.y > a.y ? H : 0) : H / 2);
          const x2 = b.x + (b.x > a.x ? 0 : b.x < a.x ? W : W / 2), y2 = b.y + (b.x === a.x ? (b.y > a.y ? 0 : H) : H / 2);
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={isBroken ? "#ac422f" : "#1b6b45"} strokeWidth={isBroken ? 1.6 : 1.3} className={isBroken ? "flow" : ""} />
              {isBroken && <g stroke="#ac422f" strokeWidth="1.8"><line x1={mx - 5} y1={my - 5} x2={mx + 5} y2={my + 5} /><line x1={mx - 5} y1={my + 5} x2={mx + 5} y2={my - 5} /></g>}
              {e.label && <text x={mx} y={my - 8} textAnchor="middle" className="mono" fontSize="10" fill={isBroken ? "#ac422f" : "#626168"}>{e.label}</text>}
            </g>
          );
        })}
        {nodes.map((n) => {
          const p = pos(n), hit = affected.includes(n.id);
          return (
            <g key={n.id}>
              <rect x={p.x} y={p.y} width={W} height={H} rx="5" fill={hit ? "#f7e4df" : "#fff"} stroke={hit ? "#ac422f" : "#dcd9d5"} />
              <text x={p.x + 11} y={p.y + 19} className="mono" fontSize="12" fill="#27272c">{n.label}</text>
              <text x={p.x + 11} y={p.y + 34} className="mono" fontSize="10" fill="#626168">{n.sub}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
