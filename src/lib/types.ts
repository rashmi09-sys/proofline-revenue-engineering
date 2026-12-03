import type { Comparison } from "./compare";
export type { Comparison };
export type Basis = "documented" | "observed" | "customer" | "inferred" | "proposed" | "simulated";
export const BASIS_LABEL: Record<Basis, string> = {
  documented: "Documented", observed: "Observed", customer: "Customer-stated", inferred: "Inferred", proposed: "Proposed", simulated: "Simulated",
};
export const BASIS_HELP: Record<Basis, string> = {
  documented: "Stated on a Proofline page, with the page linked and the date it was read",
  observed: "Read from a public repository at a recorded commit",
  customer: "Told to us by the customer. Empty until a conversation happens",
  inferred: "A hypothesis drawn from evidence. To be tested",
  proposed: "My proposal. Not a Proofline position; needs founder validation where marked",
  simulated: "Invented for the demo environment or produced by a local simulator",
};
export interface Ev { text: string; basis: Basis; url?: string }
export type EnvId = "live" | "demo";

export const PERSONAS = ["Staff engineer", "Platform engineer", "CTO", "VP Engineering", "Security reviewer"] as const;
export type Persona = (typeof PERSONAS)[number];

/** What an automatic or dataset scan read from the repository, kept on the mission so the topology can be drawn. */
export interface MissionScan { source: "live" | "dataset"; scannedAt: string; tfFiles: number; tfRead: number; workflows: number; applies: { file: string; name: string }[]; tfCommits90d: number; commits90d: string; resourceCounts: [string, number][]; families: [string, number][]; otherClouds?: [string, number][]; resources: { type: string; name: string; file: string }[]; limits: string[] }
export const MISSION_STATUS = ["researching", "discovery", "evaluating", "deciding", "adopted", "parked"] as const;
export interface Mission {
  id: string; company: string; website: string; repo: string; repoUrl: string; headSha: string; basis: "observed" | "simulated";
  status: (typeof MISSION_STATUS)[number]; segment: string; thesis: string;
  environment: Ev[]; workflow: Ev[]; changes: { title: string; url: string; date: string; file: string; families: string[] }[];
  incidents: Ev[]; risks: Ev[]; tools: Ev[];
  unknowns: { id: string; question: string; answer: string }[];
  stakeholders: { id: string; persona: Persona; cares: string; name: string; sourceUrl: string }[];
  questions: { id: string; persona: Persona; text: string; asked: boolean }[];
  useCase: Ev[];
  assumptions: { id: string; text: string; status: "unvalidated" | "confirmed" | "refuted"; note: string }[];
  decisionCriteria: string[]; adoptionRisks: Ev[];
  nextAction: string; nextDue: string; nextEvidence: string;
  log: { id: string; at: string; text: string }[];
  scan?: MissionScan;
}

export const CRITERION_STATES = ["unverified", "passed", "failed", "blocked"] as const;
export type CriterionState = (typeof CRITERION_STATES)[number];
export const ROOM_STATUS = ["draft", "active", "decided"] as const;
export interface Room {
  id: string; missionId: string; status: (typeof ROOM_STATUS)[number]; problem: string; repo: string; path: string; scope: string; participants: string; timeline: string; decisionOwner: string; nextSteps: string;
  criteria: { id: string; group: "technical" | "security" | "business"; text: string; state: CriterionState; note: string }[];
  evidence: { id: string; at: string; text: string; basis: Basis }[];
  objections: { id: string; text: string; answer: string }[];
  blockers: { id: string; text: string; caseId: string; resolved: boolean }[];
}

export interface LabRun { id: string; scenarioId: string; variant: "head" | "fix"; at: string; outcome: string; findings: string[]; engine?: string }
export interface CaseState { id: string; setup: Record<string, boolean>; runs: { id: string; at: string; exit: number; ok: boolean }[]; status: "open" | "resolved" | "escalated" }

export interface Roi { incidentsPerYear: number; hoursPerIncident: number; engineersPerIncident: number; costPerHour: number; delayedDeploysPerMonth: number; hoursPerDelay: number; shareAddressablePct: number }
export const DEAL_STAGES = ["no case yet", "business case", "proposal", "negotiation", "won", "lost"] as const;
export type Alignment = "unknown" | "supportive" | "neutral" | "opposed";
export interface Deal {
  id: string; missionId: string; plan: "starter" | "team" | "business"; billing: "monthly" | "annual"; stage: (typeof DEAL_STAGES)[number]; stallReason: string;
  roi: Roi; roiSource: string; alignment: Record<string, Alignment>;
  history: { id: string; at: string; text: string }[]; objections: { id: string; text: string; answer: string }[];
  packagingAsk: string; approval: "not requested" | "requested" | "approved" | "rejected";
}

export const JOURNEY = ["GitHub App installed", "First repository connected", "First useful review", "Environment connected", "First environment-backed finding", "Regular use in delivery", "Second repository or team", "Value reviewed with the customer", "Expansion or renewal decision"] as const;
export interface Org {
  id: string; name: string; basis: "simulated" | "customer"; paying: boolean; evaluating: boolean; plan: string;
  events: Record<string, string>; reviews30: number; reviewsPrev30: number; repos: number; reposActive: number;
  interventions: { id: string; text: string; done: boolean }[]; expansion: string;
}

export const EXPERIMENT_TYPES = ["Market segment", "Positioning", "Technical outreach", "Evaluation offer", "Product-led acquisition", "Founder-led introductions", "Developer communities", "Free-month conversion", "Integration partnerships", "Adoption intervention"] as const;
export interface Experiment {
  id: string; type: (typeof EXPERIMENT_TYPES)[number]; title: string; hypothesis: string; audience: string; baseline: string; method: string;
  metric: string; threshold: number; unit: string; timeline: string; why: string;
  status: "proposed" | "running" | "concluded" | "stopped"; resultValue: number | null; sample: number | null; resultNote: string; basis: Basis;
}

export const FEEDBACK_KINDS = ["Lost deal", "Failed evaluation", "Technical objection", "Missing integration", "Unclear positioning", "Onboarding friction", "Feature request", "Security concern", "Workflow problem"] as const;
export interface Feedback { id: string; at: string; kind: (typeof FEEDBACK_KINDS)[number]; text: string; basis: Basis; source: string; url: string; cluster: string }
export interface Cluster { id: string; title: string; impact: "blocks purchase" | "blocks evaluation" | "slows adoption" | "weakens positioning"; scope: string; status: "new" | "raised with founder" | "planned" | "shipped" | "declined"; nextStep: string; prUrl: string }

export interface Decision { id: string; title: string; kind: "pricing" | "packaging" | "product" | "focus" | "process"; context: string; recommendation: string; status: "open" | "approved" | "rejected" | "deferred"; decidedAt: string; outcome: string; reviewOn: string }
export interface Milestone { id: string; phase: 30 | 60 | 90; title: string; outcome: string; measure: string; evidence: string; gate: string; dependsOn: string[]; status: "not started" | "in progress" | "done" | "blocked" }
export interface SecQuestion { id: string; text: string; raisedBy: string; status: "open" | "answered"; answer: string; url: string }
export interface Weekly { id: string; at: string; happened: string; learned: string; uncertain: string }
export interface SegmentNote { id: string; evidenceFor: string; evidenceAgainst: string; verdict: "untested" | "invest" | "hold" | "drop" }

export interface Workspace {
  missions: Mission[]; rooms: Room[]; labRuns: LabRun[]; cases: CaseState[]; deals: Deal[]; orgs: Org[]; experiments: Experiment[];
  feedback: Feedback[]; clusters: Cluster[]; decisions: Decision[]; milestones: Milestone[]; secQuestions: SecQuestion[]; weekly: Weekly[]; segments: SegmentNote[]; comparisons: Comparison[];
}
export interface Audit { at: string; env: EnvId; type: string; target: string }
export interface Db { version: number; seededAt: string; live: Workspace; demo: Workspace; audit: Audit[] }
