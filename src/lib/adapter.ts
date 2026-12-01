import type { Finding } from "./types";

/**
 * LOCAL DEMONSTRATION ADAPTER
 *
 * This is not Proofline and does not reproduce its analysis. It pattern-matches
 * lines of a Terraform diff and turns them into questions worth putting to a real
 * Proofline evaluation. Proofline's documented change check cites recorded
 * infrastructure facts; this adapter has no access to any environment, so every
 * output is a hypothesis.
 */
interface Rule {
  category: string;
  failureType: string;
  pattern: RegExp;
  hypothesis: string;
  toVerify: string;
}

export const RULES: Rule[] = [
  {
    category: "capacity",
    failureType: "Capacity overruns",
    pattern: /\b(desired_count|desired_size|min_size|max_size|min_capacity|max_capacity|instance_count|desired_capacity|scaling_config|cpu|memory)\b/,
    hypothesis: "This change alters how many tasks or nodes run. More instances can exhaust a shared limit before they become healthy.",
    toVerify: "Connection and quota limits of the services these instances call, as recorded for the target environment.",
  },
  {
    category: "permissions",
    failureType: "Permission errors",
    pattern: /(aws_iam_|"Action"|actions\s*=|\bpolicy\b|assume_role|"Effect"|iam:|sts:)/,
    hypothesis: "This change edits IAM. A removed or narrowed permission fails only when the code path that needs it runs.",
    toVerify: "Which running services use this role and which actions they have called recently.",
  },
  {
    category: "network",
    failureType: "Network outages",
    pattern: /(aws_security_group|cidr_blocks|ingress|egress|aws_route|aws_subnet|aws_vpc_endpoint|aws_lb|listener|target_group|nacl|vpc_endpoint)/,
    hypothesis: "This change edits network reachability. A path that is in use may no longer be allowed.",
    toVerify: "Which services currently reach each other across the rules and routes this change touches.",
  },
  {
    category: "database",
    failureType: "Breaking migrations and schema conflicts",
    pattern: /(aws_db_|aws_rds_|engine_version|parameter_group|allocated_storage|deletion_protection|opensearch|elasticache|max_connections|instance_class)/,
    hypothesis: "This change edits a data store. Version, parameter and class changes can restart the instance or lower a limit clients rely on.",
    toVerify: "Current engine version, parameters and client connection counts for this instance.",
  },
  {
    category: "secrets",
    failureType: "Missing secrets",
    pattern: /(secretsmanager|aws_ssm_parameter|aws_kms|secret_arn|:secret:|secrets\s*=|valueFrom|kms_key)/,
    hypothesis: "This change edits secrets or keys. A service that reads a renamed or removed entry fails at start.",
    toVerify: "Which task definitions and functions read these secrets, and whether their roles can decrypt them.",
  },
  {
    category: "dependencies",
    failureType: "Broken dependencies",
    pattern: /(^\s*[+-]\s*(version|source)\s*=|required_version|required_providers|\bref=)/,
    hypothesis: "This change moves a provider or module version. Upgrades can change defaults that were never written down in this repository.",
    toVerify: "The plan for each environment that consumes this module, compared with what is deployed.",
  },
  {
    category: "deployment config",
    failureType: "Deployment configuration",
    pattern: /(container_definitions|task_definition|image\s*=|health_check|deployment_minimum|lifecycle|ignore_changes|user_data|launch_template)/,
    hypothesis: "This change edits how a service is rolled out or kept healthy.",
    toVerify: "The health checks and rollout settings in effect for this service today.",
  },
];

export const ADAPTER_LABEL =
  "Local demonstration adapter: pattern matching over the diff. Not Proofline output.";

export function analysePatch(patch: string): Finding[] {
  const findings = new Map<string, Finding>();
  let file = "";
  for (const raw of patch.split("\n")) {
    if (raw.startsWith("diff --git")) {
      const m = raw.match(/ b\/(.+)$/);
      file = m ? m[1] : "";
      continue;
    }
    if (!(raw.startsWith("+") || raw.startsWith("-")) || raw.startsWith("+++") || raw.startsWith("---")) continue;
    const body = raw.slice(1).trim();
    if (!body || body.startsWith("#") || body.startsWith("//")) continue;
    for (const rule of RULES) {
      if (!rule.pattern.test(raw)) continue;
      const key = `${rule.category}|${file}`;
      const f = findings.get(key);
      if (f) {
        if (f.evidence.length < 4) f.evidence.push(raw.slice(0, 160));
      } else {
        findings.set(key, {
          id: key,
          category: rule.category,
          failureType: rule.failureType,
          file,
          evidence: [raw.slice(0, 160)],
          hypothesis: rule.hypothesis,
          toVerify: rule.toVerify,
        });
      }
      break;
    }
  }
  return [...findings.values()];
}

export function defaultCriteria(findings: Finding[]): { id: string; text: string; met: boolean }[] {
  const cats = [...new Set(findings.map((f) => f.category))];
  const base = [
    "Representative repository and deployment path agreed with the technical champion",
    "GitHub App installed on the chosen repository and a first review recorded on a real pull request",
    "Target AWS environment connected read-only, and environment checks served for it",
    "Customer reviewers judge the findings on at least 10 merged pull requests: correct, useful, or noise",
    "Access requirements and data flow reviewed with whoever owns security sign-off",
    "A named buyer has seen the result and the price",
  ];
  const specific = cats.slice(0, 3).map(
    (c) => `At least one ${c} change reviewed against the environment, with the cited facts checked by the customer`
  );
  return [...base.slice(0, 3), ...specific, ...base.slice(3)].map((text, i) => ({
    id: `c${i + 1}`,
    text,
    met: false,
  }));
}

export function impactEstimate(i: {
  deploysPerWeek: number;
  failureRatePct: number;
  hoursPerIncident: number;
  costPerHour: number;
}) {
  const failuresPerYear = i.deploysPerWeek * 52 * (i.failureRatePct / 100);
  const hours = failuresPerYear * i.hoursPerIncident;
  return { failuresPerYear, hours, cost: hours * i.costPerHour };
}

export function readinessScore(e: {
  criteria: { met: boolean }[];
  readiness: Record<string, boolean>;
}): number {
  const crit = e.criteria.length ? e.criteria.filter((c) => c.met).length / e.criteria.length : 0;
  const flags = Object.values(e.readiness);
  const r = flags.length ? flags.filter(Boolean).length / flags.length : 0;
  return Math.round((crit * 0.6 + r * 0.4) * 100);
}
