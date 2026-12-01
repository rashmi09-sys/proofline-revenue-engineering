import { describe, expect, it, vi } from "vitest";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { GitHubError, INFRA_FILE, fetchLiveChanges, inspectRepo, parseRepo } from "@/lib/github";
import { fileBackend } from "@/lib/store/file";
import { supabaseBackend } from "@/lib/store/supabase";
import { loadDb, mutateDb, pickBackend } from "@/lib/store";
import { listPullRequestReviewRuns, prooflineConfig } from "@/lib/proofline";
import { rewriteWithLlm } from "@/lib/llm";
import { FIXTURE_REPO } from "@/lib/fixture";

const json = (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" }, ...init });

describe("GitHub client", () => {
  it("parses repository inputs", () => {
    expect(parseRepo("https://github.com/fleetdm/fleet/pull/1")).toBe("fleetdm/fleet");
    expect(parseRepo("github.com/e2b-dev/infra.git")).toBe("e2b-dev/infra");
    expect(parseRepo(" coder/coder ")).toBe("coder/coder");
    expect(parseRepo("not a repo")).toBeNull();
    expect(parseRepo("https://gitlab.com/a/b")).toBeNull();
  });
  it("recognises infrastructure files", () => {
    for (const f of ["infra/api.tf", "main.tofu", ".github/workflows/deploy.yml", "services/api/Dockerfile", "db/migrations/001.sql", "charts/app/values.yaml"]) expect(INFRA_FILE.test(f)).toBe(true);
    for (const f of ["src/index.ts", "README.md", "docs/guide.md"]) expect(INFRA_FILE.test(f)).toBe(false);
  });
  it("keeps only pull requests that touch infrastructure", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/pulls?")) return json([{ number: 2, title: "Scale api", html_url: "https://github.com/o/r/pull/2", updated_at: "2026-11-02T00:00:00Z", merged_at: "2026-11-03T00:00:00Z", state: "closed" }, { number: 1, title: "Docs", html_url: "https://github.com/o/r/pull/1", updated_at: "2026-11-01T00:00:00Z", merged_at: null, state: "open" }]);
      if (u.includes("/pulls/2/files")) return json([{ filename: "infra/api.tf", status: "modified", patch: "@@ -1 +1 @@\n-  desired_count = 6\n+  desired_count = 12" }, { filename: "README.md", status: "modified", patch: "x" }]);
      return json([{ filename: "README.md", status: "modified", patch: "x" }]);
    }) as unknown as typeof fetch;
    const changes = await fetchLiveChanges("o/r", "tok", fetchImpl);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ ref: "#2", date: "2026-11-03T00:00:00Z", files: ["infra/api.tf"] });
    expect(changes[0].patch).toContain("diff --git a/infra/api.tf b/infra/api.tf");
    const headers = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].headers;
    expect(headers.Authorization).toBe("Bearer tok");
  });
  it("reports the reset time on a rate limit and falls back to the recorded snapshot", async () => {
    const limited = (async () => new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1795970211" } })) as unknown as typeof fetch;
    await expect(fetchLiveChanges("o/r", undefined, limited)).rejects.toMatchObject({ kind: "rate_limit", resetAt: new Date(1795970211000).toISOString() });
    const r = await inspectRepo("fleetdm/fleet", { demoMode: false, fetchImpl: limited });
    expect(r.source).toBe("recorded-snapshot");
    expect(r.notice).toMatch(/rate limit/i);
    expect(r.changes.length).toBeGreaterThan(0);
    await expect(inspectRepo("someone/unknown", { demoMode: false, fetchImpl: limited })).rejects.toBeInstanceOf(GitHubError);
  });
  it("does not mask a missing repository with a snapshot, and recovers from network failure", async () => {
    const missing = (async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    await expect(inspectRepo("fleetdm/fleet", { demoMode: false, fetchImpl: missing })).rejects.toMatchObject({ kind: "not_found" });
    const down = (async () => { throw new Error("ECONNRESET"); }) as unknown as typeof fetch;
    expect((await inspectRepo("fleetdm/fleet", { demoMode: false, fetchImpl: down })).source).toBe("recorded-snapshot");
  });
  it("serves the fixture and demo mode without any network call", async () => {
    const never = vi.fn() as unknown as typeof fetch;
    expect((await inspectRepo(FIXTURE_REPO, { demoMode: false, fetchImpl: never })).source).toBe("controlled-fixture");
    expect((await inspectRepo("https://github.com/onyx-dot-app/onyx", { demoMode: true, fetchImpl: never })).source).toBe("recorded-snapshot");
    await expect(inspectRepo("someone/unknown", { demoMode: true, fetchImpl: never })).rejects.toThrow(/Demo mode/);
    await expect(inspectRepo("???", { demoMode: true, fetchImpl: never })).rejects.toThrow(/owner\/name/);
    expect(never).not.toHaveBeenCalled();
  });
});

describe("storage", () => {
  it("seeds, persists and reloads through the file backend", async () => {
    const file = path.join(await fs.mkdtemp(path.join(os.tmpdir(), "revos-")), "db.json");
    const backend = fileBackend(file);
    expect(await backend.read()).toBeNull();
    const db = await loadDb(backend);
    const id = db.deals[0].id;
    await Promise.all([mutateDb({ type: "deal.note", id, text: "first", by: "t" }, backend), mutateDb({ type: "deal.note", id, text: "second", by: "t" }, backend)]);
    const again = await loadDb(fileBackend(file));
    expect(again.deals[0].activities.map((a) => a.text)).toEqual(expect.arrayContaining(["first", "second"]));
    expect(again.seededAt).toBe(db.seededAt);
    await expect(mutateDb({ type: "deal.note", id: "missing", text: "x", by: "t" }, backend)).rejects.toThrow(/Unknown deal/);
    expect((await loadDb(backend)).deals[0].activities).toHaveLength(again.deals[0].activities.length);
  });
  it("chooses Supabase only when both variables are set", () => {
    expect(pickBackend({ NODE_ENV: "test" } as NodeJS.ProcessEnv).name).toBe("local file");
    expect(pickBackend({ NODE_ENV: "test", SUPABASE_URL: "https://x.supabase.co" } as NodeJS.ProcessEnv).name).toBe("local file");
    expect(pickBackend({ NODE_ENV: "test", SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" } as NodeJS.ProcessEnv).name).toBe("supabase");
  });
  it("reads and upserts one row through PostgREST (mocked)", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const f = (async (url: string, init?: RequestInit) => { calls.push({ url, init }); return init?.method === "POST" ? new Response(null, { status: 201 }) : json([{ doc: { version: 1 } }]); }) as unknown as typeof fetch;
    const b = supabaseBackend("https://x.supabase.co/", "key", f);
    expect(await b.read()).toEqual({ version: 1 });
    await b.write({ version: 1 } as never);
    expect(calls[0].url).toBe("https://x.supabase.co/rest/v1/revos_state?id=eq.main&select=doc");
    expect((calls[1].init!.headers as Record<string, string>).Prefer).toContain("merge-duplicates");
    const failing = supabaseBackend("https://x.supabase.co", "key", (async () => new Response("no", { status: 401 })) as unknown as typeof fetch);
    await expect(failing.read()).rejects.toThrow(/401/);
  });
});

describe("optional integrations (mocked: no credentials were available)", () => {
  it("stays off without a Proofline token and calls the documented path with one", async () => {
    expect(prooflineConfig({ NODE_ENV: "test" } as NodeJS.ProcessEnv)).toBeNull();
    const cfg = prooflineConfig({ NODE_ENV: "test", PROOFLINE_TOKEN: "t", PROOFLINE_ORGANIZATION_ID: "org-1" } as NodeJS.ProcessEnv)!;
    const f = vi.fn(async () => json({ items: [] })) as unknown as typeof fetch;
    await listPullRequestReviewRuns(cfg, "fleet", 7, f);
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("https://proofline.sh/api/v1/organizations/org-1/reviews/pr/fleet/7");
    expect(init.method).toBeUndefined();
    expect(init.headers.Authorization).toBe("Bearer t");
  });
  it("skips the LLM without a key and parses subject and body with one", async () => {
    const never = vi.fn() as unknown as typeof fetch;
    expect(await rewriteWithLlm({ subject: "s", body: "b" }, [], { NODE_ENV: "test" } as NodeJS.ProcessEnv, never)).toBeNull();
    expect(never).not.toHaveBeenCalled();
    const f = (async () => json({ content: [{ type: "text", text: "Subject: New subject\n\nNew body" }] })) as unknown as typeof fetch;
    expect(await rewriteWithLlm({ subject: "s", body: "b" }, [], { NODE_ENV: "test", ANTHROPIC_API_KEY: "k" } as NodeJS.ProcessEnv, f)).toEqual({ subject: "New subject", body: "New body" });
  });
});
