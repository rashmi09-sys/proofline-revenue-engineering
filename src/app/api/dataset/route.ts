import { PROSPECTS } from "@/lib/prospects";
import { KIND_LABEL, changeUrl, scoreProspect, tier } from "@/lib/scoring";

const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function GET() {
  const head = ["company", "website", "segment", "repository", "repository_url_at_commit", "repository_type", "fit_score", "tier", "terraform_files", "aws_resources_declared", "google_resources", "azure_resources", "terraform_commits_since_2026_08_31", "terraform_authors", "all_commits", "all_authors", "ci_workflows_with_terraform", "top_aws_resource_families", "most_recent_terraform_change", "most_recent_change_url", "observed_on"];
  const rows = PROSPECTS.map((p) => {
    const s = scoreProspect(p).total;
    const c = p.recentTfChanges[0];
    return [p.company, p.website, p.segment, p.repo, `${p.repoUrl}/tree/${p.headSha}`, KIND_LABEL[p.repoKind], s, tier(s), p.tfFiles, p.providers.aws ?? 0, p.providers.google ?? 0, p.providers.azurerm ?? 0, p.tfCommits90d, p.tfAuthors90d, p.commits90d, p.authors90d, p.workflowsTerraform, p.awsFamilies.slice(0, 6).map(([f, n]) => `${f}:${n}`).join(" "), c?.subject ?? "", c ? changeUrl(p, c) : "", p.observedAt].map(esc).join(",");
  });
  return new Response([head.join(","), ...rows].join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="proofline-prospects-verified.csv"' },
  });
}
