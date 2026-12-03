import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import opp from "../data/opportunities.json";
import bench from "../data/benchmark/benchmark.json";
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
      for (const k of ["why", "demo", "convert", "buyer", "reproduce"] as const) expect(o[k].length, `${o.company} ${k}`).toBeGreaterThan(30);
      expect(o.whyNow.length).toBeGreaterThan(0);
      expect(o.evidence.length).toBeGreaterThanOrEqual(2);
      for (const e of o.evidence) expect(e.url).toMatch(/^https:\/\/github\.com\//);
      expect(o.facts.headSha).toMatch(/^[0-9a-f]{40}$/);
      expect(o.buyer).toMatch(/^Not verified/); // no budget holder is named without a source
      const s = (signals as Record<string, { reverts: number; infraAuthors: { name: string }[] }>)[o.id];
      expect(o.facts.reverts).toBe(s.reverts);
      expect(o.champions.map((c) => c.name)).toEqual(s.infraAuthors.map((a) => a.name)); // names come only from the commit log
      expect(JSON.stringify(o)).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}|linkedin|phone/i); // no contact details
    }
    expect(opp.items.map((o) => o.score)).toEqual([...opp.items.map((o) => o.score)].sort((a, b) => b - a));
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
    expect(JSON.stringify(bench)).not.toMatch(/outperform|better than|beats/i);
  });
});
