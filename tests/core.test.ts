import { describe, expect, it } from "vitest";
import { PROSPECTS, RANKED } from "@/lib/prospects";
import { painHypotheses, scoreProspect, tier, changeUrl } from "@/lib/scoring";
import { analysePatch, defaultCriteria, impactEstimate, readinessScore } from "@/lib/adapter";
import { FIXTURE_CHANGES } from "@/lib/fixture";
import { applyMutation } from "@/lib/reducer";
import { buildSeed } from "@/lib/seed";
import { customerHealth, dealRisks, forecast, metrics, PLAN_MRR } from "@/lib/revenue";
import { compose } from "@/lib/outreach";
import { OUTREACH_KINDS, STAGES } from "@/lib/types";
import { evaluationReport } from "@/lib/report";
import { MILESTONES } from "@/lib/plan";

const NOW = Date.parse("2026-11-29T12:00:00Z");

describe("verified dataset", () => {
  it("holds at least 20 distinct organisations with source links", () => {
    expect(PROSPECTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(PROSPECTS.map((p) => p.id)).size).toBe(PROSPECTS.length);
    for (const p of PROSPECTS) {
      expect(p.repoUrl).toBe(`https://github.com/${p.repo}`);
      expect(p.headSha).toMatch(/^[0-9a-f]{40}$/);
      expect(p.website).toMatch(/^https:\/\//);
      expect(p.tfFiles).toBeGreaterThan(0);
    }
  });
  it("links every recorded change to a commit or pull request", () => {
    for (const p of PROSPECTS)
      for (const c of p.recentTfChanges) {
        expect(c.sha).toMatch(/^[0-9a-f]{40}$/);
        expect(changeUrl(p, c)).toMatch(new RegExp(`^${p.repoUrl}/(pull/\\d+|commit/[0-9a-f]{40})$`));
        expect(c.tfFiles.length).toBeGreaterThan(0);
      }
  });
});

describe("scoring", () => {
  it("stays within 0 to 100 and sums its parts", () => {
    for (const p of PROSPECTS) {
      const s = scoreProspect(p);
      expect(s.total).toBe(s.parts.reduce((a, b) => a + b.points, 0));
      expect(s.total).toBeGreaterThanOrEqual(0);
      expect(s.total).toBeLessThanOrEqual(100);
      for (const part of s.parts) expect(part.points).toBeLessThanOrEqual(part.max);
    }
  });
  it("ranks active own infrastructure above a stale example", () => {
    const fleet = PROSPECTS.find((p) => p.repo === "fleetdm/fleet")!;
    const example = PROSPECTS.find((p) => p.repo === "dagster-io/dagster")!;
    expect(scoreProspect(fleet).total).toBeGreaterThan(scoreProspect(example).total);
    expect(tier(scoreProspect(fleet).total)).toBe("A");
    expect(RANKED[0].score).toBeGreaterThanOrEqual(RANKED[RANKED.length - 1].score);
  });
  it("only hypothesises from declared resources", () => {
    const none = PROSPECTS.find((p) => p.awsFamilies.length === 0)!;
    expect(painHypotheses(none)).toEqual([]);
    const fleet = PROSPECTS.find((p) => p.repo === "fleetdm/fleet")!;
    expect(painHypotheses(fleet)[0].area).toBe("permissions");
  });
});

describe("local demonstration adapter", () => {
  it("flags the capacity change in the controlled fixture", () => {
    const f = analysePatch(FIXTURE_CHANGES[0].patch);
    expect(f).toHaveLength(1);
    expect(f[0].category).toBe("capacity");
    expect(f[0].file).toBe("infra/api.tf");
    expect(f[0].evidence.join("\n")).toContain("desired_count = 12");
  });
  it("separates findings by file and category", () => {
    const f = analysePatch(FIXTURE_CHANGES[2].patch);
    expect(f.map((x) => `${x.category}:${x.file}`).sort()).toEqual(["database:infra/db.tf", "network:infra/network.tf"]);
  });
  it("ignores comments and unchanged lines, and handles an empty diff", () => {
    expect(analysePatch("")).toEqual([]);
    expect(analysePatch("diff --git a/x.tf b/x.tf\n+  # desired_count is owned by the autoscaler\n   desired_count = 3")).toEqual([]);
  });
  it("reads a real recorded diff", () => {
    const mm = PROSPECTS.find((p) => p.repo === "mattermost/mattermost-cloud-monitoring")!;
    const change = mm.recentTfChanges.find((c) => c.pr === 919)!;
    expect(analysePatch(change.patch).some((x) => x.category === "capacity" || x.category === "deployment config")).toBe(true);
  });
  it("computes impact and readiness", () => {
    expect(impactEstimate({ deploysPerWeek: 10, failureRatePct: 5, hoursPerIncident: 2, costPerHour: 100 })).toEqual({ failuresPerYear: 26, hours: 52, cost: 5200 });
    const criteria = defaultCriteria([]).map((c, i) => ({ ...c, met: i < 3 }));
    expect(criteria).toHaveLength(6);
    expect(readinessScore({ criteria, readiness: { a: true, b: false } })).toBe(50);
  });
});

describe("reducer", () => {
  const db = buildSeed(NOW);
  const real = db.deals.find((d) => d.provenance === "observed")!;
  it("moves a deal, resets its stage clock and logs the move", () => {
    const next = applyMutation(db, { type: "deal.move", id: real.id, stage: "discovery", by: "me" }, "2026-11-30T00:00:00.000Z");
    const d = next.deals.find((x) => x.id === real.id)!;
    expect(d.stage).toBe("discovery");
    expect(d.stageSince).toBe("2026-11-30T00:00:00.000Z");
    expect(d.activities[0].text).toContain("to Discovery");
    expect(db.deals.find((x) => x.id === real.id)!.stage).toBe(real.stage);
  });
  it("is a no-op when the stage does not change", () => {
    expect(applyMutation(db, { type: "deal.move", id: real.id, stage: real.stage, by: "me" })).toEqual(db);
  });
  it("rejects unknown deals, unknown stages and empty notes", () => {
    expect(() => applyMutation(db, { type: "deal.move", id: "nope", stage: "discovery", by: "me" })).toThrow(/Unknown deal/);
    expect(() => applyMutation(db, { type: "deal.move", id: real.id, stage: "won" as never, by: "me" })).toThrow(/Unknown stage/);
    expect(() => applyMutation(db, { type: "deal.note", id: real.id, text: "  ", by: "me" })).toThrow(/Empty/);
  });
  it("adds and removes contacts, saves and deletes drafts, toggles criteria", () => {
    let s = applyMutation(db, { type: "deal.contact.add", id: real.id, contact: { name: "A", role: "B", committeeRole: "champion", sourceUrl: "https://example.org", verified: true } });
    const c = s.deals.find((d) => d.id === real.id)!.contacts[0];
    expect(c.name).toBe("A");
    s = applyMutation(s, { type: "deal.contact.remove", id: real.id, contactId: c.id });
    expect(s.deals.find((d) => d.id === real.id)!.contacts).toHaveLength(0);
    s = applyMutation(s, { type: "draft.save", draft: { id: "d1", accountId: real.id, kind: "linkedin", role: "x", subject: "", body: "hi", status: "draft", generator: "template", updatedAt: "" } });
    s = applyMutation(s, { type: "draft.status", id: "d1", status: "approved" });
    expect(s.drafts[0].status).toBe("approved");
    expect(applyMutation(s, { type: "draft.delete", id: "d1" }).drafts).toHaveLength(0);
    const ev = s.evaluations[0];
    const crit = ev.criteria.find((x) => !x.met)!;
    s = applyMutation(s, { type: "evaluation.criterion", id: ev.id, criterionId: crit.id, met: true });
    expect(s.evaluations[0].criteria.find((x) => x.id === crit.id)!.met).toBe(true);
    s = applyMutation(s, { type: "milestone.update", id: "m7", patch: { current: 4, status: "in_progress" } });
    expect(s.milestones.find((m) => m.id === "m7")).toMatchObject({ current: 4, status: "in_progress" });
  });
});

describe("revenue logic", () => {
  const db = buildSeed(NOW);
  it("keeps real companies out of every stage past qualified", () => {
    for (const d of db.deals.filter((x) => x.provenance === "observed")) expect(["discovered", "qualified"]).toContain(d.stage);
    for (const d of db.deals.filter((x) => STAGES.indexOf(x.stage) >= 2)) expect(d.provenance).toBe("simulated");
    for (const c of db.customers) expect(c.provenance).toBe("simulated");
  });
  it("computes MRR from the published price list", () => {
    expect(PLAN_MRR).toEqual({ byok: 0, starter: 150, team: 750, business: 2500 });
    expect(metrics(db, NOW).mrr).toBe(150 + 750 + 150 + 750);
  });
  it("flags overdue, stalled and single-threaded deals", () => {
    const codes = (id: string) => dealRisks(db.deals.find((d) => d.id === id)!, NOW).map((r) => r.code);
    expect(codes("sim-5")).toEqual(expect.arrayContaining(["overdue", "stalled", "no_buyer"]));
    expect(codes("sim-3")).toEqual(expect.arrayContaining(["no_next_step", "stalled", "no_champion"]));
    expect(dealRisks(db.deals.find((d) => d.id === "sim-8")!, NOW)).toEqual([]);
  });
  it("forecasts expected revenue between committed and best case, and never falls", () => {
    const f = forecast(db);
    for (const m of f) { expect(m.expected).toBeGreaterThanOrEqual(m.committed); expect(m.best).toBeGreaterThanOrEqual(m.expected); }
    expect(f[2].expected).toBeGreaterThanOrEqual(f[0].expected);
  });
  it("scores customer health and time to first value", () => {
    const h = (id: string) => customerHealth(db.customers.find((c) => c.id === id)!, NOW);
    expect(h("sim-10").score).toBeGreaterThan(h("sim-9").score);
    expect(h("sim-7").ttfv).toBeNull();
    expect(h("sim-9").ttfv).toBe(8);
    expect(h("sim-9").risks.length).toBeGreaterThan(0);
  });
  it("reports evaluation conversion from finished evaluations only", () => {
    const m = metrics(db, NOW);
    expect(m.finishedEvals).toBe(3);
    expect(m.evalConversion).toBeCloseTo(2 / 3);
  });
});

describe("outreach", () => {
  const p = PROSPECTS.find((x) => x.repo === "fleetdm/fleet")!;
  it("cites the account's repository in every message type and returns its evidence links", () => {
    for (const k of OUTREACH_KINDS) {
      const m = compose(p, k, "Head of Platform");
      expect(m.body).toContain("fleet");
      expect(m.evidence[0].url).toContain(p.headSha);
      expect(m.body).not.toMatch(/revolutioni|game.chang|synerg|I hope this (email|message) finds you/i);
    }
  });
  it("explains the cited change from its own diff, not from an unrelated resource family", () => {
    const mm = PROSPECTS.find((x) => x.repo === "mattermost/mattermost-cloud-monitoring")!;
    const body = compose(mm, "platform_email", "").body;
    expect(body).toContain("#921");
    expect(body).toMatch(/This change edits (IAM|secrets or keys)/);
    const fleetBody = compose(p, "platform_email", "").body;
    expect(fleetBody).not.toMatch(/"\. IAM is the kind of change/);
  });
  it("skips dependency bumps when choosing the change to cite", () => {
    const camunda = PROSPECTS.find((x) => x.repo === "camunda/camunda-deployment-references")!;
    const m = compose(camunda, "platform_email", "");
    expect(m.body).not.toMatch(/update minor-grouped/);
  });
  it("admits what cannot be seen when the repository is not the company's own infrastructure", () => {
    const lf = PROSPECTS.find((x) => x.repoKind === "deploy-module")!;
    expect(compose(lf, "cto_email", "CTO").body).toMatch(/could not tell from outside/);
  });
});

describe("plan and report", () => {
  it("marks every numeric target as proposed, since the job description gives none", () => {
    expect(MILESTONES).toHaveLength(15);
    for (const m of MILESTONES) { expect(m.targetSource).toBe("proposed"); expect(m.jdEvidence.length).toBeGreaterThan(20); }
    const ids = new Set(MILESTONES.map((m) => m.id));
    for (const m of MILESTONES) for (const d of m.dependsOn) expect(ids.has(d)).toBe(true);
  });
  it("writes a report that disclaims Proofline findings", () => {
    const db = buildSeed(NOW);
    const r = evaluationReport(db.evaluations[0], "Sample account 04");
    expect(r).toContain("They are not Proofline findings");
    expect(r).toContain("desired_count = 12");
    expect(r).toContain("Not Proofline output");
  });
});
