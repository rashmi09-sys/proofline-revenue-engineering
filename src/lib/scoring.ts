import type { Prospect, RepoKind } from "./types";

export interface ScorePart {
  key: string;
  label: string;
  points: number;
  max: number;
  basis: string;
}

const KIND_POINTS: Record<RepoKind, number> = {
  "own-infra": 20,
  "platform-modules": 15,
  "reference-arch": 9,
  "deploy-module": 9,
  "test-infra": 7,
  examples: 4,
};

export const KIND_LABEL: Record<RepoKind, string> = {
  "own-infra": "Own infrastructure",
  "platform-modules": "Platform team modules",
  "reference-arch": "Reference architecture",
  "deploy-module": "Customer deployment module",
  "test-infra": "Test infrastructure",
  examples: "Examples and templates",
};

/** Resource families that map to failure types Proofline documents on its site. */
export const RELEVANT_FAMILIES: Record<string, string> = {
  iam: "permissions",
  security: "network",
  vpc: "network",
  route: "network",
  subnet: "network",
  lb: "network",
  ecs: "capacity",
  eks: "capacity",
  appautoscaling: "capacity",
  autoscaling: "capacity",
  db: "database",
  rds: "database",
  secretsmanager: "secrets",
  ssm: "secrets",
  kms: "secrets",
};

function band(value: number, steps: [number, number][]): number {
  let pts = 0;
  for (const [threshold, p] of steps) if (value >= threshold) pts = p;
  return pts;
}

export function scoreProspect(p: Prospect): { total: number; parts: ScorePart[] } {
  const aws = p.providers.aws ?? 0;
  const areas = new Set(
    p.awsFamilies.filter(([f]) => RELEVANT_FAMILIES[f]).map(([f]) => RELEVANT_FAMILIES[f])
  );
  const parts: ScorePart[] = [
    {
      key: "aws",
      label: "AWS Terraform footprint",
      max: 25,
      points: band(aws, [[1, 6], [20, 12], [50, 18], [150, 22], [400, 25]]),
      basis: `${aws} aws_ resources declared across ${p.tfFiles} Terraform files`,
    },
    {
      key: "velocity",
      label: "Infrastructure change velocity",
      max: 25,
      points: band(p.tfCommits90d, [[1, 6], [5, 12], [15, 19], [30, 25]]),
      basis: `${p.tfCommits90d} commits touched Terraform since ${p.windowSince}`,
    },
    {
      key: "contributors",
      label: "People changing infrastructure",
      max: 10,
      points: band(p.tfAuthors90d, [[1, 2], [3, 6], [6, 10]]),
      basis: `${p.tfAuthors90d} distinct authors on those commits`,
    },
    {
      key: "coverage",
      label: "Overlap with documented failure types",
      max: 15,
      points: Math.min(15, areas.size * 3),
      basis: areas.size
        ? `Resources in ${[...areas].join(", ")}`
        : "No directly declared aws_ resources in the relevant families",
    },
    {
      key: "ci",
      label: "Terraform in GitHub Actions",
      max: 5,
      points: p.workflowsTerraform > 0 ? 5 : 0,
      basis: `${p.workflowsTerraform} of ${p.workflows} workflow files mention Terraform or OpenTofu`,
    },
    {
      key: "kind",
      label: "What the repository is",
      max: 20,
      points: KIND_POINTS[p.repoKind],
      basis: KIND_LABEL[p.repoKind],
    },
  ];
  return { total: parts.reduce((s, x) => s + x.points, 0), parts };
}

export function tier(score: number): "A" | "B" | "C" {
  return score >= 65 ? "A" : score >= 40 ? "B" : "C";
}

export interface Hypothesis {
  area: string;
  failureType: string;
  text: string;
  basis: string;
  sourcePath?: string;
}

const AREA_COPY: Record<string, { failureType: string; text: string }> = {
  permissions: {
    failureType: "Permission errors",
    text: "IAM is the kind of change a reviewer cannot check from the diff alone: whether a role still has what a running service needs depends on what is deployed.",
  },
  network: {
    failureType: "Network outages",
    text: "Security group, route and load balancer edits can cut a path between services that the diff does not show is in use.",
  },
  capacity: {
    failureType: "Capacity overruns",
    text: "Scaling changes interact with limits elsewhere, such as database connections, which is the example Proofline itself publishes.",
  },
  database: {
    failureType: "Breaking migrations and schema conflicts",
    text: "Database resources are managed here, so engine, parameter and storage changes ship through the same review as code.",
  },
  secrets: {
    failureType: "Missing secrets",
    text: "Secrets and parameters are declared in Terraform, so a renamed or removed entry can stop a service at start.",
  },
};

export function painHypotheses(p: Prospect): Hypothesis[] {
  const byArea = new Map<string, { count: number; fam: string }>();
  for (const [fam, n] of p.awsFamilies) {
    const area = RELEVANT_FAMILIES[fam];
    if (!area) continue;
    const cur = byArea.get(area);
    if (!cur) byArea.set(area, { count: n, fam });
    else cur.count += n;
  }
  return [...byArea.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .map(([area, v]) => ({
      area,
      failureType: AREA_COPY[area].failureType,
      text: AREA_COPY[area].text,
      basis: `${v.count} aws_${v.fam}* and related resources declared`,
      sourcePath: p.awsExampleFile[v.fam],
    }));
}

export function recommendedPlan(p: Prospect): { plan: "starter" | "team" | "business"; why: string } {
  if (p.repoKind === "own-infra" && p.tfAuthors90d >= 6)
    return {
      plan: "team",
      why: "Several people change production infrastructure, so alarm investigations in Slack (Team plan) are likely to matter once change checks are in use.",
    };
  return {
    plan: "starter",
    why: "Unlimited checked pull requests and deploy verification cover a first team; move up when a second team or Slack investigations are needed.",
  };
}

export function blobUrl(p: Prospect, path: string): string {
  return `${p.repoUrl}/blob/${p.headSha}/${path}`;
}
export function changeUrl(p: Prospect, c: { sha: string; pr: number | null }): string {
  return c.pr ? `${p.repoUrl}/pull/${c.pr}` : `${p.repoUrl}/commit/${c.sha}`;
}
