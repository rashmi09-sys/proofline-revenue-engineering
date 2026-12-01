import type { InspectedChange } from "./types";
import { prospectById, PROSPECTS } from "./prospects";
import { changeUrl } from "./scoring";
import { FIXTURE_CHANGES, FIXTURE_REPO } from "./fixture";

export const INFRA_FILE = /(\.tf$|\.tofu$|\.tfvars$|^\.github\/workflows\/|(^|\/)Dockerfile|(^|\/)(helm|charts|k8s|kubernetes|deploy|deployment|infra|infrastructure|terraform)\/|migrations?\/|serverless\.ya?ml$|cdk\.json$)/i;

export class GitHubError extends Error {
  constructor(
    message: string,
    public kind: "rate_limit" | "not_found" | "network" | "http",
    public resetAt?: string
  ) {
    super(message);
  }
}

export function parseRepo(input: string): string | null {
  const s = input.trim().replace(/\.git$/, "").replace(/\/+$/, "");
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/.*)?$/) ?? s.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

async function gh<T>(path: string, token: string | undefined, fetchImpl: typeof fetch): Promise<T> {
  let res: Response;
  try {
    res = await fetchImpl(`https://api.github.com${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "revenue-os-demo",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  } catch (e) {
    throw new GitHubError(`Could not reach GitHub: ${(e as Error).message}`, "network");
  }
  if (res.ok) return (await res.json()) as T;
  const remaining = res.headers.get("x-ratelimit-remaining");
  const reset = res.headers.get("x-ratelimit-reset");
  const retryAfter = res.headers.get("retry-after");
  if (res.status === 429 || (res.status === 403 && (remaining === "0" || retryAfter))) {
    const resetAt = reset
      ? new Date(Number(reset) * 1000).toISOString()
      : retryAfter
        ? new Date(Date.now() + Number(retryAfter) * 1000).toISOString()
        : undefined;
    throw new GitHubError("GitHub rate limit reached", "rate_limit", resetAt);
  }
  if (res.status === 404) throw new GitHubError("Repository not found, or it is private", "not_found");
  throw new GitHubError(`GitHub answered ${res.status}`, "http");
}

interface Pull { number: number; title: string; html_url: string; updated_at: string; merged_at: string | null; state: string }
interface PullFile { filename: string; patch?: string; status: string }

export async function fetchLiveChanges(repo: string, token?: string, fetchImpl: typeof fetch = fetch, maxPulls = 8): Promise<InspectedChange[]> {
  const pulls = await gh<Pull[]>(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=30`, token, fetchImpl);
  const out: InspectedChange[] = [];
  for (const pr of pulls) {
    if (out.length >= maxPulls) break;
    const files = await gh<PullFile[]>(`/repos/${repo}/pulls/${pr.number}/files?per_page=100`, token, fetchImpl);
    const infra = files.filter((f) => INFRA_FILE.test(f.filename));
    if (!infra.length) continue;
    out.push({
      ref: `#${pr.number}`,
      title: pr.title,
      url: pr.html_url,
      date: pr.merged_at ?? pr.updated_at,
      files: infra.map((f) => f.filename),
      patch: infra
        .map((f) => `diff --git a/${f.filename} b/${f.filename}\n${(f.patch ?? "").split("\n").slice(0, 80).join("\n")}`)
        .join("\n"),
    });
  }
  return out;
}

export function snapshotChanges(repo: string): { changes: InspectedChange[]; observedAt: string } | null {
  const p = PROSPECTS.find((x) => x.repo.toLowerCase() === repo.toLowerCase());
  if (!p) return null;
  return {
    observedAt: p.observedAt,
    changes: p.recentTfChanges.map((c) => ({
      ref: c.pr ? `#${c.pr}` : c.sha.slice(0, 7),
      title: c.subject,
      url: changeUrl(p, c),
      date: c.date,
      files: c.tfFiles,
      patch: c.patch,
    })),
  };
}

export interface InspectResult {
  repo: string;
  source: "github-live" | "recorded-snapshot" | "controlled-fixture";
  changes: InspectedChange[];
  notice?: string;
  observedAt?: string;
}

/** Order: controlled fixture, demo mode snapshot, live API, snapshot fallback on failure. */
export async function inspectRepo(
  input: string,
  opts: { demoMode: boolean; token?: string; fetchImpl?: typeof fetch }
): Promise<InspectResult> {
  if (input.trim() === FIXTURE_REPO) return { repo: FIXTURE_REPO, source: "controlled-fixture", changes: FIXTURE_CHANGES };
  const repo = parseRepo(input);
  if (!repo) throw new GitHubError("Enter a GitHub repository as owner/name or a github.com URL", "http");
  const snap = snapshotChanges(repo);
  if (opts.demoMode) {
    if (snap) return { repo, source: "recorded-snapshot", changes: snap.changes, observedAt: snap.observedAt, notice: "Demo mode: showing the recorded snapshot. Turn demo mode off to query GitHub." };
    throw new GitHubError("Demo mode is on and there is no recorded snapshot for this repository. Turn demo mode off to query GitHub.", "http");
  }
  try {
    const changes = await fetchLiveChanges(repo, opts.token, opts.fetchImpl ?? fetch);
    return { repo, source: "github-live", changes };
  } catch (e) {
    if (e instanceof GitHubError && e.kind !== "not_found" && snap) {
      const when = e.resetAt ? ` Limit resets at ${e.resetAt}.` : "";
      return { repo, source: "recorded-snapshot", changes: snap.changes, observedAt: snap.observedAt, notice: `${e.message}.${when} Showing the recorded snapshot instead.` };
    }
    throw e;
  }
}

export { prospectById };
