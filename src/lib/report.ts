import type { Evaluation } from "./types";
import { ADAPTER_LABEL, impactEstimate, readinessScore } from "./adapter";

const SOURCE: Record<Evaluation["source"], string> = {
  "github-live": "GitHub API, read live",
  "recorded-snapshot": "Recorded snapshot of the public repository",
  "controlled-fixture": "Controlled demonstration repository (synthetic)",
};

export function evaluationReport(e: Evaluation, accountName: string): string {
  const imp = impactEstimate(e.impact);
  const lines: string[] = [];
  lines.push(`# Evaluation plan: ${accountName}`, "");
  lines.push(`Repository: ${e.repo}`, `Change source: ${SOURCE[e.source]}`, `Prepared: ${e.createdAt.slice(0, 10)}`, "");
  lines.push("## What this document is", "");
  lines.push("A proposal for a two-week evaluation of Proofline on one repository and one deployment path. The questions below come from reading a diff. They are not Proofline findings. Proofline findings cite recorded facts from your environment, which only exist once you connect it.", "");
  if (e.change) {
    lines.push("## The change we would start from", "", `${e.change.ref} ${e.change.title}`.trim());
    if (e.change.url) lines.push(e.change.url);
    lines.push("", `Files: ${e.change.files.join(", ")}`, "");
  }
  lines.push("## Questions this change raises", "");
  if (!e.findings.length) lines.push("None from the diff alone.", "");
  for (const f of e.findings) {
    lines.push(`### ${f.failureType} (${f.file})`, "", f.hypothesis, "", "Lines that prompt the question:", "", "```diff", ...f.evidence, "```", "", `What a review against the environment would check: ${f.toVerify}`, "");
  }
  lines.push("## Success criteria", "");
  for (const c of e.criteria) lines.push(`- [${c.met ? "x" : " "}] ${c.text}`);
  lines.push("", "## What a prevented failure is worth, on your numbers", "");
  lines.push(`At ${e.impact.deploysPerWeek} deploys a week and a ${e.impact.failureRatePct}% failure rate, that is about ${Math.round(imp.failuresPerYear)} failed deploys a year. At ${e.impact.hoursPerIncident} hours each and ${e.impact.costPerHour} USD an hour, about ${Math.round(imp.cost).toLocaleString("en-US")} USD a year. These inputs are yours to correct; the arithmetic is all this section claims.`, "");
  lines.push("## What Proofline needs and does not do", "");
  lines.push("- The GitHub App on the repository. For environment-aware findings, a read-only role in the AWS accounts and regions you select.", "- It never merges a change or alters infrastructure. Reviews are advisory unless an administrator sets a gate.", "- No findings is not a pass. Missing evidence is reported as incomplete.", "");
  lines.push(`Conversion readiness: ${readinessScore(e)}%`, "", `_${ADAPTER_LABEL}_`);
  return lines.join("\n");
}
