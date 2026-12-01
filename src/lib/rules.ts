import type { Experiment, Org, Roi, Workspace } from "./types";
import { JOURNEY } from "./types";

const DAY = 86400000;
export const daysSince = (iso: string, now = Date.now()) => Math.floor((now - new Date(iso).getTime()) / DAY);

/** Explainable adoption rules. Each flag carries the rule that raised it. */
export interface Flag { rule: string; text: string; intervention: string }
export function adoptionFlags(o: Org, now = Date.now()): Flag[] {
  const flags: Flag[] = [];
  const at = (i: number) => o.events[JOURNEY[i]];
  if (at(0) && !at(2) && daysSince(at(0), now) > 3)
    flags.push({ rule: "Installed more than 3 days ago with no useful review", text: `Installed ${daysSince(at(0), now)} days ago; no review a reviewer called useful`, intervention: "Check the 'Pull requests not reviewed' reasons with them; sit in on one review." });
  if (at(2) && !at(3) && daysSince(at(2), now) > 14)
    flags.push({ rule: "First useful review more than 14 days ago with no environment connected", text: "Still code-only two weeks after first value", intervention: "Find out who can create the read-only role, and whether environment checks can be enabled for them at all." });
  if (o.reviewsPrev30 >= 10 && o.reviews30 < o.reviewsPrev30 * 0.5)
    flags.push({ rule: "Reviews in the last 30 days are less than half the 30 days before", text: `Reviews fell from ${o.reviewsPrev30} to ${o.reviews30}`, intervention: "Ask what changed: team, repository, or trust in the findings." });
  if (o.repos > 1 && o.reposActive / o.repos < 0.5)
    flags.push({ rule: "Fewer than half of connected repositories had a review in 30 days", text: `${o.reposActive} of ${o.repos} repositories active`, intervention: "Review automation settings and seats for the quiet repositories." });
  if (o.paying && o.reviews30 === 0) flags.push({ rule: "Paying with no reviews in 30 days", text: "Paying and not using", intervention: "Call before the renewal conversation, not during it." });
  return flags;
}
export const stageIndex = (o: Org) => JOURNEY.reduce((acc, s, i) => (o.events[s] ? i : acc), -1);
export const isRetained = (o: Org) => o.reviews30 > 0 && Boolean(o.events[JOURNEY[2]]);

export function measures(ws: Workspace) {
  return {
    registrations: ws.orgs.filter((o) => o.events[JOURNEY[0]]).length,
    // A draft room is preparation, not a customer evaluation. Only rooms marked active count.
    evaluating: ws.rooms.filter((r) => r.status === "active").length,
    retained: ws.orgs.filter(isRetained).length,
    paying: ws.orgs.filter((o) => o.paying).length,
  };
}

export function roi(r: Roi) {
  const incidentHours = r.incidentsPerYear * r.hoursPerIncident * r.engineersPerIncident;
  const delayHours = r.delayedDeploysPerMonth * 12 * r.hoursPerDelay;
  const total = (incidentHours + delayHours) * r.costPerHour;
  const addressable = total * (r.shareAddressablePct / 100);
  return { incidentHours, delayHours, total, addressable };
}
export const ROI_BLANK: Roi = { incidentsPerYear: 0, hoursPerIncident: 0, engineersPerIncident: 0, costPerHour: 0, delayedDeploysPerMonth: 0, hoursPerDelay: 0, shareAddressablePct: 0 };

/** No recommendation without a result and a sample. */
export function experimentCall(e: Experiment): { call: "Double down" | "Modify" | "Stop" | "No evidence yet"; why: string } {
  if (e.resultValue === null || e.sample === null || e.status !== "concluded") return { call: "No evidence yet", why: "A recommendation needs a concluded experiment with a result and a sample size." };
  if (e.sample < 10) return { call: "Modify", why: `Only ${e.sample} in the sample. Too few to act on; extend it before deciding.` };
  if (e.resultValue >= e.threshold) return { call: "Double down", why: `${e.resultValue}${e.unit === "%" ? "%" : " " + e.unit} met the threshold of ${e.threshold} set before the experiment started.` };
  if (e.resultValue >= e.threshold * 0.6) return { call: "Modify", why: `${e.resultValue} is below the threshold of ${e.threshold} but within reach. Change one variable and rerun.` };
  return { call: "Stop", why: `${e.resultValue} is well below the threshold of ${e.threshold}. Do not rescue it with a new metric.` };
}

export function roomSummary(criteria: { state: string }[]) {
  const count = (s: string) => criteria.filter((c) => c.state === s).length;
  const passed = count("passed"), failed = count("failed"), blocked = count("blocked"), unverified = count("unverified");
  const verdict = failed ? "Not met" : blocked ? "Blocked" : unverified ? "Undecided" : criteria.length ? "Criteria met" : "No criteria";
  return { passed, failed, blocked, unverified, verdict };
}

/** Buying readiness: four visible parts, 25 points each. Not a prediction. */
export function readiness(room: { criteria: { state: string }[]; decisionOwner: string; blockers: { resolved: boolean }[]; objections: { answer: string }[] }) {
  const s = roomSummary(room.criteria);
  const parts = [
    { label: "Criteria passed", value: room.criteria.length ? s.passed / room.criteria.length : 0, detail: `${s.passed} of ${room.criteria.length}` },
    { label: "Decision owner named", value: room.decisionOwner.trim() ? 1 : 0, detail: room.decisionOwner.trim() || "not named" },
    { label: "Setup blockers cleared", value: room.blockers.length ? room.blockers.filter((b) => b.resolved).length / room.blockers.length : 1, detail: `${room.blockers.filter((b) => !b.resolved).length} open` },
    { label: "Objections answered", value: room.objections.length ? room.objections.filter((o) => o.answer.trim()).length / room.objections.length : 1, detail: `${room.objections.filter((o) => !o.answer.trim()).length} open` },
  ];
  return { score: Math.round(parts.reduce((a, p) => a + p.value * 25, 0)), parts, capped: s.failed > 0 || s.blocked > 0 };
}
