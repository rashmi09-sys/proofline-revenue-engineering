import { describe, expect, it } from "vitest";
import { CSV_TEMPLATE, LIMITS, checkComparison, hours, parseImport, readCsv, summarise, summaryText, type Comparison } from "@/lib/compare";
import { buildSeed } from "@/lib/seed";
import { applyMutation, ValidationError } from "@/lib/reducer";

const CSV = `pr,reviewer,file,line,title,outcome,reviewed_at,merged_at
1,A,a.tf,10,"Limit, exceeded",fixed,2026-01-01T00:00:00Z,2026-01-01T04:00:00Z
1,B,a.tf,12,Same place,dismissed,2026-01-01T00:00:00Z,2026-01-01T06:00:00Z
1,A,b.ts,5,Only A,Accepted,,
2,B,c.ts,9,Only B,fixed,2026-01-02T00:00:00Z,2026-01-02T01:00:00Z
2,B,c.ts,90,Far away,false positive,,
3,A,d.ts,1,Still open,,2026-01-03T00:00:00Z,2026-01-03T02:00:00Z
`;
describe("reviewer comparison", () => {
  it("reads quoted CSV and normalises outcomes", () => {
    expect(readCsv('a,"b,""c""\nd"\r\n1,2\n')).toEqual([["a", 'b,"c"\nd'], ["1", "2"]]);
    const p = parseImport(CSV);
    expect(p.errors).toEqual([]); expect(p.findings).toHaveLength(6); expect(p.timings).toHaveLength(4);
    expect(p.findings[0]).toEqual({ pr: "1", reviewer: "A", file: "a.tf", line: 10, title: "Limit, exceeded", outcome: "fixed" });
    expect(p.findings.map((f) => f.outcome)).toEqual(["fixed", "dismissed", "fixed", "fixed", "dismissed", "open"]);
    expect(parseImport(CSV_TEMPLATE).errors).toEqual([]);
  });
  it("counts fixed, dismissed, overlapping, unique and review-to-merge time from the rows alone", () => {
    const s = summarise(parseImport(CSV));
    const [a, b] = s.reviewers;
    expect(s.prs).toBe(3); expect(s.sharedIssues).toBe(1);
    expect(a).toMatchObject({ name: "A", findings: 3, fixed: 2, dismissed: 0, open: 1, overlapping: 1, unique: 2, uniqueFixed: 1, medianHours: 3, timedPrs: 2 });
    expect(b).toMatchObject({ name: "B", findings: 3, fixed: 1, dismissed: 2, open: 0, overlapping: 1, unique: 2, uniqueFixed: 1, medianHours: 3.5, timedPrs: 2 });
    expect(a.uniqueFixedList.map((f) => f.title)).toEqual(["Only A"]);
    expect(a.fixed + a.dismissed + a.open).toBe(a.findings); expect(a.overlapping + a.unique).toBe(a.findings);
  });
  it("reports missing timing as not imported instead of inventing it", () => {
    const s = summarise(parseImport("pr,reviewer,file,line,title,outcome\n1,A,a,1,t,fixed\n"));
    expect(s.reviewers[0].medianHours).toBeNull(); expect(hours(null)).toBe("Not imported");
  });
  it("accepts JSON and rejects bad input with a reason", () => {
    expect(parseImport(JSON.stringify([{ pr: "#7", reviewer: "A", file: "x", line: "3", title: "t", outcome: "resolved" }])).findings[0]).toMatchObject({ pr: "7", line: 3, outcome: "fixed" });
    expect(parseImport("").errors[0]).toBe("Nothing to import");
    expect(parseImport("a,b\n1,2").errors[0]).toMatch(/Missing columns: pr, reviewer, outcome/);
    expect(parseImport("{nope").errors[0]).toMatch(/JSON/);
    expect(parseImport("pr,reviewer,outcome,file\n1,A,maybe,x").errors[0]).toMatch(/Row 2: unknown outcome/);
    expect(parseImport("pr,reviewer,outcome,file,reviewed_at,merged_at\n1,A,fixed,x,2026-01-02,2026-01-01").errors[0]).toMatch(/merged before/);
    expect(parseImport("pr,reviewer,outcome,file,reviewed_at,merged_at\n1,A,fixed,x,yesterday,2026-01-01").errors[0]).toMatch(/date/);
    expect(parseImport("pr,reviewer,outcome,file\n1,A,fixed,x\n1,A,fixed,x").errors[0]).toMatch(/duplicate/);
    expect(parseImport("x".repeat(LIMITS.chars + 1)).errors[0]).toMatch(/larger/);
    expect(parseImport("pr,reviewer,outcome,file\n" + Array.from({ length: LIMITS.rows + 1 }, (_, i) => `${i},A,fixed,x`).join("\n")).errors[0]).toMatch(/More than/);
    const many = parseImport("pr,reviewer,outcome,file\n" + Array.from({ length: 8 }, (_, i) => `1,R${i},fixed,f${i}`).join("\n"));
    expect(new Set(many.findings.map((f) => f.reviewer)).size).toBe(LIMITS.reviewers);
    expect(parseImport(`pr,reviewer,outcome,file,title\n1,A,fixed,x,${"t".repeat(900)}`).findings[0].title).toHaveLength(LIMITS.field);
  });
  it("keeps simulated comparisons out of the live workspace and labels them wherever they are quoted", () => {
    const db = buildSeed(Date.parse("2026-12-03T00:00:00Z"));
    expect(db.live.comparisons).toEqual([]);
    const sim = db.demo.comparisons[0];
    expect(sim.basis).toBe("simulated"); expect(sim.name + sim.source).toMatch(/Sample account|Invented/);
    expect(new Set(sim.findings.map((f) => f.reviewer))).toEqual(new Set(["Proofline (simulated rows)", "Existing reviewer (simulated rows)"]));
    expect(summaryText(sim)).toMatch(/^.*\nSIMULATED EXAMPLE\. Invented rows, not a measurement\./);
    expect(checkComparison(sim as unknown as Record<string, unknown>)).toBeNull();
    expect(() => applyMutation(db, { type: "add", env: "live", collection: "comparisons", item: { ...sim, id: "x" } as never })).toThrow(/Simulated records belong in the demo/);
    // both reviewers have dismissed and uniquely fixed findings: the example is not one-sided
    for (const r of summarise(sim).reviewers) { expect(r.dismissed).toBeGreaterThan(0); expect(r.uniqueFixed).toBeGreaterThan(0); }
  });
  it("stores only well-formed comparisons and never lets imported rows be edited", () => {
    const db = buildSeed();
    const good: Comparison = { id: "c1", name: "n", source: "s", importedAt: "2026-12-03T00:00:00Z", basis: "customer", ...(({ findings, timings }) => ({ findings, timings }))(parseImport(CSV)) };
    const next = applyMutation(db, { type: "add", env: "live", collection: "comparisons", item: good as never });
    expect(next.live.comparisons).toHaveLength(1);
    expect(summaryText(next.live.comparisons[0])).toContain("Measured from imported results. Source: s.");
    for (const bad of [{ ...good, id: "c2", findings: [] }, { ...good, id: "c2", findings: [{ pr: "1" }] }, { ...good, id: "c2", basis: "documented" }, { ...good, id: "c2", findings: "x" }, { ...good, id: "c2", timings: [{ pr: "1", reviewer: "A", reviewedAt: "x", mergedAt: "y" }] }, { ...good, id: "c2", name: "n".repeat(500) }])
      expect(() => applyMutation(db, { type: "add", env: "live", collection: "comparisons", item: bad as never })).toThrow(ValidationError);
    expect(() => applyMutation(next, { type: "patch", env: "live", collection: "comparisons", id: "c1", patch: { findings: [] } })).toThrow(/cannot be edited/);
    expect(() => applyMutation(next, { type: "patch", env: "live", collection: "comparisons", id: "c1", patch: { basis: "simulated" } })).toThrow(ValidationError);
    expect(applyMutation(next, { type: "patch", env: "live", collection: "comparisons", id: "c1", patch: { name: "renamed" } }).live.comparisons[0].name).toBe("renamed");
  });
});
