import { describe, expect, it } from "vitest";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { buildSeed } from "@/lib/seed";
import { ValidationError, applyMutation } from "@/lib/reducer";
import { adoptionFlags, experimentCall, isRetained, measures, readiness, roi, roomSummary, ROI_BLANK } from "@/lib/rules";
import { CASES, issueDraft } from "@/lib/clinic";
import { evaluationReport, proposal, engineeringIssue } from "@/lib/reports";
import { PROSPECTS, OBSERVED } from "@/lib/prospects";
import { SEGMENTS, EXPERIMENTS, POSITIONING, EVIDENCE_KINDS } from "@/lib/thesis";
import { SCENARIOS } from "@/lib/lab";
import { MILESTONES } from "@/lib/playbook";
import { REQUIREMENTS } from "@/lib/jd";
import { SOURCES, PRICES, U } from "@/lib/sources";
import { TRUST_EDGES, TRUST_NODES } from "@/lib/trust";
import { TOUR } from "@/lib/tour";
import { authorised, rateLimited, resetRateLimit } from "@/lib/guard";
import { fileBackend } from "@/lib/store/file";
import { supabaseBackend } from "@/lib/store/supabase";
import { loadDb, mutateDb, pickBackend, resetDb } from "@/lib/store";
import { visitorOf } from "@/lib/visitor";
import { JOURNEY } from "@/lib/types";

const NOW = Date.parse("2026-12-01T12:00:00Z");
const db = buildSeed(NOW);

describe("live and demo environments", () => {
  it("keeps the live workspace free of simulated and invented records", () => {
    const l = db.live;
    expect(l.missions.map((m) => m.company)).toEqual(["Fleet", "Onyx", "Mattermost"]);
    expect(l.missions.every((m) => m.basis === "observed")).toBe(true);
    expect(l.orgs).toEqual([]); expect(l.deals).toEqual([]); expect(l.weekly).toEqual([]);
    expect(l.experiments.every((e) => e.resultValue === null && e.status === "proposed")).toBe(true);
    expect(l.feedback.every((f) => f.basis !== "simulated" && f.basis !== "customer")).toBe(true);
    expect(JSON.stringify(l)).not.toContain('"basis":"simulated"');
    for (const m of l.missions) { expect(m.stakeholders.every((s) => s.name === "")).toBe(true); expect(m.unknowns.every((u) => u.answer === "")).toBe(true); expect(m.incidents[0].text).toMatch(/None verified/); }
  });
  it("puts no real company into the demo environment's simulated journey", () => {
    expect(db.demo.missions.map((m) => m.basis)).toEqual(["simulated"]);
    expect(db.demo.orgs.every((o) => o.basis === "simulated")).toBe(true);
    expect(JSON.stringify(db.demo.orgs) + JSON.stringify(db.demo.deals)).not.toMatch(/Fleet|Onyx|Mattermost/);
  });
  it("refuses simulated records in the live workspace", () => {
    expect(() => applyMutation(db, { type: "add", env: "live", collection: "orgs", item: { id: "x", basis: "simulated" } })).toThrow(/demo environment/);
  });
  it("reports four measures separately, with live showing nothing invented", () => {
    // A draft room is preparation: the live workspace has one draft room and zero active evaluations.
    expect(db.live.rooms.map((r) => r.status)).toEqual(["draft"]);
    expect(measures(db.live)).toEqual({ registrations: 0, evaluating: 0, retained: 0, paying: 0 });
    const d = measures(db.demo);
    expect(d).toEqual({ registrations: 5, evaluating: 1, retained: 3, paying: 2 });
    expect(Object.keys(d)).not.toContain("total");
  });
});

describe("missions rest on the verified dataset", () => {
  it("quotes figures that match the scanned repositories", () => {
    const fleet = PROSPECTS.find((p) => p.repo === "fleetdm/fleet")!, mm = PROSPECTS.find((p) => p.repo === "mattermost/mattermost-cloud-monitoring")!, onyx = PROSPECTS.find((p) => p.repo === "onyx-dot-app/onyx")!;
    const count = (id: string, t: string) => OBSERVED[id].resourceCounts.find(([k]) => k === t)?.[1];
    expect(count(fleet.id, "aws_ecs_service")).toBe(6);
    expect(fleet.awsFamilies.find(([f]) => f === "iam")![1]).toBe(46);
    expect(fleet.authors90d).toBe(170);
    expect(count(mm.id, "aws_eks_cluster")).toBe(3);
    expect(mm.providers.aws).toBe(1114);
    expect([onyx.tfCommits90d, onyx.tfAuthors90d]).toEqual([37, 7]);
    expect(OBSERVED[onyx.id].modules.some(([m]) => m.includes("eks"))).toBe(true);
    expect(PROSPECTS.filter((p) => p.tfCommits90d >= 5).length).toBe(14);
    expect(OBSERVED[fleet.id].workflows.find((w) => w.file.endsWith("dogfood-deploy.yml"))!.signals).toEqual(expect.arrayContaining(["terraform apply", "terraform plan"]));
    expect(OBSERVED[mm.id].workflows).toEqual([]);
  });
  it("links every observed statement and labels every guess", () => {
    for (const m of db.live.missions) {
      for (const e of [...m.environment, ...m.workflow]) if (e.basis === "observed" && !/No GitHub Actions/.test(e.text)) expect(e.url).toMatch(/^https:\/\/github\.com\//);
      expect(m.risks.every((r) => r.basis === "inferred")).toBe(true);
      expect(m.changes.every((c) => /^https:\/\/github\.com\/.+\/(pull|commit)\//.test(c.url))).toBe(true);
    }
  });
});

describe("reducer", () => {
  it("patches nested criteria and records an audit entry without mutating its input", () => {
    const room = db.live.rooms[0];
    const next = applyMutation(db, { type: "sub.patch", env: "live", collection: "rooms", id: room.id, list: "criteria", itemId: "t1", patch: { state: "passed" } }, "2026-12-02T00:00:00.000Z");
    expect(next.live.rooms[0].criteria.find((c) => c.id === "t1")!.state).toBe("passed");
    expect(db.live.rooms[0].criteria.find((c) => c.id === "t1")!.state).toBe("unverified");
    expect(next.audit[0]).toEqual({ at: "2026-12-02T00:00:00.000Z", env: "live", type: "sub.patch rooms", target: `${room.id}/criteria` });
    expect(next.demo).toBe(db.demo);
  });
  it("validates collections, lists, enums, ids, immutable fields and length", () => {
    const bad = (m: unknown) => expect(() => applyMutation(db, m as never)).toThrow(ValidationError);
    bad({ type: "add", env: "prod", collection: "missions", item: { id: "x" } });
    bad({ type: "add", env: "live", collection: "secrets", item: { id: "x" } });
    bad({ type: "add", env: "live", collection: "missions", item: {} });
    bad({ type: "add", env: "live", collection: "missions", item: { id: db.live.missions[0].id } });
    bad({ type: "patch", env: "live", collection: "missions", id: "nope", patch: {} });
    bad({ type: "patch", env: "live", collection: "missions", id: db.live.missions[0].id, patch: { status: "closed-won" } });
    bad({ type: "patch", env: "live", collection: "missions", id: db.live.missions[0].id, patch: { repo: "evil/other" } });
    bad({ type: "patch", env: "live", collection: "missions", id: db.live.missions[0].id, patch: { thesis: "x".repeat(6001) } });
    bad({ type: "sub.patch", env: "live", collection: "rooms", id: db.live.rooms[0].id, list: "criteria", itemId: "t1", patch: { state: "won" } });
    bad({ type: "sub.add", env: "live", collection: "rooms", id: db.live.rooms[0].id, list: "secrets", item: { id: "x" } });
    bad({ type: "sub.patch", env: "live", collection: "rooms", id: db.live.rooms[0].id, list: "criteria", itemId: "zz", patch: {} });
    bad({ type: "patch", env: "demo", collection: "deals", id: db.demo.deals[0].id, patch: { approval: "auto-approved" } });
  });
  it("adds, removes and caps the audit log", () => {
    let s = applyMutation(db, { type: "add", env: "live", collection: "decisions", item: { id: "dx", title: "t", status: "open" } });
    expect(s.live.decisions[0].id).toBe("dx");
    s = applyMutation(s, { type: "remove", env: "live", collection: "decisions", id: "dx" });
    expect(s.live.decisions.some((d) => d.id === "dx")).toBe(false);
    for (let i = 0; i < 450; i++) s = applyMutation(s, { type: "patch", env: "live", collection: "milestones", id: "p1", patch: { status: i % 2 ? "done" : "in progress" } });
    expect(s.audit).toHaveLength(400);
  });
});

describe("rules", () => {
  it("does not let a room pass by itself, and names the standing", () => {
    expect(roomSummary(db.live.rooms[0].criteria)).toMatchObject({ passed: 0, unverified: 8, verdict: "Undecided" });
    expect(roomSummary(db.demo.rooms[0].criteria)).toMatchObject({ passed: 5, failed: 1, blocked: 1, unverified: 1, verdict: "Not met" });
    expect(roomSummary([]).verdict).toBe("No criteria");
    expect(roomSummary([{ state: "passed" }]).verdict).toBe("Criteria met");
    expect(roomSummary([{ state: "passed" }, { state: "blocked" }]).verdict).toBe("Blocked");
  });
  it("gives no experiment recommendation without a concluded result and a sample", () => {
    const e = EXPERIMENTS[0];
    expect(experimentCall(e).call).toBe("No evidence yet");
    expect(experimentCall({ ...e, resultValue: 40, sample: 30, status: "running" }).call).toBe("No evidence yet");
    expect(experimentCall({ ...e, resultValue: 40, sample: null, status: "concluded" }).call).toBe("No evidence yet");
    expect(experimentCall({ ...e, resultValue: 40, sample: 4, status: "concluded" }).call).toBe("Modify");
    expect(experimentCall({ ...e, resultValue: 30, sample: 40, status: "concluded" }).call).toBe("Double down");
    expect(experimentCall({ ...e, resultValue: 16, sample: 40, status: "concluded" }).call).toBe("Modify");
    expect(experimentCall({ ...e, resultValue: 5, sample: 40, status: "concluded" }).call).toBe("Stop");
  });
  it("flags adoption friction with the rule that raised it", () => {
    const by = (id: string) => adoptionFlags(db.demo.orgs.find((o) => o.id === id)!, NOW).map((f) => f.rule);
    expect(by("sim-b")).toEqual([]);
    expect(by("sim-c")).toEqual(expect.arrayContaining(["Reviews in the last 30 days are less than half the 30 days before", "Fewer than half of connected repositories had a review in 30 days"]));
    expect(by("sim-d")).toEqual(["Installed more than 3 days ago with no useful review"]);
    expect(by("sim-e").some((r) => r.startsWith("Reviews in the last 30 days"))).toBe(true);
    expect(isRetained(db.demo.orgs.find((o) => o.id === "sim-b")!)).toBe(true);
    expect(isRetained(db.demo.orgs.find((o) => o.id === "sim-e")!)).toBe(false);
    expect(JOURNEY).toHaveLength(9);
  });
  it("does ROI arithmetic on inputs only", () => {
    expect(roi(ROI_BLANK)).toEqual({ incidentHours: 0, delayHours: 0, total: 0, addressable: 0 });
    expect(roi({ incidentsPerYear: 6, hoursPerIncident: 3, engineersPerIncident: 4, costPerHour: 110, delayedDeploysPerMonth: 5, hoursPerDelay: 2, shareAddressablePct: 30 })).toEqual({ incidentHours: 72, delayHours: 120, total: 21120, addressable: 6336 });
  });
});

describe("integration clinic", () => {
  it("covers every required area and all three classifications", () => {
    const areas = new Set(CASES.map((c) => c.area));
    for (const a of ["GitHub App installation", "Repository selection", "CLI setup", "CLI authentication", "API and SDK failures", "AWS read-only role", "Terraform and GitHub Actions", "Missing environment evidence", "Unsupported or partially supported workflows"]) expect(areas.has(a)).toBe(true);
    expect(new Set(CASES.map((c) => c.category))).toEqual(new Set(["Customer configuration", "Documented product limit", "Possible product defect"]));
  });
  it.each(CASES.map((c) => [c.id]))("%s: fails as documented, and the fixed setup retests clean", (id) => {
    const c = CASES.find((x) => x.id === id)!;
    const broken = Object.fromEntries(c.toggles.map((t) => [t.key, !t.fixed])), fixed = Object.fromEntries(c.toggles.map((t) => [t.key, t.fixed]));
    expect(c.run(broken).ok).toBe(false);
    expect(c.run(fixed).ok).toBe(true);
    expect(c.doc).toMatch(/^https:\/\/proofline\.sh\//);
    expect(JSON.stringify(c.run(broken)) + JSON.stringify(c.run(fixed))).not.toMatch(/plp_|ghp_|AKIA/);
    expect(issueDraft(c, c.run(broken))).toContain("Steps to reproduce");
  });
  it("uses the documented exit codes", () => {
    const run = (id: string) => { const c = CASES.find((x) => x.id === id)!; return c.run(Object.fromEntries(c.toggles.map((t) => [t.key, !t.fixed]))); };
    expect(run("ci-oidc").exit).toBe(1); expect(run("repo-selection").exit).toBe(4); expect(run("local-incomplete").exit).toBe(2);
    expect(run("local-incomplete").stdout).toContain("CODE_ASSESSMENT_UNAVAILABLE");
    expect(run("cli-scope").response).toContain('"status": 403');
    expect(CASES.find((c) => c.id === "aws-not-checked")!.category).toBe("Documented product limit");
  });
});

describe("generated documents", () => {
  const room = db.demo.rooms[0], mission = db.demo.missions[0], deal = db.demo.deals[0];
  it("separates demonstrated value from unresolved questions", () => {
    const r = evaluationReport(room, mission);
    const demo = r.slice(r.indexOf("## What was demonstrated"), r.indexOf("## What was not met"));
    const open = r.slice(r.indexOf("## Unresolved questions"), r.indexOf("## Open objections"));
    expect(demo).toContain("first review is recorded"); expect(demo).not.toContain("Checked for the dogfood");
    expect(open).toContain("Status: blocked"); expect(open).toContain("Status: unverified");
    expect(r).toContain("They are not findings from Proofline");
    expect(evaluationReport(db.live.rooms[0], db.live.missions[0])).toContain("Nothing has been demonstrated yet.");
  });
  it("marks an unapproved proposal as a draft and uses published prices", () => {
    const p = proposal(deal, mission, room);
    expect(p).toContain("DRAFT. Not approved by the founder");
    expect(p).toContain("Team: 650 USD a month, billed annually");
    expect(p).toContain("subscriptions are not active yet");
    expect(p).toContain("not a guarantee of savings");
    expect(proposal({ ...deal, approval: "approved" }, mission, room)).toContain("Founder approval: recorded.");
    expect(PRICES).toMatchObject({ starter: { monthly: 150, annual: 125 }, team: { monthly: 750, annual: 650 }, business: { monthly: 2500, annual: 2300 } });
  });
  it("drafts an engineering issue with its evidence and linked pull request", () => {
    const c = { ...db.live.clusters.find((x) => x.id === "c-ci")!, prUrl: "https://example.test/pull/1" };
    const items = db.live.feedback.filter((f) => f.cluster === c.id);
    const issue = engineeringIssue(c, items);
    expect(issue).toContain("https://example.test/pull/1"); expect(issue).toContain(`**Evidence:** ${items.length} item`);
  });
});

describe("content integrity", () => {
  it("covers every thesis field for every segment, with reasons", () => {
    expect(SEGMENTS).toHaveLength(4);
    for (const s of SEGMENTS) { expect(s.fields.map((f) => f.key)).toEqual(["problems", "review", "cloud", "triggers", "champion", "buyer", "security", "alternatives", "fit", "disq", "evalc", "commercial", "evidence", "experiments"]); expect(s.why.length).toBeGreaterThan(80); for (const f of s.fields) { expect(f.items.length).toBeGreaterThan(0); for (const e of f.items) if (e.basis === "documented") expect(e.url).toMatch(/^https:\/\/proofline\.sh\//); } }
    expect(new Set(EXPERIMENTS.map((e) => e.type)).size).toBe(10);
  });
  it("has a 30, 60 and 90 day plan with valid dependencies and no revenue promise", () => {
    expect([30, 60, 90].map((p) => MILESTONES.filter((m) => m.phase === p).length)).toEqual([8, 7, 6]);
    const ids = new Set(MILESTONES.map((m) => m.id));
    for (const m of MILESTONES) { for (const d of m.dependsOn) expect(ids.has(d)).toBe(true); expect(m.gate.length).toBeGreaterThan(10); expect(`${m.outcome} ${m.measure}`).not.toMatch(/\$\s?\d|\d+\s?(k|K)\b ARR|paying customers by/); }
  });
  it("maps every job description line to a route that exists, and every source is https", () => {
    const routes = ["/", "/missions", "/rooms", "/desk", "/adoption", "/loop", "/lab", "/clinic", "/trust", "/thesis", "/founder"];
    expect(REQUIREMENTS.length).toBeGreaterThanOrEqual(20);
    for (const r of REQUIREMENTS) { expect(routes).toContain(r.route); expect(r.test.length).toBeGreaterThan(15); }
    expect(new Set(SOURCES.map((s) => s.url)).size).toBe(SOURCES.length);
    for (const s of SOURCES) expect(s.url).toMatch(/^https:\/\//);
    const ids = new Set(TRUST_NODES.map((n) => n.id));
    for (const [a, b] of TRUST_EDGES) { expect(ids.has(a)).toBe(true); expect(ids.has(b)).toBe(true); }
    for (const n of TRUST_NODES) expect(n.url).toMatch(/^https:\/\/proofline\.sh\//);
    expect(TOUR).toHaveLength(7);
  });
});

describe("access boundary, rate limit and storage", () => {
  it("is open without a key and closed with one", () => {
    const req = (h: Record<string, string>) => new Request("http://x/api/state", { headers: h });
    expect(authorised(req({}), { NODE_ENV: "test" } as NodeJS.ProcessEnv)).toBe(true);
    const env = { NODE_ENV: "test", REVENG_ACCESS_KEY: "k1" } as NodeJS.ProcessEnv;
    expect(authorised(req({}), env)).toBe(false);
    expect(authorised(req({ "x-access-key": "wrong" }), env)).toBe(false);
    expect(authorised(req({ "x-access-key": "k1" }), env)).toBe(true);
    expect(authorised(req({ cookie: "a=b; reveng_key=k1" }), env)).toBe(true);
  });
  it("limits writes per client per minute and recovers", () => {
    resetRateLimit();
    for (let i = 0; i < 90; i++) expect(rateLimited("c", 1000 + i)).toBe(0);
    expect(rateLimited("c", 1100)).toBeGreaterThan(0);
    expect(rateLimited("other", 1100)).toBe(0);
    expect(rateLimited("c", 62_000)).toBe(0);
  });
  it("persists through the file backend, serialises concurrent writes and ignores old versions", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "reveng-"));
    const V = "a".repeat(32), b = fileBackend(V, dir);
    const first = await loadDb(V, b);
    expect(await b.read()).toBeNull(); // reading alone stores nothing
    const id = first.live.missions[0].id;
    await Promise.all(["one", "two", "three"].map((t, i) => mutateDb(V, { type: "sub.add", env: "live", collection: "missions", id, list: "log", item: { id: `l${i}`, at: "2026-12-01T00:00:00Z", text: t } }, b)));
    const again = await loadDb(V, fileBackend(V, dir));
    expect(again.live.missions[0].log.map((l) => l.text).sort()).toEqual(["one", "three", "two"]);
    expect(again.audit).toHaveLength(3);
    await expect(mutateDb(V, { type: "patch", env: "live", collection: "missions", id: "nope", patch: {} }, b)).rejects.toThrow(ValidationError);
    await fs.writeFile(path.join(dir, `${V}.json`), JSON.stringify({ version: 1 }));
    expect((await loadDb(V, fileBackend(V, dir))).version).toBe(5);
  });
  it("keeps every visitor in a separate document and resets only the caller's", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "reveng-"));
    const A = "a".repeat(32), B = "b".repeat(32);
    const id = (await loadDb(A, fileBackend(A, dir))).live.missions[0].id;
    await mutateDb(A, { type: "sub.add", env: "live", collection: "missions", id, list: "log", item: { id: "x", at: "2026-12-01T00:00:00Z", text: "zq-visitor-a" } }, fileBackend(A, dir));
    expect(JSON.stringify(await loadDb(B, fileBackend(B, dir)))).not.toContain("zq-visitor-a");
    await mutateDb(B, { type: "remove", env: "demo", collection: "comparisons", id: "cmp-sim" }, fileBackend(B, dir));
    await resetDb(B, "all", fileBackend(B, dir));
    expect(JSON.stringify(await loadDb(A, fileBackend(A, dir)))).toContain("zq-visitor-a");
    // demo-only reset restores the demo workspace and keeps live work
    await mutateDb(A, { type: "remove", env: "demo", collection: "comparisons", id: "cmp-sim" }, fileBackend(A, dir));
    const after = await resetDb(A, "demo", fileBackend(A, dir));
    expect(after.demo.comparisons).toHaveLength(1); expect(JSON.stringify(after.live)).toContain("zq-visitor-a");
    for (const bad of ["main", "../etc/passwd", "A".repeat(32), "a".repeat(31), ""]) expect(() => pickBackend(bad)).toThrow("Unknown visitor");
  });
  it("issues an unguessable httpOnly visitor cookie and ignores malformed ones", () => {
    const fresh = visitorOf(new Request("https://x.test/api/state"));
    expect(fresh.id).toMatch(/^[a-f0-9]{32}$/);
    expect(fresh.setCookie).toMatch(/^reveng_vid=[a-f0-9]{32}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/);
    expect(visitorOf(new Request("https://x.test/", { headers: { cookie: `a=1; reveng_vid=${"c".repeat(32)}` } }))).toEqual({ id: "c".repeat(32), setCookie: null });
    const forged = visitorOf(new Request("https://x.test/", { headers: { cookie: "reveng_vid=main" } }));
    expect(forged.id).not.toBe("main"); expect(forged.setCookie).not.toBeNull();
    expect(visitorOf(new Request("https://x.test/")).id).not.toBe(fresh.id);
  });
  it("selects Supabase only with both variables, and reads and writes only the caller's row (mocked fetch)", async () => {
    const V = "d".repeat(32);
    expect(pickBackend(V, { NODE_ENV: "test" } as NodeJS.ProcessEnv).name).toBe("local file");
    expect(pickBackend(V, { NODE_ENV: "test", SUPABASE_URL: "https://x.supabase.co" } as NodeJS.ProcessEnv).name).toBe("local file");
    expect(pickBackend(V, { NODE_ENV: "test", SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" } as NodeJS.ProcessEnv)).toMatchObject({ name: "supabase", durable: true });
    const calls: string[] = []; const bodies: string[] = [];
    const f = (async (url: string, init?: RequestInit) => { calls.push(`${init?.method ?? "GET"} ${url}`); if (init?.body) bodies.push(String(init.body)); return init?.method === "POST" ? new Response(null, { status: 201 }) : new Response(JSON.stringify([{ doc: { version: 2 } }])); }) as unknown as typeof fetch;
    const s = supabaseBackend("https://x.supabase.co/", "k", V, f);
    expect(await s.read()).toEqual({ version: 2 }); await s.write({ version: 2 } as never);
    expect(calls).toEqual([`GET https://x.supabase.co/rest/v1/reveng_state?id=eq.v_${V}&select=doc`, "POST https://x.supabase.co/rest/v1/reveng_state"]);
    expect(JSON.parse(bodies[0]).id).toBe(`v_${V}`);
    const down = supabaseBackend("https://x.supabase.co", "secret-key", V, (async () => new Response("no", { status: 500 })) as unknown as typeof fetch);
    await expect(down.read()).rejects.toThrow(/^Storage read failed \(500\)$/); // the key never reaches an error message
  });
});

describe("review fixes: evaluation counting, readiness, contribution wording", () => {
  const db = buildSeed();
  it("counts an evaluation only when a room is marked active, and moves with the status", () => {
    const id = db.live.rooms[0].id;
    const active = applyMutation(db, { type: "patch", env: "live", collection: "rooms", id, patch: { status: "active" } });
    expect(measures(active.live).evaluating).toBe(1);
    const decided = applyMutation(active, { type: "patch", env: "live", collection: "rooms", id, patch: { status: "decided" } });
    expect(measures(decided.live).evaluating).toBe(0);
    expect(() => applyMutation(db, { type: "patch", env: "live", collection: "rooms", id, patch: { status: "won" } })).toThrow();
    expect(db.demo.rooms[0].status).toBe("active");
  });
  it("scores buying readiness from four visible parts and flags a failed or blocked criterion", () => {
    const live = readiness(db.live.rooms[0]), demo = readiness(db.demo.rooms[0]);
    expect(live.parts).toHaveLength(4);
    expect(live.score).toBeGreaterThanOrEqual(0); expect(live.score).toBeLessThanOrEqual(100);
    expect(live.parts[0].value).toBe(0); expect(live.capped).toBe(false);
    expect(demo.capped).toBe(true);
    expect(readiness({ criteria: [{ state: "passed" }], decisionOwner: "A person", blockers: [], objections: [] }).score).toBe(100);
    expect(readiness({ criteria: [], decisionOwner: "", blockers: [], objections: [] }).score).toBe(50);
  });
  it("carries no attribution of pull request #75 anywhere", () => {
    const text = JSON.stringify(db) + JSON.stringify(REQUIREMENTS) + JSON.stringify(SOURCES) + JSON.stringify(TOUR);
    expect(text).not.toMatch(/#75|pull\/75|harshadbhere|my (submitted )?pull request|my PR/i);
    expect(JSON.stringify(REQUIREMENTS.find((r) => r.id === "T2"))).not.toMatch(/TypeScript SDK/);
  });
  it("verifies the published prices and dataset counts the interface states", () => {
    expect(PRICES.starter).toMatchObject({ monthly: 150, annual: 125 });
    expect(PRICES.team).toMatchObject({ monthly: 750, annual: 650 });
    expect(PRICES.business).toMatchObject({ monthly: 2500, annual: 2300 });
    expect(PROSPECTS).toHaveLength(26);
    expect(CASES).toHaveLength(11);
    expect(MILESTONES).toHaveLength(21);
    expect(SCENARIOS).toHaveLength(5);
    expect(POSITIONING.every((p) => p.marks.length === EVIDENCE_KINDS.length && p.url.startsWith("https://proofline.sh/"))).toBe(true);
    expect(POSITIONING.filter((p) => p.self).map((p) => p.marks[4])).toEqual([0, 1]);
  });
});
