import type { Db, EnvId, Workspace } from "./types";
import { checkComparison } from "./compare";

/**
 * Every state change goes through here, on the server before persisting and in the browser
 * optimistically. Collections, nested lists and field values are validated against an allow list.
 */
export type Mutation =
  | { type: "add"; env: EnvId; collection: keyof Workspace; item: Record<string, unknown> }
  | { type: "patch"; env: EnvId; collection: keyof Workspace; id: string; patch: Record<string, unknown> }
  | { type: "remove"; env: EnvId; collection: keyof Workspace; id: string }
  | { type: "sub.add"; env: EnvId; collection: keyof Workspace; id: string; list: string; item: Record<string, unknown> }
  | { type: "sub.patch"; env: EnvId; collection: keyof Workspace; id: string; list: string; itemId: string; patch: Record<string, unknown> }
  | { type: "sub.remove"; env: EnvId; collection: keyof Workspace; id: string; list: string; itemId: string };

const COLLECTIONS: (keyof Workspace)[] = ["missions", "rooms", "labRuns", "cases", "deals", "orgs", "experiments", "feedback", "clusters", "decisions", "milestones", "secQuestions", "weekly", "segments", "comparisons"];
const LISTS: Partial<Record<keyof Workspace, string[]>> = {
  missions: ["unknowns", "stakeholders", "questions", "assumptions", "log"],
  rooms: ["criteria", "evidence", "objections", "blockers"],
  deals: ["history", "objections"],
  orgs: ["interventions"],
  cases: ["runs"],
};
const ENUMS: Record<string, readonly string[]> = {
  "rooms.status": ["draft", "active", "decided"],
  "rooms.criteria.state": ["unverified", "passed", "failed", "blocked"],
  "missions.assumptions.status": ["unvalidated", "confirmed", "refuted"],
  "missions.status": ["researching", "discovery", "evaluating", "deciding", "adopted", "parked"],
  "deals.stage": ["no case yet", "business case", "proposal", "negotiation", "won", "lost"],
  "deals.approval": ["not requested", "requested", "approved", "rejected"],
  "deals.plan": ["starter", "team", "business"],
  "deals.billing": ["monthly", "annual"],
  "decisions.status": ["open", "approved", "rejected", "deferred"],
  "milestones.status": ["not started", "in progress", "done", "blocked"],
  "experiments.status": ["proposed", "running", "concluded", "stopped"],
  "secQuestions.status": ["open", "answered"],
  "cases.status": ["open", "resolved", "escalated"],
  "clusters.status": ["new", "raised with founder", "planned", "shipped", "declined"],
  "segments.verdict": ["untested", "invest", "hold", "drop"],
};
const IMMUTABLE = new Set(["id", "basis", "missionId", "repo", "repoUrl", "headSha"]);
const MAX_TEXT = 6000;

export class ValidationError extends Error {}

function check(path: string, patch: Record<string, unknown>, creating = false) {
  for (const [k, v] of Object.entries(patch)) {
    if (!creating && IMMUTABLE.has(k)) throw new ValidationError(`Field ${k} cannot be changed`);
    if (typeof v === "string" && v.length > MAX_TEXT) throw new ValidationError(`Field ${k} is too long`);
    if (typeof v === "number" && !Number.isFinite(v)) throw new ValidationError(`Field ${k} must be a finite number`);
    const allowed = ENUMS[`${path}.${k}`];
    if (allowed && !allowed.includes(v as string)) throw new ValidationError(`Unknown value for ${k}: ${String(v)}`);
  }
}

let n = 0;
export function uid(prefix: string): string {
  n = (n + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${n.toString(36)}`;
}

type Row = { id: string } & Record<string, unknown>;

export function applyMutation(db: Db, m: Mutation, at: string = new Date().toISOString()): Db {
  if (m.env !== "live" && m.env !== "demo") throw new ValidationError("Unknown environment");
  if (!COLLECTIONS.includes(m.collection)) throw new ValidationError(`Unknown collection ${String(m.collection)}`);
  const ws = db[m.env];
  const rows = ws[m.collection] as unknown as Row[];
  let next: Row[];
  let target = "";
  const find = (id: string) => {
    if (!rows.some((r) => r.id === id)) throw new ValidationError(`Unknown ${m.collection} record ${id}`);
  };
  switch (m.type) {
    case "add": {
      if (typeof m.item.id !== "string" || !m.item.id) throw new ValidationError("New records need an id");
      if (rows.some((r) => r.id === m.item.id)) throw new ValidationError("A record with this id already exists");
      if (m.env === "live" && m.item.basis === "simulated" && m.collection !== "labRuns") throw new ValidationError("Simulated records belong in the demo environment");
      if (m.collection === "comparisons") { const bad = checkComparison(m.item); if (bad) throw new ValidationError(bad); }
      check(m.collection, m.item, true);
      next = [m.item as Row, ...rows]; target = m.item.id; break;
    }
    case "patch": find(m.id); if (m.collection === "comparisons" && Object.keys(m.patch).some((k) => k !== "name")) throw new ValidationError("Imported results cannot be edited. Import again instead."); check(m.collection, m.patch); next = rows.map((r) => (r.id === m.id ? { ...r, ...m.patch } : r)); target = m.id; break;
    case "remove": find(m.id); next = rows.filter((r) => r.id !== m.id); target = m.id; break;
    case "sub.add": case "sub.patch": case "sub.remove": {
      find(m.id);
      if (!LISTS[m.collection]?.includes(m.list)) throw new ValidationError(`Unknown list ${m.list}`);
      const path = `${m.collection}.${m.list}`;
      next = rows.map((r) => {
        if (r.id !== m.id) return r;
        const list = (r[m.list] as Row[]) ?? [];
        if (m.type === "sub.add") {
          if (typeof m.item.id !== "string") throw new ValidationError("New items need an id");
          check(path, m.item, true);
          return { ...r, [m.list]: [m.item as Row, ...list] };
        }
        if (!list.some((x) => x.id === m.itemId)) throw new ValidationError(`Unknown item ${m.itemId}`);
        if (m.type === "sub.patch") { check(path, m.patch); return { ...r, [m.list]: list.map((x) => (x.id === m.itemId ? { ...x, ...m.patch } : x)) }; }
        return { ...r, [m.list]: list.filter((x) => x.id !== m.itemId) };
      });
      target = `${m.id}/${m.list}`; break;
    }
    default: throw new ValidationError("Unknown mutation");
  }
  const audit = [{ at, env: m.env, type: `${m.type} ${String(m.collection)}`, target }, ...db.audit].slice(0, 400);
  return { ...db, [m.env]: { ...ws, [m.collection]: next }, audit };
}
