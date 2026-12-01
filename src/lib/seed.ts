import type { Customer, Db, Deal, Evaluation, PlanId, Stage } from "./types";
import { RANKED } from "./prospects";
import { recommendedPlan, tier } from "./scoring";
import { MILESTONES } from "./plan";
import { analysePatch, defaultCriteria } from "./adapter";
import { FIXTURE_CHANGES, FIXTURE_REPO } from "./fixture";

const DAY = 86400000;
export const ME = "Revenue lead";

export const ONBOARDING_STEPS = [
  "GitHub App installed",
  "Repositories selected",
  "First review recorded on a pull request",
  "AWS environment connected read-only",
  "Environment checks served for the target environment",
  "Repository review guidance set",
  "proofline ci review running in GitHub Actions",
  "Deploy verification reading deploys",
] as const;

function simDeal(n: number, stage: Stage, plan: PlanId, ageDays: number, now: number, extra: Partial<Deal> = {}): Deal {
  const at = (d: number) => new Date(now - d * DAY).toISOString();
  return {
    id: `sim-${n}`,
    accountId: `sim-${n}`,
    name: `Sample account ${String(n).padStart(2, "0")}`,
    provenance: "simulated",
    stage,
    stageSince: at(ageDays),
    owner: ME,
    plan,
    nextAction: "",
    nextActionDue: null,
    notes: "",
    contacts: [],
    activities: [{ id: `sim-${n}-a1`, at: at(ageDays), kind: "system", by: "seed", text: "Simulated record created to demonstrate later pipeline stages" }],
    ...extra,
  };
}

export function buildSeed(now: number = Date.now()): Db {
  const at = (d: number) => new Date(now - d * DAY).toISOString();
  const due = (d: number) => new Date(now + d * DAY).toISOString().slice(0, 10);

  const real: Deal[] = RANKED.map(({ p, score }, i) => {
    const t = tier(score);
    const stage: Stage = t === "A" ? "qualified" : "discovered";
    return {
      id: p.id,
      accountId: p.id,
      name: p.company,
      provenance: "observed",
      stage,
      stageSince: at(1),
      owner: ME,
      plan: recommendedPlan(p).plan,
      nextAction:
        t === "A"
          ? "Verify the infrastructure owner against a public source, then draft outreach"
          : t === "B"
            ? "Confirm whether this Terraform reflects their own production path"
            : "Hold: weak signal. Revisit if infrastructure activity picks up",
      nextActionDue: t === "C" ? null : due(i < 6 ? 1 : 4),
      notes: "",
      contacts: [],
      activities: [
        { id: `${p.id}-a1`, at: at(1), kind: "system", by: "discovery", text: `Added from public repository scan of ${p.repo}. Fit score ${score}.` },
      ],
    };
  });

  const c = (name: string, role: string, committeeRole: Deal["contacts"][number]["committeeRole"]) => ({
    id: `${name}-${committeeRole}`.replace(/\s/g, ""),
    name,
    role,
    committeeRole,
    sourceUrl: "",
    verified: false,
  });

  const sim: Deal[] = [
    simDeal(1, "outreach_ready", "starter", 2, now, { nextAction: "Founder to approve first message", nextActionDue: due(1) }),
    simDeal(2, "discovery", "team", 5, now, {
      nextAction: "Second call with platform lead: walk through last failed deploy",
      nextActionDue: due(2),
      contacts: [c("Sample contact A", "Staff Platform Engineer", "champion")],
      activities: [
        { id: "sim-2-a2", at: at(4), kind: "meeting", by: ME, text: "Discovery call. Two production services on ECS, Terraform applied from GitHub Actions. Last incident: a task role lost a permission." },
        { id: "sim-2-a1", at: at(9), kind: "outreach", by: ME, text: "Reply to evaluation invitation" },
      ],
    }),
    simDeal(3, "discovery", "starter", 19, now, {
      nextAction: "",
      activities: [{ id: "sim-3-a1", at: at(19), kind: "meeting", by: ME, text: "Discovery call. Interested, but no owner for infrastructure review named." }],
    }),
    simDeal(4, "technical_evaluation", "team", 8, now, {
      nextAction: "Review findings on ten merged pull requests with their reviewers",
      nextActionDue: due(3),
      contacts: [c("Sample contact B", "Head of Platform", "champion"), c("Sample contact C", "VP Engineering", "economic buyer")],
      activities: [{ id: "sim-4-a1", at: at(12), kind: "meeting", by: ME, text: "Discovery call. Agreed success criteria and the repository to evaluate." }],
    }),
    simDeal(5, "technical_evaluation", "business", 17, now, {
      nextAction: "Security review: send access requirements and data flow",
      nextActionDue: due(-3),
      contacts: [c("Sample contact D", "Principal Engineer", "champion")],
      activities: [{ id: "sim-5-a1", at: at(21), kind: "meeting", by: ME, text: "Discovery call. Security review required before any cloud connection." }],
    }),
    simDeal(6, "commercial_negotiation", "team", 4, now, {
      nextAction: "Send order form tied to adoption plan: three repositories in month one",
      nextActionDue: due(2),
      contacts: [c("Sample contact E", "Engineering Manager", "champion"), c("Sample contact F", "CTO", "economic buyer")],
      activities: [{ id: "sim-6-a1", at: at(15), kind: "meeting", by: ME, text: "Discovery call. Evaluation criteria agreed." }],
    }),
    simDeal(7, "closed_won", "starter", 6, now, { nextAction: "Kick off onboarding", nextActionDue: due(1) }),
    simDeal(8, "activated", "team", 20, now, { nextAction: "30-day adoption review", nextActionDue: due(10) }),
    simDeal(9, "activated", "starter", 33, now, { nextAction: "Find out why reviews stopped", nextActionDue: due(0) }),
    simDeal(10, "expansion", "team", 12, now, { nextAction: "Propose Business plan for SSO and audit log", nextActionDue: due(5) }),
  ];

  const ob = (n: number) => Object.fromEntries(ONBOARDING_STEPS.map((s, i) => [s, i < n]));
  const crit = (met: number) =>
    [
      "First review recorded within two days of installation",
      "Environment checks served for production",
      "Reviewers rate findings useful on ten merged pull requests",
      "A second repository added by the customer without help",
    ].map((text, i) => ({ id: `sc${i + 1}`, text, met: i < met }));
  const customers: Customer[] = [
    { id: "sim-7", name: "Sample account 07", provenance: "simulated", plan: "starter", signedAt: at(6), renewalAt: at(-24), installAt: at(5), firstReviewAt: null, reposSelected: 2, reposWithReviews: 0, reviews30d: 0, findings30d: 0, findingsResolved30d: 0, environmentsChecked: 0, onboarding: ob(2), successCriteria: crit(0), feedback: [], expansion: "" },
    { id: "sim-8", name: "Sample account 08", provenance: "simulated", plan: "team", signedAt: at(26), renewalAt: at(-4), installAt: at(25), firstReviewAt: at(24), reposSelected: 6, reposWithReviews: 5, reviews30d: 212, findings30d: 31, findingsResolved30d: 22, environmentsChecked: 2, onboarding: ob(7), successCriteria: crit(3), feedback: [{ id: "fb1", at: at(7), kind: "request", text: "Wants findings grouped by service in the weekly summary." }], expansion: "" },
    { id: "sim-9", name: "Sample account 09", provenance: "simulated", plan: "starter", signedAt: at(40), renewalAt: at(-20), installAt: at(39), firstReviewAt: at(31), reposSelected: 4, reposWithReviews: 1, reviews30d: 0, findings30d: 0, findingsResolved30d: 0, environmentsChecked: 0, onboarding: ob(3), successCriteria: crit(1), feedback: [{ id: "fb2", at: at(18), kind: "blocker", text: "Security team has not approved the read-only AWS role." }], expansion: "" },
    { id: "sim-10", name: "Sample account 10", provenance: "simulated", plan: "team", signedAt: at(70), renewalAt: at(-20), installAt: at(69), firstReviewAt: at(68), reposSelected: 11, reposWithReviews: 10, reviews30d: 540, findings30d: 64, findingsResolved30d: 51, environmentsChecked: 3, onboarding: ob(8), successCriteria: crit(4), feedback: [{ id: "fb3", at: at(9), kind: "request", text: "Asked about single sign-on and an audit log for a compliance review." }], expansion: "Business plan: single sign-on, audit log, scans every 8 hours" },
  ];

  const change = FIXTURE_CHANGES[0];
  const findings = analysePatch(change.patch);
  const evalFor = (id: string, accountId: string, status: Evaluation["status"], met: number, readiness: Evaluation["readiness"], created: number): Evaluation => ({
    id,
    accountId,
    repo: FIXTURE_REPO,
    source: "controlled-fixture",
    adapter: "local-demo",
    createdAt: at(created),
    change,
    findings,
    criteria: defaultCriteria(findings).map((x, i) => ({ ...x, met: i < met })),
    impact: { deploysPerWeek: 25, failureRatePct: 4, hoursPerIncident: 3, costPerHour: 400 },
    status,
    readiness,
  });
  const evaluations: Evaluation[] = [
    evalFor("ev-sim-4", "sim-4", "running", 3, { champion: true, envConnected: true, buyerBriefed: false, pricingShared: false }, 8),
    evalFor("ev-sim-5", "sim-5", "running", 1, { champion: true, envConnected: false, buyerBriefed: false, pricingShared: false }, 17),
    evalFor("ev-sim-6", "sim-6", "review", 6, { champion: true, envConnected: true, buyerBriefed: true, pricingShared: true }, 14),
    evalFor("ev-sim-8", "sim-8", "converted", 7, { champion: true, envConnected: true, buyerBriefed: true, pricingShared: true }, 40),
    evalFor("ev-sim-10", "sim-10", "converted", 7, { champion: true, envConnected: true, buyerBriefed: true, pricingShared: true }, 80),
    evalFor("ev-sim-x", "sim-3", "stalled", 1, { champion: false, envConnected: false, buyerBriefed: false, pricingShared: false }, 30),
  ];

  return { version: 1, seededAt: new Date(now).toISOString(), deals: [...real, ...sim], evaluations, drafts: [], customers, milestones: MILESTONES.map((x) => (x.id === "m3" ? { ...x, current: real.length, status: "in_progress" as const } : x.id === "m4" ? { ...x, current: real.filter((d) => d.stage === "qualified").length, status: "in_progress" as const } : x)) };
}
