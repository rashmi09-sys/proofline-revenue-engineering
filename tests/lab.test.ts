import { describe, expect, it } from "vitest";
import { ENGINE, SCENARIOS, diffLines, filesAt, runScenario } from "@/lib/lab";

describe("proof-of-value lab simulator", () => {
  it("has the five required scenarios", () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(["connections", "iam", "network", "migration", "secret"]);
  });
  it.each(SCENARIOS.map((s) => [s.id]))("%s: the change raises a finding, the fix clears it, the base was clean", (id) => {
    const head = runScenario(id, "head"), fix = runScenario(id, "fix"), base = runScenario(id, "base");
    expect(head.outcome).toBe("FINDING");
    expect(head.findings).toHaveLength(1);
    expect(fix.outcome).toBe("NO_SUPPORTED_FINDING");
    expect(base.outcome).toBe("NO_SUPPORTED_FINDING");
  });
  it.each(SCENARIOS.map((s) => [s.id]))("%s: every finding cites code and recorded infrastructure, and never claims safety", (id) => {
    const head = runScenario(id, "head"), fix = runScenario(id, "fix");
    const kinds = head.findings[0].citations.map((c) => c.kind);
    expect(kinds).toContain("code");
    expect(kinds).toContain("infrastructure");
    for (const r of [head, fix]) expect(r.unknowns.join(" ")).toMatch(/does not establish that the deployment will succeed/);
    expect(head.findings[0].suggestedFix.length).toBeGreaterThan(20);
  });
  it("computes the connection arithmetic Proofline's own example uses", () => {
    const f = runScenario("connections", "head").findings[0];
    expect(f.math).toEqual({ label: "connections", available: 197, needed: 340 });
    expect(runScenario("connections", "fix").checked.join(" ")).toContain("12 × 12 + 20 = 164");
  });
  it("reacts to the files, not to the variant name", () => {
    const s = SCENARIOS.find((x) => x.id === "connections")!;
    const files = filesAt(s, "head");
    files["services/api/src/db/pool.ts"] = files["services/api/src/db/pool.ts"].replace("max: 20", "max: 5");
    expect(s.evaluate(files, s.snapshot).outcome).toBe("NO_SUPPORTED_FINDING");
    const snap = s.snapshot.map((x) => (x.id === "db.max" ? { ...x, value: "1000" } : x));
    expect(s.evaluate(filesAt(s, "head"), snap).outcome).toBe("NO_SUPPORTED_FINDING");
  });
  it("network: finds exactly the interfaces outside the new range", () => {
    const f = runScenario("network", "head").findings[0];
    expect(f.title).toBe("2 of 3 API tasks lose their path to the database");
    expect(f.mechanism).toContain("10.0.1.37");
    expect(f.mechanism).not.toContain("10.0.2.18 and");
  });
  it("secret: keeps the secret's existence as an unknown even after the fix", () => {
    expect(runScenario("secret", "fix").unknowns.join(" ")).toMatch(/Whether orders\/stripe-webhook exists/);
  });
  it("migration: says the real check works differently", () => {
    expect(SCENARIOS.find((s) => s.id === "migration")!.limits.join(" ")).toMatch(/simulator only matches/);
  });
  it("rejects an unknown scenario", () => { expect(() => runScenario("nope", "head")).toThrow(/Unknown scenario/); });
});

describe("line diff", () => {
  it("marks one changed line", () => {
    const d = diffLines("a\nb\nc", "a\nB\nc");
    expect(d.map((l) => l.type)).toEqual(["same", "del", "add", "same"]);
    expect(d[1]).toMatchObject({ text: "b", a: 2 });
    expect(d[2]).toMatchObject({ text: "B", b: 2 });
  });
  it("handles a new file, a deleted file and identical input", () => {
    expect(diffLines("", "x\ny").map((l) => l.type)).toEqual(["add", "add"]);
    expect(diffLines("x", "").map((l) => l.type)).toEqual(["del"]);
    expect(diffLines("x\ny", "x\ny").every((l) => l.type === "same")).toBe(true);
  });
  it("reconstructs both sides for every scenario file", () => {
    for (const s of SCENARIOS) for (const v of ["head", "fix"] as const) {
      const before = filesAt(s, v === "head" ? "base" : "head"), after = filesAt(s, v);
      for (const f of s.files) {
        const d = diffLines(before[f.path], after[f.path]);
        expect(d.filter((l) => l.type !== "add").map((l) => l.text).join("\n")).toBe(before[f.path]);
        expect(d.filter((l) => l.type !== "del").map((l) => l.text).join("\n")).toBe(after[f.path]);
      }
    }
  });
});

describe("simulator labelling", () => {
  it("stamps every result with the simulator engine so it cannot pass for a Proofline response", () => {
    for (const sc of SCENARIOS) for (const v of ["head", "fix"] as const) {
      const r = runScenario(sc.id, v);
      expect(r.engine).toBe(ENGINE);
      expect(r.engine).toMatch(/not Proofline, not Kian/);
    }
  });
  it("returns a before and after metric for the capacity and network scenarios", () => {
    const head = runScenario("connections", "head").metric!, fix = runScenario("connections", "fix").metric!;
    expect(head.needed).toBeGreaterThan(head.available);
    expect(fix.needed).toBeLessThanOrEqual(fix.available);
    const nh = runScenario("network", "head").metric!, nf = runScenario("network", "fix").metric!;
    expect(nh.available).toBeLessThan(nh.needed); expect(nf.available).toBe(nf.needed);
  });
});
