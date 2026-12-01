/**
 * Authorised Proofline integration (read-only).
 *
 * Paths come from the public OpenAPI document in github.com/prooflinedev/cli
 * (openapi.public.json). Auth is a Proofline scoped bearer token for one organisation.
 * This build had no token, so this adapter is covered by a mocked unit test only and
 * every screen falls back to the local demonstration adapter. It never requests a
 * review, scan or rerun: those spend the customer's credits and need their consent.
 */
export interface ProoflineConfig {
  baseUrl: string;
  orgId: string;
  token: string;
}

export function prooflineConfig(env: NodeJS.ProcessEnv = process.env): ProoflineConfig | null {
  const { PROOFLINE_TOKEN: token, PROOFLINE_ORGANIZATION_ID: orgId } = env;
  if (!token || !orgId) return null;
  return { token, orgId, baseUrl: env.PROOFLINE_API_URL ?? "https://proofline.sh" };
}

export async function listPullRequestReviewRuns(
  cfg: ProoflineConfig,
  repositoryName: string,
  pullRequest: number,
  fetchImpl: typeof fetch = fetch
): Promise<unknown> {
  const url = `${cfg.baseUrl}/api/v1/organizations/${encodeURIComponent(cfg.orgId)}/reviews/pr/${encodeURIComponent(repositoryName)}/${pullRequest}`;
  const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${cfg.token}`, Accept: "application/json" }, cache: "no-store" });
  if (!res.ok) throw new Error(`Proofline API answered ${res.status}`);
  return res.json();
}
