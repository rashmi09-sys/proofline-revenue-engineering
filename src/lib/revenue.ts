import type { Db, Deal, PlanId, Stage } from "./types";
import { STAGES } from "./types";

/** List prices from proofline.sh/pricing, read 2026-11-29. Monthly billing, USD. */
export const PLAN_MRR: Record<PlanId, number> = { byok: 0, starter: 150, team: 750, business: 2500 };
export const PLAN_LABEL: Record<PlanId, string> = { byok: "BYOK", starter: "Starter", team: "Team", business: "Business" };

/** Proposed working assumptions. Proofline has not published conversion history. */
export const STAGE_PROBABILITY: Record<Stage, number> = {
  discovered: 0.02,
  qualified: 0.05,
  outreach_ready: 0.08,
  discovery: 0.2,
  technical_evaluation: 0.4,
  commercial_negotiation: 0.65,
  closed_won: 1,
  activated: 1,
  expansion: 1,
};

export const OPEN_STAGES: Stage[] = ["discovered", "qualified", "outreach_ready", "discovery", "technical_evaluation", "commercial_negotiation"];
export const QUALIFIED_STAGES: Stage[] = ["qualified", "outreach_ready", "discovery", "technical_evaluation", "commercial_negotiation"];
export const WON_STAGES: Stage[] = ["closed_won", "activated", "expansion"];

export const isOpen = (d: Deal) => OPEN_STAGES.includes(d.stage);
export const isWon = (d: Deal) => WON_STAGES.includes(d.stage);
export const dealValue = (d: Deal) => PLAN_MRR[d.plan];
export const weighted = (d: Deal) => dealValue(d) * STAGE_PROBABILITY[d.stage];

export function daysBetween(a: string, b: string | number = Date.now()): number {
  const t = typeof b === "number" ? b : new Date(b).getTime();
  return Math.floor((t - new Date(a).getTime()) / 86400000);
}

export interface RiskFlag {
  code: string;
  text: string;
}

export function dealRisks(d: Deal, now = Date.now()): RiskFlag[] {
  if (!isOpen(d)) return [];
  const flags: RiskFlag[] = [];
  const idx = STAGES.indexOf(d.stage);
  if (!d.nextAction.trim()) flags.push({ code: "no_next_step", text: "No next step recorded" });
  if (d.nextActionDue && new Date(d.nextActionDue).getTime() < now - 86400000)
    flags.push({ code: "overdue", text: `Next step overdue by ${daysBetween(d.nextActionDue, now)} days` });
  const age = daysBetween(d.stageSince, now);
  if (idx >= 3 && age > 14) flags.push({ code: "stalled", text: `${age} days in this stage` });
  if (idx >= 3 && !d.contacts.some((c) => c.committeeRole === "champion"))
    flags.push({ code: "no_champion", text: "No technical champion named" });
  if (idx >= 4 && !d.contacts.some((c) => c.committeeRole === "economic buyer"))
    flags.push({ code: "no_buyer", text: "Buying decision owner not identified" });
  if (idx >= 3 && d.contacts.length > 0 && d.contacts.every((c) => !c.verified))
    flags.push({ code: "unverified", text: "No contact verified against a public source" });
  return flags;
}

export function metrics(db: Db, now = Date.now()) {
  const open = db.deals.filter(isOpen);
  const qualified = db.deals.filter((d) => QUALIFIED_STAGES.includes(d.stage));
  const won = db.deals.filter(isWon);
  const meetings = db.deals.flatMap((d) => d.activities.filter((a) => a.kind === "meeting"));
  const activeEvals = db.evaluations.filter((e) => e.status === "running" || e.status === "review" || e.status === "planned");
  const finishedEvals = db.evaluations.filter((e) => e.status === "converted" || e.status === "stalled");
  const mrr = db.customers.reduce((s, c) => s + PLAN_MRR[c.plan], 0);
  const activated = db.customers.filter((c) => c.firstReviewAt && c.environmentsChecked > 0);
  const byStage = STAGES.map((s) => {
    const ds = db.deals.filter((d) => d.stage === s);
    const ages = ds.map((d) => daysBetween(d.stageSince, now));
    return {
      stage: s,
      count: ds.length,
      value: ds.reduce((x, d) => x + dealValue(d), 0),
      weighted: ds.reduce((x, d) => x + weighted(d), 0),
      avgAge: ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : 0,
      risky: ds.filter((d) => dealRisks(d, now).length > 0).length,
    };
  });
  const bottleneck = byStage
    .filter((s) => OPEN_STAGES.includes(s.stage) && STAGES.indexOf(s.stage) >= 3 && s.count > 0)
    .sort((a, b) => b.avgAge * b.count - a.avgAge * a.count)[0];
  return {
    open,
    qualified,
    won,
    meetings,
    activeEvals,
    evalConversion: finishedEvals.length
      ? finishedEvals.filter((e) => e.status === "converted").length / finishedEvals.length
      : null,
    finishedEvals: finishedEvals.length,
    pipelineValue: qualified.reduce((s, d) => s + dealValue(d), 0),
    weightedValue: qualified.reduce((s, d) => s + weighted(d), 0),
    mrr,
    activated,
    expansion: db.customers.filter((c) => c.expansion.trim().length > 0),
    byStage,
    bottleneck,
  };
}

/** Three-month view: current MRR plus probability-weighted open pipeline, spread by stage distance. */
export function forecast(db: Db) {
  const m = metrics(db);
  const lag: Partial<Record<Stage, number>> = { commercial_negotiation: 1, technical_evaluation: 2, discovery: 3 };
  const months = [1, 2, 3].map((n) => {
    const add = m.qualified
      .filter((d) => (lag[d.stage] ?? 99) <= n)
      .reduce((s, d) => s + weighted(d), 0);
    const best = m.qualified.filter((d) => (lag[d.stage] ?? 99) <= n).reduce((s, d) => s + dealValue(d), 0);
    return { month: n, committed: m.mrr, expected: m.mrr + add, best: m.mrr + best };
  });
  return months;
}

export function customerHealth(c: Db["customers"][number], now = Date.now()) {
  const steps = Object.values(c.onboarding);
  const onboarding = steps.length ? steps.filter(Boolean).length / steps.length : 0;
  const repoAdoption = c.reposSelected ? c.reposWithReviews / c.reposSelected : 0;
  const resolution = c.findings30d ? c.findingsResolved30d / c.findings30d : 0;
  const active = c.reviews30d > 0 ? 1 : 0;
  const env = c.environmentsChecked > 0 ? 1 : 0;
  const score = Math.round((onboarding * 0.25 + repoAdoption * 0.25 + resolution * 0.2 + active * 0.15 + env * 0.15) * 100);
  const ttfv = c.installAt && c.firstReviewAt ? daysBetween(c.installAt, c.firstReviewAt) : null;
  const renewalIn = -daysBetween(c.renewalAt, now);
  const risks: string[] = [];
  if (c.reviews30d === 0) risks.push("No reviews in the last 30 days");
  if (env === 0) risks.push("No environment is being checked, so reviews are code-only");
  if (c.findings30d >= 5 && resolution < 0.3) risks.push("Findings are being left open");
  if (repoAdoption < 0.5 && c.reposSelected > 1) risks.push("Fewer than half the selected repositories have a review");
  if (renewalIn <= 45 && score < 60) risks.push(`Renewal in ${renewalIn} days with health below 60`);
  return { score, ttfv, renewalIn, risks, onboarding, repoAdoption, resolution };
}
