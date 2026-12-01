import type { Activity, Contact, Criterion, Db, Deal, Draft, Evaluation, Milestone, Stage } from "./types";
import { STAGES, STAGE_LABEL } from "./types";

export type Mutation =
  | { type: "deal.move"; id: string; stage: Stage; by: string }
  | { type: "deal.update"; id: string; patch: Partial<Pick<Deal, "owner" | "nextAction" | "nextActionDue" | "notes" | "plan">> }
  | { type: "deal.note"; id: string; text: string; by: string; kind?: Activity["kind"] }
  | { type: "deal.contact.add"; id: string; contact: Omit<Contact, "id"> }
  | { type: "deal.contact.remove"; id: string; contactId: string }
  | { type: "evaluation.create"; evaluation: Evaluation }
  | { type: "evaluation.update"; id: string; patch: Partial<Pick<Evaluation, "status" | "impact" | "readiness" | "criteria">> }
  | { type: "evaluation.criterion"; id: string; criterionId: string; met: boolean }
  | { type: "draft.save"; draft: Draft }
  | { type: "draft.status"; id: string; status: Draft["status"] }
  | { type: "draft.delete"; id: string }
  | { type: "customer.onboarding"; id: string; step: string; done: boolean }
  | { type: "customer.criterion"; id: string; criterionId: string; met: boolean }
  | { type: "customer.feedback"; id: string; text: string; kind: Db["customers"][number]["feedback"][number]["kind"] }
  | { type: "milestone.update"; id: string; patch: Partial<Pick<Milestone, "status" | "current" | "owner">> };

let counter = 0;
export function uid(prefix: string, at: string): string {
  counter = (counter + 1) % 100000;
  return `${prefix}_${new Date(at).getTime().toString(36)}${counter.toString(36)}`;
}

function mapDeal(db: Db, id: string, fn: (d: Deal) => Deal): Db {
  if (!db.deals.some((d) => d.id === id)) throw new Error(`Unknown deal ${id}`);
  return { ...db, deals: db.deals.map((d) => (d.id === id ? fn(d) : d)) };
}

function toggle(list: Criterion[], id: string, met: boolean): Criterion[] {
  return list.map((c) => (c.id === id ? { ...c, met } : c));
}

/** Pure. The server applies it before persisting; the client applies it optimistically. */
export function applyMutation(db: Db, m: Mutation, at: string = new Date().toISOString()): Db {
  switch (m.type) {
    case "deal.move": {
      if (!STAGES.includes(m.stage)) throw new Error(`Unknown stage ${m.stage}`);
      return mapDeal(db, m.id, (d) =>
        d.stage === m.stage
          ? d
          : {
              ...d,
              stage: m.stage,
              stageSince: at,
              activities: [
                { id: uid("act", at), at, kind: "stage", by: m.by, text: `Moved from ${STAGE_LABEL[d.stage]} to ${STAGE_LABEL[m.stage]}` },
                ...d.activities,
              ],
            }
      );
    }
    case "deal.update":
      return mapDeal(db, m.id, (d) => ({ ...d, ...m.patch }));
    case "deal.note": {
      const text = m.text.trim();
      if (!text) throw new Error("Empty note");
      return mapDeal(db, m.id, (d) => ({
        ...d,
        activities: [{ id: uid("act", at), at, kind: m.kind ?? "note", by: m.by, text }, ...d.activities],
      }));
    }
    case "deal.contact.add":
      return mapDeal(db, m.id, (d) => ({ ...d, contacts: [...d.contacts, { ...m.contact, id: uid("con", at) }] }));
    case "deal.contact.remove":
      return mapDeal(db, m.id, (d) => ({ ...d, contacts: d.contacts.filter((c) => c.id !== m.contactId) }));
    case "evaluation.create":
      return { ...db, evaluations: [m.evaluation, ...db.evaluations.filter((e) => e.id !== m.evaluation.id)] };
    case "evaluation.update":
      return { ...db, evaluations: db.evaluations.map((e) => (e.id === m.id ? { ...e, ...m.patch } : e)) };
    case "evaluation.criterion":
      return {
        ...db,
        evaluations: db.evaluations.map((e) => (e.id === m.id ? { ...e, criteria: toggle(e.criteria, m.criterionId, m.met) } : e)),
      };
    case "draft.save":
      return { ...db, drafts: [{ ...m.draft, updatedAt: at }, ...db.drafts.filter((x) => x.id !== m.draft.id)] };
    case "draft.status":
      return { ...db, drafts: db.drafts.map((x) => (x.id === m.id ? { ...x, status: m.status, updatedAt: at } : x)) };
    case "draft.delete":
      return { ...db, drafts: db.drafts.filter((x) => x.id !== m.id) };
    case "customer.onboarding":
      return {
        ...db,
        customers: db.customers.map((c) => (c.id === m.id ? { ...c, onboarding: { ...c.onboarding, [m.step]: m.done } } : c)),
      };
    case "customer.criterion":
      return {
        ...db,
        customers: db.customers.map((c) => (c.id === m.id ? { ...c, successCriteria: toggle(c.successCriteria, m.criterionId, m.met) } : c)),
      };
    case "customer.feedback": {
      const text = m.text.trim();
      if (!text) throw new Error("Empty feedback");
      return {
        ...db,
        customers: db.customers.map((c) =>
          c.id === m.id ? { ...c, feedback: [{ id: uid("fb", at), at, text, kind: m.kind }, ...c.feedback] } : c
        ),
      };
    }
    case "milestone.update":
      return { ...db, milestones: db.milestones.map((x) => (x.id === m.id ? { ...x, ...m.patch } : x)) };
    default:
      throw new Error(`Unknown mutation ${(m as { type: string }).type}`);
  }
}
