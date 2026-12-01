import { describe, expect, it } from "vitest";
import { ScanError, fit, missionFromScan, missionIdFor, parseRepo, parseTerraform, parseWorkflow, scanRepo } from "@/lib/scan";
import { applyMutation } from "@/lib/reducer";
import { STAGES, headline, stageOf } from "@/lib/intel";
import { buildSeed } from "@/lib/seed";

/** A fake GitHub: enough of the REST API and raw file host to exercise the scanner offline. */
function github(files: Record<string, string>, opts: { private?: boolean; truncated?: boolean; status?: number; message?: string; commits?: number } = {}) {
  const calls: string[] = [];
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const f = (async (url: string, init?: RequestInit) => {
    calls.push(url);
    if (init?.method && init.method !== "GET") throw new Error("the scanner must only read");
    if (opts.status) return json({ message: opts.message ?? "" }, opts.status);
    if (url.startsWith("https://raw.githubusercontent.com/acme/shop/abc1234/")) { const p = decodeURIComponent(url.split("/abc1234/")[1]); return p in files ? new Response(files[p]) : new Response("", { status: 404 }); }
    const path = url.replace("https://api.github.com", "");
    if (path === "/repos/acme/shop") return json({ full_name: "acme/shop", default_branch: "main", description: "The shop", homepage: "https://acme.example", private: Boolean(opts.private), owner: { login: "acme" } });
    if (path === "/repos/acme/shop/commits?per_page=1") return json([{ sha: "abc1234def" .slice(0, 7) }]);
    if (path.startsWith("/repos/acme/shop/git/trees/")) return json({ truncated: Boolean(opts.truncated), tree: Object.keys(files).map((p) => ({ path: p, type: "blob" })) });
    if (path === "/users/acme") return json({ name: "Acme Shop Ltd", blog: "" });
    if (path.includes("/commits?since=") && path.includes("&path=")) return json([{ sha: "c1", commit: { message: "Scale api to 8 tasks (#12)\n\nbody", author: { date: "2026-11-20T10:00:00Z" } } }]);
    if (path.includes("/commits?since=")) return json(Array.from({ length: opts.commits ?? 3 }, (_, i) => ({ commit: { author: { name: `dev${i % 2}` } } })));
    if (path === "/repos/acme/shop/commits/c1") return json({ files: [{ filename: "infra/ecs/api.tf", patch: "@@ -1 +1 @@\n-  desired_count = 4\n+  desired_count = 8" }, { filename: "README.md", patch: "+x" }] });
    return json({ message: "Not Found" }, 404);
  }) as unknown as typeof fetch;
  return { f, calls };
}
const ECS = {
  "infra/ecs/api.tf": 'resource "aws_ecs_service" "api" {\n  desired_count = 8\n}\nresource "aws_ecs_task_definition" "api" {}\nresource "aws_iam_role" "task" {}\nresource "aws_secretsmanager_secret" "db" {}\nmodule "vpc" {\n  source = "terraform-aws-modules/vpc/aws"\n}',
  "infra/ecs/db.tf": 'resource "aws_db_instance" "orders" {}\nresource "aws_security_group" "db" {}\nresource "aws_lb" "public" {}\nresource "aws_appautoscaling_target" "api" {}',
  ".github/workflows/deploy.yml": "name: Deploy production\non:\n  push:\n    branches: [main]\npermissions:\n  id-token: write\njobs:\n  apply:\n    steps:\n      - uses: aws-actions/configure-aws-credentials@v4\n      - run: terraform plan\n      - run: terraform apply -auto-approve",
  ".github/workflows/ci.yml": "name: CI\non: [pull_request]\njobs:\n  t:\n    steps:\n      - uses: docker/build-push-action@v6",
  "src/index.ts": "export {}",
};
const NOW = new Date("2026-12-01T00:00:00Z");

describe("automatic repository scan", () => {
  it("accepts owner/name and github.com addresses, and nothing else", () => {
    expect(parseRepo("acme/shop")).toBe("acme/shop");
    expect(parseRepo(" https://github.com/acme/shop.git/ ")).toBe("acme/shop");
    expect(parseRepo("https://github.com/acme/shop/tree/main/infra?x=1")).toBe("acme/shop");
    for (const bad of ["", "acme", "acme/sh op", "../etc/passwd", "acme/shop;rm"]) expect(() => parseRepo(bad)).toThrow(ScanError);
    expect(missionIdFor("Acme/Shop.js")).toBe("acme-shop-js");
  });
  it("parses Terraform resources, modules and workflow signals", () => {
    const tf = parseTerraform("a.tf", ECS["infra/ecs/api.tf"]);
    expect(tf.resources.map((r) => r.type)).toEqual(["aws_ecs_service", "aws_ecs_task_definition", "aws_iam_role", "aws_secretsmanager_secret"]);
    expect(tf.modules).toEqual(["terraform-aws-modules/vpc/aws"]);
    const wf = parseWorkflow(".github/workflows/deploy.yml", ECS[".github/workflows/deploy.yml"]);
    expect(wf).toMatchObject({ name: "Deploy production", triggers: ["push"] });
    expect(wf.signals).toEqual(expect.arrayContaining(["terraform apply", "terraform plan", "id-token: write", "aws-actions/configure-aws-credentials"]));
    expect(parseWorkflow("ci.yml", ECS[".github/workflows/ci.yml"]).signals).toEqual(["docker/build-push-action"]);
  });
  it("reads a repository and counts exactly what is there", async () => {
    const { f, calls } = github(ECS);
    const s = await scanRepo("https://github.com/acme/shop", f, "", NOW);
    expect(s).toMatchObject({ repo: "acme/shop", company: "Acme Shop Ltd", headSha: "abc1234", tfFiles: 2, tfRead: 2, workflows: 2, commits90d: "3", authors90d: 2, tfCommits90d: 1, source: "live" });
    expect(s.applies).toEqual([{ file: ".github/workflows/deploy.yml", name: "Deploy production" }]);
    expect(Object.fromEntries(s.families)).toMatchObject({ ecs: 2, iam: 1, secretsmanager: 1, db: 1, security: 1, lb: 1, appautoscaling: 1 });
    expect(s.changes).toEqual([expect.objectContaining({ title: "Scale api to 8 tasks (#12)", url: "https://github.com/acme/shop/pull/12", file: "infra/ecs/api.tf" })]);
    expect(s.limits).toEqual([]);
    expect(calls.filter((c) => c.startsWith("https://api.github.com")).length).toBeLessThanOrEqual(9);
    expect(calls.every((c) => c.startsWith("https://api.github.com/") || c.startsWith("https://raw.githubusercontent.com/acme/shop/abc1234/"))).toBe(true);
  });
  it("builds a mission whose every statement is observed with a link, inferred by a rule, documented or proposed", async () => {
    const m = missionFromScan(await scanRepo("acme/shop", github(ECS).f, "", NOW));
    expect(m).toMatchObject({ id: "acme-shop", company: "Acme Shop Ltd", basis: "observed", status: "researching", segment: "ecs-terraform" });
    expect(m.thesis).toMatch(/^Documented path\. 2 ECS resources and 1 workflow that apply Terraform/);
    const all = [...m.environment, ...m.workflow, ...m.risks, ...m.useCase, ...m.incidents, ...m.tools, ...m.adoptionRisks];
    expect(all.every((e) => ["observed", "inferred", "documented", "proposed"].includes(e.basis))).toBe(true);
    expect([...m.environment, ...m.workflow].filter((e) => e.url).every((e) => e.url!.startsWith("https://github.com/acme/shop"))).toBe(true);
    expect(m.environment[0].url).toBe("https://github.com/acme/shop/tree/abc1234");
    expect(m.risks.length).toBeGreaterThanOrEqual(3);
    expect(m.risks.every((r) => r.basis === "inferred" && r.text.includes("no failure is known"))).toBe(true);
    expect(m.incidents[0].text).toMatch(/None verified/);
    expect(m.stakeholders.every((s) => s.name === "" && s.sourceUrl === "")).toBe(true);
    expect(m.unknowns.every((u) => u.answer === "")).toBe(true);
    expect(JSON.stringify(m)).not.toMatch(/simulated/);
    const db = applyMutation(buildSeed(), { type: "add", env: "live", collection: "missions", item: m as unknown as Record<string, unknown> });
    expect(db.live.missions[0].id).toBe("acme-shop");
  });
  it("classifies by rule: EKS is held, a repository without Terraform is code review only", async () => {
    const eks = await scanRepo("acme/shop", github({ "k8s/main.tf": 'resource "aws_eks_cluster" "c" {}\nresource "aws_eks_node_group" "n" {}\nresource "aws_autoscaling_group" "a" {}' }).f, "", NOW);
    expect(fit(eks)).toMatchObject({ label: "EKS: not read today", tone: "risk", segment: "k8s-gcp" });
    expect(missionFromScan(eks).nextAction).toMatch(/^Hold/);
    const plain = await scanRepo("acme/shop", github({ "src/app.py": "print(1)" }).f, "", NOW);
    expect(fit(plain).label).toBe("Code review only");
    const pm = missionFromScan(plain);
    expect(pm.risks).toEqual([]); expect(pm.segment).toBe("");
    const noApply = await scanRepo("acme/shop", github({ "infra/ecs/api.tf": ECS["infra/ecs/api.tf"] }).f, "", NOW);
    expect(fit(noApply).label).toBe("ECS, apply not seen");
  });
  it("states its own limits instead of guessing", async () => {
    const many: Record<string, string> = {}; for (let i = 0; i < 415; i++) many[`infra/m${i}/main.tf`] = 'resource "aws_s3_bucket" "b" {}';
    const s = await scanRepo("acme/shop", github(many, { truncated: true, commits: 100 }).f, "", NOW);
    expect(s.tfFiles).toBe(415); expect(s.tfRead).toBe(400); expect(s.commits90d).toBe("100+");
    expect(s.limits.join(" ")).toMatch(/Read 400 of 415 Terraform files/);
    expect(s.limits.join(" ")).toMatch(/truncated/);
    expect(missionFromScan(s).environment.some((e) => e.text.startsWith("Limit of this scan"))).toBe(true);
  });
  it("refuses private, missing and rate-limited repositories with a plain reason", async () => {
    await expect(scanRepo("acme/shop", github(ECS, { private: true }).f, "", NOW)).rejects.toThrow(/Only public repositories/);
    await expect(scanRepo("acme/shop", github(ECS, { status: 404 }).f, "", NOW)).rejects.toThrow(/no public repository/);
    await expect(scanRepo("acme/shop", github(ECS, { status: 403, message: "API rate limit exceeded" }).f, "", NOW)).rejects.toThrow(/rate limit/);
    await expect(scanRepo("acme/shop", github(ECS, { status: 403, message: "blocked" }).f, "", NOW)).rejects.toThrow(/refused to serve/);
  });
  it("gives every seeded mission a stored scan, and none to the simulated account", () => {
    const db = buildSeed();
    expect(db.live.missions.every((m) => m.scan?.source === "dataset" && m.scan.tfFiles > 0)).toBe(true);
    expect(db.demo.missions.find((m) => m.id === "sim-orders")!.scan).toBeUndefined();
    expect(db.live.missions.map((m) => fit(m.scan!).label)).toEqual(["Documented path", "EKS: not read today", "EKS: not read today"]);
  });
});

describe("pipeline stage is derived from recorded facts, never set by hand", () => {
  const db = buildSeed();
  const stage = (ws: typeof db.live, id: string) => stageOf(ws.missions.find((m) => m.id === id)!, ws);
  it("places the live accounts where the evidence puts them: a draft evaluation moves nothing", () => {
    expect(stage(db.live, "fleetdm-fleet")).toBe("Qualified");
    expect(db.live.rooms[0].status).toBe("draft");
    expect(db.live.missions.filter((m) => m.id !== "fleetdm-fleet").map((m) => stageOf(m, db.live))).toEqual(["Research", "Research"]);
  });
  it("advances only when something real is recorded", () => {
    const id = "fleetdm-fleet";
    const talked = applyMutation(db, { type: "sub.add", env: "live", collection: "missions", id, list: "log", item: { id: "l1", at: "2026-12-01T00:00:00Z", text: "Spoke to their platform lead" } });
    expect(stage(talked.live, id)).toBe("Engaged");
    const active = applyMutation(talked, { type: "patch", env: "live", collection: "rooms", id: db.live.rooms[0].id, patch: { status: "active" } });
    expect(stage(active.live, id)).toBe("Evaluating");
    expect(STAGES).toEqual(["Research", "Qualified", "Engaged", "Evaluating", "Commercial decision", "Adopted"]);
  });
  it("puts the simulated account at the stage its simulated deal has reached, and gives every card one signal", () => {
    const sim = db.demo.missions.find((m) => m.id === "sim-orders")!;
    expect(["Commercial decision", "Adopted"]).toContain(stageOf(sim, db.demo));
    expect(headline(db.live.missions[0]).label).toMatch(/^ECS · \d+$/);
    expect(headline(sim).label).toBe("Simulated");
  });
});
