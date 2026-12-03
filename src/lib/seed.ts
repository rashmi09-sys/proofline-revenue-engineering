import type { Comparison } from "./compare";
import type { Cluster, Db, Decision, Feedback, Mission, Org, Room, Workspace } from "./types";
import { JOURNEY } from "./types";
import { buildMissions } from "./missions";
import { EXPERIMENTS } from "./thesis";
import { MILESTONES } from "./playbook";
import { OPEN_QUESTIONS } from "./trust";
import { ROI_BLANK } from "./rules";
import { U } from "./sources";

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

/** The second workspace slot is kept for stored documents but is empty and unreachable: nothing invented is seeded. */
function empty(): Workspace {
  return { missions: [], rooms: [], labRuns: [], cases: [], deals: [], orgs: [], experiments: [], feedback: [], clusters: [], decisions: [], milestones: [], secQuestions: [], weekly: [], segments: [], comparisons: [] };
}

export function buildSeed(now: number = Date.now()): Db {
  return { version: 6, seededAt: new Date(now).toISOString(), live: live(), demo: empty(), audit: [] };
}
export const blankRoi = ROI_BLANK;

