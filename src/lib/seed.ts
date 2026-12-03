import type { Comparison } from "./compare";
import type { Cluster, Db, Decision, Feedback, Mission, Org, Room, Workspace } from "./types";
import { JOURNEY } from "./types";
import { buildMissions } from "./missions";
import { EXPERIMENTS } from "./thesis";
import { MILESTONES } from "./playbook";
import { OPEN_QUESTIONS } from "./trust";
import { ROI_BLANK } from "./rules";
import { U } from "./sources";
import { LAB_REPO } from "./lab";

const DAY = 86400000;

const fb = (id: string, kind: Feedback["kind"], text: string, cluster: string, url: string, basis: Feedback["basis"] = "documented", source = "Proofline documentation"): Feedback => ({ id, at: "2026-12-01T09:00:00.000Z", kind, text, basis, source, url, cluster });

const LIVE_FEEDBACK: Feedback[] = [
  fb("f1", "Technical objection", "The GitHub and AWS guide says AWS environment reviews are currently off, so a correctly set-up AWS environment shows Not checked.", "c-env", U.guide),
  fb("f2", "Unclear positioning", "The CodeRabbit comparison says the free month does not include deployment-environment checks, which are unavailable to new workspaces. The home page leads with production evidence.", "c-env", U.coderabbit),
  fb("f3", "Lost deal", "The pricing page lists plans and says workspace subscriptions are not active yet. A customer who wants to pay monthly has no way to.", "c-pay", U.pricing),
  fb("f4", "Missing integration", "Proofline does not read an EKS cluster's workloads yet, so deploy checks on EKS end incomplete.", "c-eks", U.loop),
  fb("f5", "Missing integration", "Two of the three missions built from public repositories run on EKS (Mattermost declares three clusters; Onyx uses the EKS module).", "c-eks", "/missions", "observed", "Public repositories"),
  fb("f6", "Onboarding friction", "proofline review on local changes reports INCOMPLETE with exit 2, because only pull request reviews run the code assessment. It is the first command a new user is likely to try.", "c-first", U.cli),
  fb("f7", "Onboarding friction", "CLI device tokens last 14 days, shorter than a typical evaluation, so scripts written in week one fail in week three.", "c-first", U.auth),
  fb("f8", "Unclear positioning", "The six customer pages give a one-line description each: no stack, use, outcome or quote. A buyer cannot tell whether a company like theirs uses it.", "c-proof", U.customers),
  fb("f9", "Security concern", "The security page does not state a hosting region or any certification. Both are first questions in a vendor review.", "c-sec", U.security),
  fb("f10", "Security concern", "Zero-retention routing can be required, but no model account is attested, so those reviews end incomplete.", "c-sec", U.security),
  fb("f12", "Workflow problem", "A CI job that exits 2 or 4 gives a number, not a reason, in the place engineers look first: the job summary.", "c-ci", U.ci, "inferred", "Reading the CI documentation"),
];
const CLUSTERS: Cluster[] = [
  { id: "c-env", title: "Environment-aware review is off for new AWS workspaces", impact: "blocks evaluation", scope: "Rollout decision, not a code change I can scope from outside", status: "new", nextStep: "Ask the founder what a design partner must be to have it enabled, so it can be offered honestly.", prUrl: "" },
  { id: "c-pay", title: "Customers cannot subscribe", impact: "blocks purchase", scope: "Billing activation", status: "new", nextStep: "Founder decision on how early customers pay.", prUrl: "" },
  { id: "c-eks", title: "EKS workloads are not read", impact: "blocks evaluation", scope: "Large: a new runtime adapter", status: "new", nextStep: "Count disqualified accounts for 30 days and bring the number.", prUrl: "" },
  { id: "c-first", title: "First-run experience reads as failure", impact: "slows adoption", scope: "Small: CLI messaging and documentation", status: "new", nextStep: "Propose wording for the INCOMPLETE message that names --pr.", prUrl: "" },
  { id: "c-proof", title: "Customer stories carry no proof", impact: "weakens positioning", scope: "Content, with customers' permission", status: "new", nextStep: "Interview two named customers with the founder's introduction.", prUrl: "" },
  { id: "c-sec", title: "Vendor review cannot be completed from public pages", impact: "blocks evaluation", scope: "Documentation", status: "new", nextStep: "Close the open questions in the trust center register.", prUrl: "" },
  { id: "c-ci", title: "CI exit codes are not self-explanatory", impact: "slows adoption", scope: "Small: a job summary step", status: "new", nextStep: "Review the local diff in contrib/ and decide whether to offer it upstream.", prUrl: "" },
];
const DECISIONS: Decision[] = [
  { id: "d1", title: "How do the first customers pay?", kind: "pricing", context: "The pricing page says workspace subscriptions are not active yet. Credits can be bought through Stripe.", recommendation: "Sell prepaid credits against a named plan for the first five customers, and define 'paying customer' as a completed credit purchase. Revisit when subscriptions go live.", status: "open", decidedAt: "", outcome: "", reviewOn: "" },
  { id: "d2", title: "What makes an account a design partner?", kind: "product", context: "Environment-aware review is the differentiator and is only available to design partners. Accepted partners take part free.", recommendation: "Write three entry criteria and a written path to paid, so the offer can be made consistently.", status: "open", decidedAt: "", outcome: "", reviewOn: "" },
  { id: "d3", title: "Which segment gets most of the first 30 days?", kind: "focus", context: "The stated ideal customer and the named customers point at different segments.", recommendation: "Small agent-heavy teams for volume and learning; two or three ECS design partnerships in parallel.", status: "open", decidedAt: "", outcome: "", reviewOn: "" },
  { id: "d4", title: "Which roadmap features can be mentioned in sales conversations, and how?", kind: "process", context: "Deploy verification, investigations and scheduled scans are on the roadmap and are also how the paid plans differ.", recommendation: "Describe them only as roadmap, never with a date, until the founder says otherwise.", status: "open", decidedAt: "", outcome: "", reviewOn: "" },
];

function draftRoom(m: Mission): Room {
  const c = (id: string, group: Room["criteria"][number]["group"], text: string) => ({ id, group, text, state: "unverified" as const, note: "" });
  return {
    id: `room-${m.id}`, missionId: m.id, status: "draft",
    problem: "Not yet stated by the customer. Hypothesis: infrastructure changes are approved without sight of what is running in the environment they deploy into.",
    repo: m.repo, path: "infrastructure/dogfood/terraform, applied by .github/workflows/dogfood-deploy.yml to the dogfood AWS account",
    scope: "One repository, one environment, one deployment path, two weeks. Shadow mode: reviews are inspected, nothing is posted or gated.",
    participants: "To be named: one reviewer of infrastructure changes, one AWS administrator, one decision owner.", timeline: "Not scheduled. Draft only.", decisionOwner: "", nextSteps: "Founder to confirm whether a design-partner evaluation can be offered.",
    criteria: [
      c("t1", "technical", "A first review is recorded on a real infrastructure pull request within two working days of installing the GitHub App"),
      c("t2", "technical", "The environment status reads Checked for the dogfood environment, with the recorded inputs inspectable"),
      c("t3", "technical", "On ten merged infrastructure pull requests, the customer's reviewers rate each finding correct, useful or noise, and noise is under a share they set"),
      c("t4", "technical", "At least one finding cites an infrastructure fact the reviewer did not have to hand"),
      c("s1", "security", "The role's trust and permission policies are approved by whoever owns AWS access, unchanged from the template"),
      c("s2", "security", "The customer has a written answer on which model provider receives review data, and accepts it"),
      c("b1", "business", "A named decision owner has seen the results and the price"),
      c("b2", "business", "The customer states, in their own numbers, what one avoided deploy failure is worth to them"),
    ],
    evidence: [{ id: "e0", at: "2026-12-01T09:00:00.000Z", text: "Draft prepared from public repository evidence. Nothing in this room has been agreed with the customer.", basis: "proposed" }],
    objections: [], blockers: [],
  };
}

function live(): Workspace {
  const missions = buildMissions();
  return {
    missions, rooms: [draftRoom(missions[0])], labRuns: [], cases: [], deals: [], orgs: [],
    experiments: EXPERIMENTS, feedback: LIVE_FEEDBACK, clusters: CLUSTERS, decisions: DECISIONS, milestones: MILESTONES,
    secQuestions: OPEN_QUESTIONS.map((q, i) => ({ id: `sq${i + 1}`, text: q.text, raisedBy: "Preparation for vendor review", status: "open" as const, answer: "", url: q.url })),
    weekly: [], segments: ["agent-heavy", "ecs-terraform", "regulated", "k8s-gcp"].map((id) => ({ id, evidenceFor: "", evidenceAgainst: "", verdict: "untested" as const })), comparisons: [],
  };
}

function demo(now: number): Workspace {
  const at = (d: number) => new Date(now - d * DAY).toISOString();
  const base = live();
  const sim: Mission = {
    ...base.missions[0], scan: undefined, id: "sim-orders", company: "Sample account (simulated)", website: "", repo: LAB_REPO, repoUrl: "", headSha: "a3f9c12", basis: "simulated", status: "deciding", segment: "ecs-terraform",
    thesis: "A simulated 60-engineer product company on ECS with Terraform in GitHub Actions. Everything about this account is invented to show how a mission looks once conversations have happened.",
    environment: [{ text: "Two ECS services (api, worker), one RDS Postgres instance, one load balancer. Mirrors the lab's fixture repository.", basis: "simulated" }],
    workflow: [{ text: "Terraform applied by a deploy workflow on merge to main; migrations run before the service update.", basis: "simulated" }],
    changes: [], incidents: [{ text: "A rollout stalled for 40 minutes in October when new tasks could not get database connections. Told to us on the discovery call.", basis: "simulated" }],
    risks: [{ text: "Scaling changes interact with the database connection limit.", basis: "simulated" }], tools: [{ text: "A general AI code reviewer on every pull request; Terraform plan posted as a comment.", basis: "simulated" }],
    unknowns: [{ id: "u1", question: "Who owns the buying decision?", answer: "VP Engineering, with the staff engineer's recommendation." }, { id: "u2", question: "Can a read-only role be created in production?", answer: "Yes, after security review of the policy. Took six days." }, { id: "u3", question: "Is anything on EKS?", answer: "" }],
    stakeholders: base.missions[0].stakeholders.map((s, i) => ({ ...s, name: i < 3 ? `Simulated contact ${i + 1}` : "" })),
    questions: base.missions[0].questions.map((q, i) => ({ ...q, asked: i % 2 === 0 })),
    useCase: [{ text: "Change checks on the orders platform repository against orders-prod.", basis: "simulated" }],
    assumptions: [{ id: "a1", text: "The October stall was caused by connection limits.", status: "confirmed", note: "Confirmed by their postmortem, shared on the second call." }, { id: "a2", text: "Security review will take under a week.", status: "refuted", note: "Took six working days and needed the model provider list." }, { id: "a3", text: "The staff engineer is the champion.", status: "unvalidated", note: "" }],
    decisionCriteria: ["Findings on ten merged pull requests judged useful by their reviewers", "Security sign-off on the role", "A price the VP Engineering can approve without procurement"],
    adoptionRisks: [{ text: "Only one team deploys through the reviewed path; two others do not.", basis: "simulated" }],
    nextAction: "Send the evaluation report and proposal after founder approval.", nextDue: new Date(now + 2 * DAY).toISOString().slice(0, 10), nextEvidence: "Five of eight criteria passed; one is blocked on environment checks.",
    log: [{ id: "l2", at: at(3), text: "Second call: reviewed findings on eight pull requests with two of their reviewers." }, { id: "l1", at: at(16), text: "Discovery call with staff engineer and platform engineer." }],
  };
  const room: Room = {
    ...draftRoom(sim), id: "room-sim-orders", missionId: "sim-orders", status: "active", repo: LAB_REPO,
    problem: "A rollout stalled in October because new tasks could not get database connections. Nobody reviewing the scaling change knew the limit.",
    path: "infra/ecs and infra/iam, applied by .github/workflows/deploy.yml to orders-prod", participants: "Staff engineer (champion), platform engineer, security reviewer, VP Engineering (decision owner)", timeline: "Started 16 days ago; decision meeting in 2 days", decisionOwner: "VP Engineering", nextSteps: "Proposal after founder approval of the packaging request.",
    criteria: draftRoom(sim).criteria.map((c) => ({ ...c, ...({ t1: { state: "passed", note: "First review on day one." }, t2: { state: "blocked", note: "Environment shows Not checked: AWS environment reviews are off. Raised with the founder." }, t3: { state: "passed", note: "8 of 10 rated useful, 1 correct but known, 1 noise." }, t4: { state: "unverified", note: "Depends on t2." }, s1: { state: "passed", note: "Approved unchanged after six days." }, s2: { state: "passed", note: "Accepted with their own model key." }, b1: { state: "passed", note: "" }, b2: { state: "failed", note: "They would not put a number on it. The business case rests on engineering time only." } } as Record<string, { state: Room["criteria"][number]["state"]; note: string }>)[c.id] })),
    evidence: [{ id: "e3", at: at(3), text: "Reviewers rated findings on ten merged pull requests: 8 useful, 1 already known, 1 noise.", basis: "simulated" }, { id: "e2", at: at(9), text: "Lab scenario 'Scaling the API exhausts database connections' walked through with the staff engineer, who said it matched October.", basis: "simulated" }, { id: "e1", at: at(15), text: "GitHub App installed; first review recorded the same day.", basis: "simulated" }],
    objections: [{ id: "o1", text: "We already pay for a code reviewer.", answer: "Agreed to judge on findings their current reviewer did not raise. Three of the eight useful findings were new to them." }, { id: "o2", text: "The environment says Not checked. Isn't that the whole point?", answer: "" }],
    blockers: [{ id: "b1", text: "AWS environment shows Not checked", caseId: "aws-not-checked", resolved: false }, { id: "b2", text: "CI check failed to sign in", caseId: "ci-oidc", resolved: true }],
  };
  const ev = (...idx: number[]) => Object.fromEntries(idx.map((i, n) => [JOURNEY[i], at(60 - n * 6)]));
  const org = (id: string, name: string, paying: boolean, evaluating: boolean, plan: string, events: Record<string, string>, reviews30: number, reviewsPrev30: number, repos: number, reposActive: number, expansion = ""): Org => ({ id, name, basis: "simulated", paying, evaluating, plan, events, reviews30, reviewsPrev30, repos, reposActive, interventions: [], expansion });
  const orgs: Org[] = [
    org("sim-orders", "Sample account (simulated)", false, true, "Evaluation", { [JOURNEY[0]]: at(15), [JOURNEY[1]]: at(15), [JOURNEY[2]]: at(14) }, 46, 0, 1, 1),
    org("sim-b", "Sample organisation B", true, false, "Credits against Starter", ev(0, 1, 2, 3, 5), 120, 110, 3, 3, "Second team has asked for access."),
    org("sim-c", "Sample organisation C", true, false, "Credits against Starter", ev(0, 1, 2), 9, 64, 4, 1),
    org("sim-d", "Sample organisation D", false, false, "Free month", { [JOURNEY[0]]: at(9), [JOURNEY[1]]: at(9) }, 0, 0, 1, 0),
    org("sim-e", "Sample organisation E", false, false, "Free month ended", ev(0, 1, 2), 0, 31, 2, 0),
  ];
  return {
    ...base,
    missions: [sim], rooms: [room],
    deals: [{ id: "deal-sim-orders", missionId: "sim-orders", plan: "team", billing: "annual", stage: "proposal", stallReason: "Waiting on founder approval for a packaging request.", roi: { incidentsPerYear: 6, hoursPerIncident: 3, engineersPerIncident: 4, costPerHour: 110, delayedDeploysPerMonth: 5, hoursPerDelay: 2, shareAddressablePct: 30 }, roiSource: "Figures given by the simulated customer's staff engineer on the second call.", alignment: { "Staff engineer": "supportive", "Platform engineer": "supportive", CTO: "unknown", "VP Engineering": "neutral", "Security reviewer": "supportive" }, history: [{ id: "h2", at: at(2), text: "VP Engineering asked whether Starter with Slack investigations added is possible." }, { id: "h1", at: at(4), text: "Shared list prices. No discount requested." }], objections: [{ id: "x1", text: "Team is five times Starter for one feature we cannot use yet.", answer: "" }], packagingAsk: "Starter price with alarm investigations when they become available, for the first year.", approval: "requested" }],
    orgs,
    experiments: base.experiments.map((e) => e.id === "x4" ? { ...e, status: "concluded" as const, resultValue: 75, sample: 12, resultNote: "Simulated result.", basis: "simulated" as const } : e.id === "x7" ? { ...e, status: "concluded" as const, resultValue: 1, sample: 10, resultNote: "Simulated result.", basis: "simulated" as const } : e.id === "x1" ? { ...e, status: "running" as const } : e),
    feedback: [fb("fs1", "Failed evaluation", "Evaluation criterion blocked: environment shows Not checked after a correct AWS setup.", "c-env", "/rooms", "simulated", "Sample account (simulated)"), fb("fs2", "Technical objection", "Asked why the Team plan costs five times Starter when the added feature is not available.", "c-pay", "/desk", "simulated", "Sample account (simulated)"), fb("fs3", "Onboarding friction", "Their CI job failed to sign in until id-token: write was added at job level.", "c-ci", "/clinic", "simulated", "Sample account (simulated)"), ...base.feedback],
    decisions: [{ id: "d0", title: "Offer Sample account a design-partner evaluation", kind: "product", context: "Simulated.", recommendation: "Yes, with written criteria.", status: "approved", decidedAt: at(17).slice(0, 10), outcome: "Evaluation ran. Five of eight criteria passed; environment checks stayed blocked.", reviewOn: at(-14).slice(0, 10) }, ...base.decisions],
    weekly: [{ id: "w1", at: at(1), happened: "One evaluation reached its review meeting. Two free-month organisations went quiet.", learned: "The security review took six days and turned on the model provider list, not the AWS role.", uncertain: "Whether the blocked environment criterion will stop the purchase." }],
    comparisons: [simulatedComparison(at)],
    labRuns: [{ id: "lr1", scenarioId: "connections", variant: "head", at: at(9), outcome: "FINDING", findings: ["Connections run out before new tasks are healthy"] }],
    cases: [{ id: "ci-oidc", setup: { idToken: true }, runs: [{ id: "r2", at: at(12), exit: 0, ok: true }, { id: "r1", at: at(12), exit: 1, ok: false }], status: "resolved" }],
  };
}

export function buildSeed(now: number = Date.now()): Db {
  return { version: 5, seededAt: new Date(now).toISOString(), live: live(), demo: demo(now), audit: [] };
}
export const blankRoi = ROI_BLANK;

/** Invented rows for the demo workspace only. Deliberately mixed: each reviewer has fixed findings the other missed, and each has dismissed ones. */
function simulatedComparison(at: (d: number) => string): Comparison {
  const A = "Proofline (simulated rows)", B = "Existing reviewer (simulated rows)";
  const f = (pr: string, reviewer: string, file: string, line: number, title: string, outcome: Comparison["findings"][number]["outcome"]) => ({ pr, reviewer, file, line, title, outcome });
  const findings = [
    f("412", A, "infra/ecs/api.tf", 38, "Desired count of 24 exceeds the database connection limit", "fixed"),
    f("412", B, "infra/ecs/variables.tf", 4, "Variable has no description", "dismissed"),
    f("415", A, "infra/iam/deploy.tf", 12, "Deploy role loses a permission the workflow still uses", "fixed"),
    f("415", B, "src/orders/retry.ts", 51, "Retry loop has no upper bound", "fixed"),
    f("415", A, "src/orders/retry.ts", 52, "Unbounded retry on a failing dependency", "fixed"),
    f("419", B, "src/orders/total.ts", 17, "Rounding applied before tax", "fixed"),
    f("419", B, "src/orders/total.ts", 30, "Prefer const over let", "dismissed"),
    f("423", A, "db/migrations/0042_rename.sql", 3, "Running version still reads the renamed column", "fixed"),
    f("423", B, "db/migrations/0042_rename.sql", 3, "Column rename is not backwards compatible", "open"),
    f("427", A, "infra/ecs/worker.tf", 71, "Health check grace period shorter than start-up time", "dismissed"),
    f("427", B, "src/worker/queue.ts", 9, "Unused import", "fixed"),
    f("431", A, "infra/ecs/api.tf", 88, "Target group deregistration delay removed", "fixed"),
    f("431", B, "src/api/auth.ts", 64, "Token compared with ==", "fixed"),
    f("431", B, "src/api/auth.ts", 120, "Function is too long", "dismissed"),
  ];
  const prs: [string, number, number, number][] = [["412", 9, 5.5, 6.0], ["415", 8, 3.0, 3.2], ["419", 7, 1.5, 1.4], ["423", 6, 26, 25.5], ["427", 4, 2.0, 2.1], ["431", 3, 7.5, 7.8]];
  const iso = (day: number, h: number) => new Date(Date.parse(at(day)) + h * 3_600_000).toISOString();
  const timings = prs.flatMap(([pr, day, a, b]) => [{ pr, reviewer: A, reviewedAt: at(day), mergedAt: iso(day, a) }, { pr, reviewer: B, reviewedAt: at(day), mergedAt: iso(day, b) }]);
  return { id: "cmp-sim", name: "Sample account: two reviewers on six pull requests", source: "Invented for the demo workspace. Not a Proofline result.", importedAt: at(2), basis: "simulated", findings, timings };
}
