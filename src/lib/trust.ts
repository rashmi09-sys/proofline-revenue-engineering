import { U } from "./sources";

export interface TrustNode { id: string; label: string; sub: string; x: number; y: number; zone: "customer" | "proofline" | "provider"; purpose: string; access: string[]; credentials: string; never: string[]; url: string }
export const TRUST_NODES: TrustNode[] = [
  { id: "github", label: "GitHub", sub: "your repositories", x: 0, y: 0, zone: "customer", purpose: "Source of the exact commit under review, and where findings are published.",
    access: ["Reads code, pull requests, workflows and deployments in the repositories you select", "Writes checks, pull request reviews and replies, deployment protection responses, and issue comments when enabled", "Opens a fix branch or pull request only when someone with write access asks, or under an administrator's fix rule"],
    credentials: "App installation tokens last up to 1 hour and are narrowed to the repositories and permissions a task needs.", never: ["Never merges a pull request"], url: U.security },
  { id: "aws", label: "AWS", sub: "your accounts", x: 0, y: 1, zone: "customer", purpose: "Recorded infrastructure facts for the environments you link.",
    access: ["A role you create from the connection's template, with an explicit list of read actions", "Inventory read: ECS clusters, services, tasks and task definitions; RDS clusters and instances from the control plane; load balancers, listeners and certificates; network interfaces, security groups, subnets, route tables and network ACLs; IAM roles with their policies", "Optional CloudWatch Logs reads for alarm investigations, which you can omit"],
    credentials: "AssumeRole with a connection-specific external ID. Role credentials last 15 minutes and are not stored.", never: ["Does not request secret values, SSM parameters, KMS decryption, S3 objects or image layers", "Does not query database tables", "Does not read target health, listener rules or EC2 instances"], url: U.guide },
  { id: "gcp", label: "Google Cloud / Azure", sub: "your projects", x: 0, y: 2, zone: "customer", purpose: "Other clouds a connection can read.",
    access: ["Google Cloud: one service account per connection with custom read roles, reached by impersonation", "Azure: a managed identity you create with the Reader role"],
    credentials: "Google access tokens last 1 hour. Azure uses a federated credential; no Azure secret is stored.", never: ["Kian does not yet collect inventory for customer Google Cloud projects"], url: U.security },
  { id: "control", label: "Control plane", sub: "hosted on Google Cloud", x: 1, y: 0, zone: "proofline", purpose: "Runs reviews, stores review records, findings and evidence.",
    access: ["Reviews, findings and evidence are append-only; a rerun creates a new review", "Administrators set transcript retention from 0 to 30 days and webhook payload retention from 1 to 30 days", "Audit log of organisation activity, exportable as NDJSON"],
    credentials: "Stores what is needed to request credentials, not long-lived provider tokens. Each credential issued or refused is logged without the credential.", never: ["Hosting region is not stated on the security page"], url: U.security },
  { id: "kian", label: "Kian", sub: "runtime model", x: 1, y: 1, zone: "proofline", purpose: "A record of what runs where, who can reach what and which limits bind, with the time each fact was observed.",
    access: ["Answers about an environment are checked against its recorded snapshot", "An environment is assessed only where Kian serves environment checks for it; otherwise it is reported as not checked"],
    credentials: "Reads through the cloud connections above.", never: ["Never marks a change or deployment as safe", "Never changes infrastructure", "States what it does not know instead of guessing"], url: U.kian },
  { id: "sandbox", label: "Sandbox VMs", sub: "verification jobs", x: 1, y: 2, zone: "proofline", purpose: "Runs verification such as the migration compatibility check.",
    access: ["A read-only checkout token for the repository"], credentials: "No cloud credentials, no write credentials, no secrets or test credentials from you.", never: ["A sandbox experiment does not establish a fact about your environment"], url: U.security },
  { id: "models", label: "Model providers", sub: "four named on the security page", x: 2, y: 0, zone: "provider", purpose: "Vertex AI, OpenAI, Microsoft Foundry and TypeSafe AI run review models on Proofline's accounts, unless you bring your own key.",
    access: ["Review data sent includes repository code, commit messages, pull request and issue text, earlier findings and retrieved infrastructure evidence", "Authorisation and masking happen before results reach the model; the model uses typed tools and cannot make its own HTTP requests or database queries"],
    credentials: "The model receives no provider credentials.", never: ["Zero-retention routing can be required by an administrator, but no Proofline model account is currently attested, so such reviews end incomplete without a model request", "Connecting infrastructure does not keep all review data inside your cloud account"], url: U.security },
  { id: "byok", label: "Your model key", sub: "bring your own key", x: 2, y: 1, zone: "customer", purpose: "Reviews can run on your own provider account, billed by the provider.",
    access: ["You choose the review models"], credentials: "Your provider key.", never: ["Which data your provider receives under your account is not stated on the security page", "Your own key does not qualify for zero-retention routing"], url: U.pricing },
  { id: "out", label: "Slack, Sentry, trackers", sub: "delivery and alerts", x: 2, y: 2, zone: "provider", purpose: "Where answers are delivered and where alarms can start an investigation.",
    access: ["Results go to the pull request or commit, Slack and the console inbox", "Sentry alerts can start investigations"], credentials: "Per-integration.", never: ["Proofline does not page people"], url: U.invest },
];
export const TRUST_EDGES: [string, string, string][] = [
  ["github", "control", "exact commit"], ["aws", "kian", "read-only inventory"], ["gcp", "kian", "read-only"], ["kian", "control", "recorded facts"],
  ["control", "sandbox", "checkout token"], ["control", "models", "masked review data"], ["control", "byok", "if configured"], ["control", "out", "findings"], ["control", "github", "review comments"],
];

export const LIMITS: { text: string; url: string }[] = [
  { text: "Change checks are available now. Deploy verification, investigations and scheduled scans are on the roadmap and not available to new workspaces.", url: U.how },
  { text: "AWS environment reviews are currently off; AWS environments show Not checked.", url: U.guide },
  { text: "An environment is never reported as passed. It is Checked against recorded evidence, or Not checked with a reason.", url: U.how },
  { text: "Missing, stale or unreachable evidence leaves an assessment incomplete and names the gap. Supported findings still publish.", url: U.checks },
  { text: "An absence of findings does not establish that a deployment will succeed.", url: U.how },
  { text: "Evidence about staging does not establish a fact about production.", url: U.how },
  { text: "Proofline does not read an EKS cluster's workloads yet.", url: U.loop },
  { text: "Attestations for private repositories, used to bind images to commits, require GitHub Enterprise Cloud.", url: U.loop },
  { text: "Proofline does not run Terraform, plan or apply. Only a completed apply step confirms an apply.", url: U.terraform },
];

/** Things the public pages do not state. Seeded into the open security question register. */
export const OPEN_QUESTIONS: { text: string; url: string }[] = [
  { text: "Which region hosts the control plane and its databases?", url: U.security },
  { text: "Does Proofline hold any security certification or audit report? None is stated.", url: U.security },
  { text: "How long are account and configuration data kept? The page defers to the privacy policy.", url: U.security },
  { text: "Under bring-your-own-key, exactly which data reaches the customer's provider?", url: U.security },
  { text: "What does a dedicated installation in the customer's cloud include, and what still leaves it?", url: U.pricing },
  { text: "When will a model account be attested for zero-retention routing?", url: U.security },
];
