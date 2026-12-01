export type Provenance = "observed" | "simulated" | "target" | "inferred";

export const STAGES = [
  "discovered",
  "qualified",
  "outreach_ready",
  "discovery",
  "technical_evaluation",
  "commercial_negotiation",
  "closed_won",
  "activated",
  "expansion",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  discovered: "Discovered",
  qualified: "Qualified",
  outreach_ready: "Outreach ready",
  discovery: "Discovery",
  technical_evaluation: "Technical evaluation",
  commercial_negotiation: "Commercial negotiation",
  closed_won: "Closed won",
  activated: "Activated",
  expansion: "Expansion",
};

export type RepoKind =
  | "own-infra"
  | "platform-modules"
  | "deploy-module"
  | "reference-arch"
  | "test-infra"
  | "examples";

export interface TfChange {
  sha: string;
  date: string;
  subject: string;
  pr: number | null;
  tfFiles: string[];
  patch: string;
  additions: number;
  deletions: number;
}

export interface Prospect {
  id: string;
  company: string;
  website: string;
  segment: string;
  repo: string;
  repoUrl: string;
  repoKind: RepoKind;
  repoSummary: string;
  headSha: string;
  lastCommit: string;
  observedAt: string;
  windowSince: string;
  tfFiles: number;
  tfDirs: [string, number][];
  providers: Record<string, number>;
  awsFamilies: [string, number][];
  awsExampleFile: Record<string, string>;
  workflows: number;
  workflowsTerraform: number;
  workflowsAws: number;
  otherIac: Record<string, number>;
  commits90d: number;
  authors90d: number;
  tfCommits90d: number;
  tfAuthors90d: number;
  recentTfChanges: TfChange[];
}

export type PlanId = "byok" | "starter" | "team" | "business";

export interface Activity {
  id: string;
  at: string;
  kind: "note" | "stage" | "meeting" | "outreach" | "evaluation" | "system";
  text: string;
  by: string;
}

export interface Contact {
  id: string;
  name: string;
  role: string;
  committeeRole: "champion" | "economic buyer" | "technical evaluator" | "security reviewer";
  sourceUrl: string;
  verified: boolean;
}

export interface Deal {
  id: string;
  accountId: string;
  name: string;
  provenance: "observed" | "simulated";
  stage: Stage;
  stageSince: string;
  owner: string;
  plan: PlanId;
  nextAction: string;
  nextActionDue: string | null;
  notes: string;
  contacts: Contact[];
  activities: Activity[];
  lostReason?: string;
}

export interface Criterion {
  id: string;
  text: string;
  met: boolean;
}

export interface Finding {
  id: string;
  category: string;
  failureType: string;
  file: string;
  evidence: string[];
  hypothesis: string;
  toVerify: string;
}

export interface InspectedChange {
  ref: string;
  title: string;
  url: string;
  date: string;
  files: string[];
  patch: string;
}

export interface Evaluation {
  id: string;
  accountId: string | null;
  repo: string;
  source: "github-live" | "recorded-snapshot" | "controlled-fixture";
  adapter: "local-demo" | "proofline-api";
  createdAt: string;
  change: InspectedChange | null;
  findings: Finding[];
  criteria: Criterion[];
  impact: { deploysPerWeek: number; failureRatePct: number; hoursPerIncident: number; costPerHour: number };
  status: "planned" | "running" | "review" | "converted" | "stalled";
  readiness: { champion: boolean; envConnected: boolean; buyerBriefed: boolean; pricingShared: boolean };
}

export interface Draft {
  id: string;
  accountId: string;
  kind: OutreachKind;
  role: string;
  subject: string;
  body: string;
  status: "draft" | "pending_approval" | "approved" | "rejected";
  generator: "template" | "llm";
  updatedAt: string;
}

export const OUTREACH_KINDS = [
  "founder_email",
  "cto_email",
  "platform_email",
  "linkedin",
  "discovery_agenda",
  "evaluation_invite",
  "follow_up",
] as const;
export type OutreachKind = (typeof OUTREACH_KINDS)[number];
export const OUTREACH_LABEL: Record<OutreachKind, string> = {
  founder_email: "Founder-to-founder email",
  cto_email: "CTO email",
  platform_email: "Head of Platform email",
  linkedin: "LinkedIn message",
  discovery_agenda: "Discovery call agenda",
  evaluation_invite: "Technical evaluation invitation",
  follow_up: "Follow-up",
};

export interface Customer {
  id: string;
  name: string;
  provenance: "simulated";
  plan: PlanId;
  signedAt: string;
  renewalAt: string;
  installAt: string | null;
  firstReviewAt: string | null;
  reposSelected: number;
  reposWithReviews: number;
  reviews30d: number;
  findings30d: number;
  findingsResolved30d: number;
  environmentsChecked: number;
  onboarding: Record<string, boolean>;
  successCriteria: Criterion[];
  feedback: { id: string; at: string; text: string; kind: "objection" | "request" | "praise" | "blocker" }[];
  expansion: string;
}

export interface Milestone {
  id: string;
  phase: 1 | 2 | 3 | 4;
  title: string;
  metric: string;
  target: number | null;
  current: number;
  targetSource: "jd" | "proposed";
  owner: string;
  status: "not_started" | "in_progress" | "done" | "blocked";
  dependsOn: string[];
  outcome: string;
  jdEvidence: string;
}

export interface Db {
  version: number;
  seededAt: string;
  deals: Deal[];
  evaluations: Evaluation[];
  drafts: Draft[];
  customers: Customer[];
  milestones: Milestone[];
}
