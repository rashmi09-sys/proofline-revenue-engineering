import type { Basis, Mission, MissionScan } from "./types";
import type { Db } from "./types";
import type { ScanStep } from "./scan";

/** Client helper: run the repository scan and report each step as the server reads real data. */
export async function runScan(repo: string, onStep: (s: ScanStep) => void): Promise<{ id: string; db: Db; existing: boolean }> {
  const res = await fetch("/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo, stream: true }) });
  if (!res.ok || !res.body) { const j = await res.json().catch(() => ({})); throw new Error(j.error ?? `Server answered ${res.status}`); }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = "", done: { id: string; db: Db; existing: boolean } | null = null;
  for (;;) {
    const { value, done: end } = await reader.read();
    buf += dec.decode(value ?? new Uint8Array(), { stream: !end });
    const lines = buf.split("\n"); buf = lines.pop() ?? "";
    for (const l of lines) { if (!l.trim()) continue; const m = JSON.parse(l); if (m.step) onStep(m.step); else if (m.error) throw new Error(m.error); else if (m.done) done = m.done; }
    if (end) break;
  }
  if (!done) throw new Error("The scan ended without a result.");
  return done;
}

const SERVICE: Record<string, string> = { ecs: "ECS", eks: "EKS", lambda: "Lambda", rds: "Aurora", db: "RDS", elasticache: "ElastiCache", opensearch: "OpenSearch", dynamodb: "DynamoDB", s3: "S3", lb: "Load balancers", cloudfront: "CloudFront", sqs: "SQS", sns: "SNS", kms: "KMS", secretsmanager: "Secrets Manager", iam: "IAM", route53: "Route 53", wafv2: "WAF", efs: "EFS", cloudwatch: "CloudWatch" };
/** The stack as far as the repository shows it. Every entry is something that was read, not guessed. */
export function stack(m: Mission): string[] {
  const s = m.scan; if (!s) return [];
  const out: string[] = [];
  if (s.tfFiles) out.push("Terraform");
  if (s.workflows) out.push("GitHub Actions");
  for (const [f] of s.families) if (SERVICE[f] && !["iam", "kms", "cloudwatch", "route53"].includes(f)) out.push(SERVICE[f]);
  for (const [c] of s.otherClouds ?? []) out.push(c === "google" ? "Google Cloud" : "Azure");
  const flow = m.workflow.map((e) => e.text).join(" ");
  if (/container images|docker/i.test(flow)) out.push("Docker");
  if (/kubectl|helm/i.test(flow)) out.push("Helm / kubectl");
  if (/OIDC/i.test(flow)) out.push("OIDC to AWS");
  return [...new Set(out)].slice(0, 12);
}

export interface Signal { label: string; state: "yes" | "no" | "unknown"; basis: Basis; detail: string }
/** Qualification signals. Observations are separated from what has not been researched and from assumptions. */
export function signals(m: Mission): Signal[] {
  const s = m.scan;
  const fam = (f: string) => s?.families.find(([k]) => k === f)?.[1] ?? 0;
  const out: Signal[] = [];
  if (s) {
    out.push({ label: "Runs on AWS ECS", state: fam("ecs") ? "yes" : "no", basis: "observed", detail: fam("ecs") ? `${fam("ecs")} ECS resources declared` : "No ECS resources in the files read" });
    out.push({ label: "Terraform applied from GitHub Actions", state: s.applies.length ? "yes" : "no", basis: "observed", detail: s.applies.length ? s.applies.map((a) => a.file.split("/").pop()).slice(0, 3).join(", ") : "No workflow here runs terraform apply" });
    out.push({ label: "Infrastructure is changing", state: s.tfCommits90d > 0 ? "yes" : "no", basis: "observed", detail: `${s.tfCommits90d} infrastructure commits in 90 days` });
    if (fam("eks")) out.push({ label: "Kubernetes runtime (EKS)", state: "yes", basis: "observed", detail: "Cluster workloads are not read by Proofline today" });
  }
  out.push({ label: "20–150 engineers", state: "unknown", basis: "inferred", detail: "Not researched. Proofline's stated range; headcount was not looked up" });
  out.push({ label: "A deploy has failed recently", state: "unknown", basis: "inferred", detail: "Not researched. No incident is verified" });
  const ai = m.assumptions.find((a) => /AI reviewer/i.test(a.text));
  out.push({ label: "No AI reviewer they are happy with", state: ai?.status === "confirmed" ? "yes" : ai?.status === "refuted" ? "no" : "unknown", basis: ai && ai.status !== "unvalidated" ? "customer" : "inferred", detail: ai?.status === "unvalidated" || !ai ? "An assumption. Untested until someone is asked" : ai.note || `Marked ${ai.status}` });
  return out;
}

/**
 * A first-contact draft built only from what was read in the repository. It names no person, makes no claim
 * about the company beyond the cited observation, and is never sent from this application.
 */
export function outreachDraft(m: Mission): { subject: string; body: string } {
  const s = m.scan, sha = m.headSha.slice(0, 7);
  const apply = s?.applies[0];
  const change = m.changes[0];
  const seen = apply ? `${apply.file.split("/").pop()} applies Terraform from GitHub Actions` : s && s.tfFiles ? `${s.tfFiles} Terraform files, with the apply step not visible in the repository` : "application code, with no infrastructure definitions in this repository";
  const subject = change ? `${m.repo}: "${change.title.slice(0, 48)}"` : `A question about how ${m.repo} ships`;
  const body = [
    `Hi [name — not researched],`,
    ``,
    `I read ${m.repo} at ${sha || "its current head"}. What I could see: ${seen}${change ? `, and a recent infrastructure change, "${change.title.slice(0, 90)}"` : ""}.`,
    ``,
    `I work on Proofline, which reviews a pull request at the exact commit. Plainly: for a new workspace today that is code review; checking a change against the running AWS environment is not open yet, so I am not going to pitch you that.`,
    ``,
    `One question, if you have a minute: ${m.unknowns[1]?.question ?? m.unknowns[0]?.question ?? "what reviews infrastructure changes for you today?"}`,
    ``,
    `[your name]`,
  ].join("\n");
  return { subject, body };
}
