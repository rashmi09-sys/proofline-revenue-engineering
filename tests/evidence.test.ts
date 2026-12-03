import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import opp from "../data/opportunities.json";
import bench from "../data/benchmark/benchmark.json";
import audit from "../data/benchmark/audit.json";
import signals from "../data/prospect-signals.json";
import { buildSeed } from "@/lib/seed";
import { TOUR } from "@/lib/tour";

describe("evidence-backed content", () => {
  it("seeds nothing simulated and leaves the unused workspace empty", () => {
    const db = buildSeed();
    expect(JSON.stringify(db)).not.toMatch(/"basis":"simulated"|Sample account|Sample organisation|simulated rows/);
    expect(Object.values(db.demo).every((v) => Array.isArray(v) && v.length === 0)).toBe(true);
    expect(db.live.deals).toEqual([]); expect(db.live.orgs).toEqual([]); expect(db.live.comparisons).toEqual([]); expect(db.live.labRuns).toEqual([]);
    expect(TOUR.every((t) => t.env === "live")).toBe(true);
  });
  it("researches at least 20 companies, each with five answers, evidence and a reproduce command", () => {
    expect(opp.items.length).toBeGreaterThanOrEqual(20);
    for (const o of opp.items) {
      for (const k of ["why", "demo", "convert", "reproduce"] as const) expect(o[k].length, `${o.company} ${k}`).toBeGreaterThan(30);
      expect(o.whyNow.length).toBeGreaterThan(0);
      expect(o.evidence.length).toBeGreaterThanOrEqual(2);
      for (const e of o.evidence) expect(e.url).toMatch(/^https:\/\/github\.com\//);
      expect(o.facts.headSha).toMatch(/^[0-9a-f]{40}$/);
      expect(o.facts.reverts).toBe((signals as Record<string, { reverts: number }>)[o.id].reverts);
      // decision-makers are roles until identities are confirmed: no person is named anywhere
      expect(o.roles.length).toBeGreaterThanOrEqual(1);
      for (const r of o.roles) expect(r.role).toMatch(/owner|engineering|Security/);
      expect(JSON.stringify(o)).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}|linkedin|phone/i);
      if (o.group === "today") { expect(o.tier).toBe("A"); expect(o.strategy!.length).toBeGreaterThanOrEqual(3); expect(o.evalPlan!.length).toBeGreaterThanOrEqual(4); expect(o.outreach!.status).toMatch(/Not sent/); expect(o.outreach!.body).toContain(o.repo); expect(o.unlock).toBeNull(); }
      else { expect(o.unlock!.length).toBeGreaterThan(40); expect(o.outreach).toBeNull(); }
    }
    expect(opp.items.filter((o) => o.group === "today")).toHaveLength(7);
    expect(JSON.stringify(signals)).not.toMatch(/"name"/); // author names are not stored
    expect(opp.items.map((o) => o.score)).toEqual([...opp.items.map((o) => o.score)].sort((a, b) => b - a));
  });
  it("audits every finding once, with a reason, and derives the rates from the verdicts", () => {
    const ids = audit.items.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length); expect(ids.length).toBe(71);
    for (const x of audit.items) { expect(Object.keys(audit.verdicts)).toContain(x.verdict); expect(x.reason.length).toBeGreaterThan(30); expect(x.url).toMatch(/#discussion_r\d+$/); }
    for (const [rid, r] of Object.entries(audit.rates)) {
      const xs = audit.items.filter((x) => x.reviewer === rid);
      expect(r.findings).toBe(xs.length);
      expect(r.knownDefect + r.actionable + r.minor + r.falsePositive + r.duplicate + r.uncertain).toBe(r.findings); // every finding is in exactly one bucket
      expect(r.validUnique + r.validShared).toBe(r.knownDefect + r.actionable + r.minor);
      expect(r.knownDefect).toBe(r.knownDefectsFound);
    }
    expect(audit.basis).toMatch(/AI-assisted/); expect(audit.basis).toMatch(/No human engineer/);
  });
  it("never states a reviewer result that was not measured", () => {
    expect(bench.cases).toHaveLength(7);
    for (const c of bench.cases) { expect(c.validated).toMatch(/^2026-/); expect(c.validation.length).toBeGreaterThan(40); expect(c.introducing.commit).toMatch(/^[0-9a-f]{7,}$/); expect(c.fix.commit).toMatch(/^[0-9a-f]{7,}$/); expect(c.reproduce).toContain(c.fix.commit); }
    const results = bench.results as { caseId: string; reviewer: string; outcome: string; raw: string; rawFile: string; ranAt: string; findings: number }[];
    for (const r of results) { expect(r.raw).toMatch(/^https:\/\/github\.com\/rashmi09-sys\//); expect(r.ranAt).toMatch(/^2026-/); expect(["hit", "miss", "none"]).toContain(r.outcome); expect(existsSync(r.rawFile)).toBe(true); }
    for (const r of results.filter((x) => x.outcome === "hit")) expect(r.raw).toMatch(/#discussion_r\d+$/); // a hit must point at the exact finding
    for (const r of bench.reviewers) expect(r.status).toBe(results.some((x) => x.reviewer === r.id && x.outcome !== "none") ? "tested" : "not tested");
    // stored counts match the raw files
    for (const r of results.filter((x) => x.outcome !== "none")) { const raw = JSON.parse(readFileSync(r.rawFile, "utf8")); const login = { proofline: "prooflinedev[bot]", coderabbit: "coderabbitai[bot]" }[r.reviewer]; expect(raw.reviewComments.filter((c: { user: string }) => c.user === login)).toHaveLength(r.findings); }
    expect(results.filter((r) => r.reviewer === "proofline")).toHaveLength(7); expect(results.filter((r) => r.reviewer === "coderabbit")).toHaveLength(7);
    expect(JSON.stringify(bench)).not.toMatch(/outperform|better than|beats/i);
  });
});
