import { U } from "./sources";
import type { Experiment, Ev } from "./types";

export interface Segment {
  id: string; name: string; oneLine: string; rank: number; recommendation: "Invest first" | "Invest in parallel" | "Opportunistic" | "Hold"; why: string;
  fields: { key: string; label: string; items: Ev[] }[];
  fit: number; complexity: number; evidenceStrength: number;
}
const d = (text: string, url: string): Ev => ({ text, basis: "documented", url });
const o = (text: string): Ev => ({ text, basis: "observed" });
const h = (text: string): Ev => ({ text, basis: "inferred" });
const p = (text: string): Ev => ({ text, basis: "proposed" });

const F = (problems: Ev[], review: Ev[], cloud: Ev[], triggers: Ev[], champion: Ev[], buyer: Ev[], security: Ev[], alternatives: Ev[], fit: Ev[], disq: Ev[], evalc: Ev[], commercial: Ev[], evidence: Ev[], experiments: Ev[]) => [
  { key: "problems", label: "Deployment problems", items: problems }, { key: "review", label: "How changes are reviewed today", items: review },
  { key: "cloud", label: "Cloud and infrastructure required", items: cloud }, { key: "triggers", label: "Buying triggers", items: triggers },
  { key: "champion", label: "Technical champion", items: champion }, { key: "buyer", label: "Economic buyer", items: buyer },
  { key: "security", label: "Security stakeholder", items: security }, { key: "alternatives", label: "Current alternatives", items: alternatives },
  { key: "fit", label: "Product fit today", items: fit }, { key: "disq", label: "Disqualifiers", items: disq },
  { key: "evalc", label: "Evaluation complexity", items: evalc }, { key: "commercial", label: "Commercial hypotheses", items: commercial },
  { key: "evidence", label: "Evidence for and against", items: evidence }, { key: "experiments", label: "Experiments that would settle it", items: experiments },
];

export const SEGMENTS: Segment[] = [
  {
    id: "agent-heavy", name: "Small product teams shipping with coding agents", oneLine: "5 to 30 engineers, GitHub, a high volume of agent-written pull requests, nobody whose job is review.",
    rank: 1, recommendation: "Invest first", fit: 4, complexity: 1, evidenceStrength: 3,
    why: "It is the only segment where what a new workspace can use today, exact-commit review with no cloud connection, is the whole evaluation. Four of the six named customers look like this. It is where learning is fastest and where the free month can be measured.",
    fields: F(
      [h("More code merged than a small team can read carefully, much of it written by agents."), h("Failures show up in production because there is no staging discipline yet.")],
      [h("One human approval, often cursory, plus whatever the coding agent's own review offers."), d("Proofline lists integrations with Cursor, Devin, Codex, Claude Code, Gemini CLI and Kiro.", U.home)],
      [d("None required. The free month needs no card, model key or cloud connection.", U.free)],
      [h("A production incident traced to an agent-authored change."), h("A second or third engineer joining, when 'the founder reads everything' stops working.")],
      [h("The most senior engineer, who is also the de facto reviewer.")], [h("Founder or CTO, usually the same person as the champion.")],
      [h("Rarely a separate person. Questions are about which model provider sees the code."), d("Review data goes to Vertex AI, OpenAI, Microsoft Foundry or TypeSafe AI unless a customer key is used.", U.security)],
      [d("Proofline compares itself with 19 alternatives; most are AI code reviewers such as CodeRabbit, Greptile, Cursor Bugbot and GitHub Copilot review.", U.compare)],
      [d("Change checks are available today.", U.how), d("Quick reviews, Deep Review for migrations, rules learned from merged pull request comments.", U.blog)],
      [h("Not on GitHub."), h("Already committed to a reviewer bundled with their coding agent.")],
      [p("Low. Install, select a repository, read the first review. Days, not weeks.")],
      [p("Starter at 150 USD a month, or BYOK at 0 with credits. Small accounts, short cycles, self-serve."), d("Workspace subscriptions are not active yet; credits are bought through Stripe.", U.pricing)],
      [d("For: ARC Intelligence, Argon AI, thirdface and Codemod are AI or developer-tool products.", U.customers), d("Against: the About page describes the ideal customer as 20 to 150 engineers with platform teams.", U.about), d("Against: in this segment Proofline is one of many AI reviewers, and its own comparison concedes features others have.", U.coderabbit)],
      [p("Free-month conversion: what share of installs reach a second week of reviews, and what share buy credits."), p("Positioning test: 'review for agent-written code' against 'review that knows production'.")],
    ),
  },
  {
    id: "ecs-terraform", name: "AWS and ECS product companies with Terraform in GitHub Actions", oneLine: "20 to 150 engineers, several production services, a named owner for infrastructure.",
    rank: 2, recommendation: "Invest in parallel", fit: 5, complexity: 4, evidenceStrength: 3,
    why: "This is the stated ideal customer and where the product is different from every alternative on the comparison page. But the part that is different, environment-aware review, is switched off for new AWS workspaces today. So it can only be sold as a founder-led design partnership. Run a small number of these deliberately; do not build a volume pipeline for it yet.",
    fields: F(
      [d("Capacity, permission, network, secret and migration failures that a diff does not show.", U.home), o("Fleet's public repository shows this shape: six ECS services, 46 IAM resources, Terraform applied from a GitHub Actions workflow.")],
      [h("A platform engineer reads the Terraform diff and relies on memory of what is running."), h("Plan output in the pull request; staging as the safety net.")],
      [d("GitHub, AWS, read-only role per connection. Inventory covers ECS, RDS, load balancers, VPC networking and IAM.", U.guide)],
      [h("A deploy failure whose cause took hours to find."), h("A reliability or availability target that leadership has started tracking."), h("Platform team too small to review every infrastructure change.")],
      [h("Staff or platform engineer who reviews infrastructure changes.")], [h("VP Engineering or CTO, accountable for availability and release decisions."), d("The About page names engineering leaders responsible for availability, incident costs and release decisions.", U.about)],
      [h("Whoever approves vendor access to AWS. Will read the role's policy line by line."), d("The role does not request secrets, SSM parameters, KMS decryption, S3 objects or image layers.", U.security)],
      [h("Terraform plan review by hand, policy-as-code checks, staging, and a general AI code reviewer.")],
      [d("AWS environment reviews are currently off, so AWS environments show Not checked.", U.guide), d("Accepted design partners start with a shadow run and take part free at this stage.", U.about)],
      [d("Runs on EKS: cluster workloads are not read yet.", U.loop), d("Private repositories without GitHub Enterprise Cloud cannot publish the attestations deploy verification binds to.", U.loop), h("No one owns infrastructure review.")],
      [p("High. Security review of the role, an AWS administrator, one repository, one environment, one deployment path, and founder involvement.")],
      [p("Team at 750 USD a month once investigations exist; today, a design partnership with a written path to paid."), p("Needs founder validation: what a design partner is asked to commit to, and when.")],
      [d("For: this is the customer the About page describes.", U.about), o("For: 14 of 26 public repositories scanned changed Terraform five or more times in 90 days."), d("Against: none of the six named customers publishes a stack, and none is obviously this profile.", U.customers), d("Against: the differentiating capability is unavailable to new workspaces.", U.coderabbit)],
      [p("Evaluation offer: a two-week shadow run on one ECS deployment path, with written criteria."), p("Technical outreach that opens with one of the account's own merged infrastructure pull requests.")],
    ),
  },
  {
    id: "regulated", name: "Software teams in healthcare and life sciences", oneLine: "Product companies whose customers audit how changes reach production.",
    rank: 3, recommendation: "Opportunistic", fit: 3, complexity: 4, evidenceStrength: 2,
    why: "Two named customers are in this space, and the append-only review record is a real fit for an audit question. But the security page states no certification and no hosting region, which is the first thing these buyers ask. Take inbound; do not prospect until those answers exist.",
    fields: F(
      [h("Needing to show, after the fact, what was reviewed before a release and what was known.")],
      [h("Change approval records assembled by hand for audits.")],
      [d("GitHub. Cloud optional.", U.free)],
      [h("A customer security questionnaire or audit finding about change control.")],
      [h("Engineering lead who assembles audit evidence.")], [h("CTO, with a compliance lead holding a veto.")],
      [h("Formal vendor review."), d("No certification or compliance status is stated; hosting region is not stated.", U.security)],
      [h("Manual evidence collection; generic code review tools.")],
      [d("Reviews, findings and evidence are append-only; an audit log with NDJSON export exists; single sign-on and audit log are Business plan features.", U.security)],
      [h("Any hard requirement for a named certification or for data residency.")],
      [p("High, driven by vendor review, not by technical setup.")],
      [p("Business at 2,500 USD a month for single sign-on and audit log, if the vendor review can be passed.")],
      [d("For: Arctic Health and Argon AI are named customers.", U.customers), d("Against: the security page states no compliance status.", U.security)],
      [p("Ask the two named customers what made vendor review passable, with the founder's introduction.")],
    ),
  },
  {
    id: "k8s-gcp", name: "Platform teams on Kubernetes or Google Cloud", oneLine: "Large Terraform estates, EKS or GKE, mature platform engineering.",
    rank: 4, recommendation: "Hold", fit: 2, complexity: 5, evidenceStrength: 4,
    why: "These teams have the problem and would understand the product at once. The documentation says the product cannot serve them yet: EKS workloads are not read and Google Cloud projects are not collected. Qualify them out politely, record the demand, and revisit when that changes.",
    fields: F(
      [h("The same failure families, at larger scale and with more teams changing shared infrastructure.")],
      [h("Dedicated platform review, policy-as-code, progressive delivery.")],
      [d("Kian does not yet collect inventory for customer Google Cloud projects.", U.home), d("Proofline does not read an EKS cluster's workloads yet.", U.loop)],
      [h("An incident review that names a missed interaction between a change and the running system.")],
      [h("Platform engineering lead.")], [h("Head of Platform or VP Infrastructure.")], [h("A security team with a formal process.")],
      [h("In-house tooling and policy engines.")],
      [d("Exact-commit code review works; environment assessment would be reported as not checked.", U.how)],
      [d("Kubernetes-only or Google-only runtime.", U.loop)],
      [p("Very high, and currently ends in an incomplete result.")],
      [p("None until the product reads their runtime.")],
      [o("For the demand: Mattermost's public repository declares three EKS clusters and 1,114 AWS resources; Onyx deploys through the EKS Terraform module."), d("Against serving them now: both limits are documented.", U.loop)],
      [p("Count how many inbound or researched accounts are disqualified only by EKS or Google Cloud, and give engineering the number.")],
    ),
  },
];

const exp = (id: string, type: Experiment["type"], title: string, hypothesis: string, audience: string, method: string, metric: string, threshold: number, unit: string, timeline: string, why: string): Experiment => ({
  id, type, title, hypothesis, audience, baseline: "Unknown. Needs the founder's existing numbers before the experiment starts.", method, metric, threshold, unit, timeline, why,
  status: "proposed", resultValue: null, sample: null, resultNote: "", basis: "proposed",
});
export const EXPERIMENTS: Experiment[] = [
  exp("x1", "Market segment", "Agent-heavy small teams against ECS platform teams", "Small agent-heavy teams reach a first useful review faster and more often than ECS platform teams reach a completed evaluation.", "20 accounts in each segment", "Same first message structure, same follow-up count. Record first review or agreed evaluation within 21 days.", "Accounts reaching the milestone", 25, "%", "Days 8 to 30", "Decides where most selling time goes in month two."),
  exp("x2", "Positioning", "Production-aware review against review for agent-written code", "Engineers at small teams respond more to a claim about agent-written code than to a claim about production evidence they cannot yet connect.", "Staff engineers and CTOs at small product companies", "Two openings, alternated. Count replies that ask a product question.", "Substantive reply rate", 10, "%", "Days 8 to 30", "The mission is production evidence; what new workspaces can use is code review. The message has to bridge that honestly."),
  exp("x3", "Technical outreach", "Open with the account's own infrastructure pull request", "A first message that cites a specific merged pull request gets more replies than one that describes the product.", "Platform engineers at accounts with public Terraform", "Requires founder approval of the first batch. Nothing is sent from this tool.", "Reply rate", 15, "%", "Days 8 to 21", "Public repositories give a specific, checkable opening that most sellers cannot write."),
  exp("x4", "Evaluation offer", "Two-week shadow run with written criteria", "Evaluations with criteria agreed in writing before install reach a decision more often than open-ended trials.", "Design-partner candidates", "Every evaluation gets a decision room. Compare with any earlier open-ended trials the founder can recall.", "Evaluations ending in an explicit yes or no", 70, "%", "Days 15 to 60", "The job description asks for evaluations run against agreed success criteria."),
  exp("x5", "Product-led acquisition", "A public review of a well-known open source pull request", "A shareable review on a public repository brings qualified installs.", "Engineers who follow the project", "Publish one shared public review a week, with the maintainer's agreement. Track installs that cite it.", "Installs attributed", 5, "per post", "Days 31 to 60", "Proofline can already share a public pull request review; it costs little to test."),
  exp("x6", "Founder-led introductions", "Introductions from the six named customers", "A warm introduction converts to a discovery call far more often than cold outreach.", "Peers of existing customers", "Founder asks each named customer for two introductions.", "Introductions that become a discovery call", 50, "%", "Days 1 to 30", "The fastest way to learn why existing customers bought."),
  exp("x7", "Developer communities", "Useful answers where Terraform and ECS failures are discussed", "Answering real deployment-failure questions with the mechanism, and no pitch, earns inbound interest.", "Platform engineering communities", "Ten substantive answers. Count profile visits and inbound messages.", "Inbound conversations", 3, "count", "Days 31 to 60", "Cheap, and it builds the reputation the role depends on."),
  exp("x8", "Free-month conversion", "A check-in on day three and day twenty", "Organisations contacted by a person twice during the free month are more likely to still be reviewing in month two.", "New organisations in their free month", "Alternate new installs between contacted and not contacted. Needs console data.", "Organisations with reviews in days 31 to 45", 30, "%", "Days 31 to 60", "The free month ends without a subscription or top-up, so retention after it is the measure that matters."),
  exp("x9", "Integration partnerships", "A joint guide with a Terraform-adjacent tool", "A co-written guide reaches platform engineers at the moment they are changing their pipeline.", "Users of the partner tool", "One guide. Track installs from its link.", "Installs from the guide", 10, "count", "Days 61 to 90", "Only worth doing once the ECS path can be evaluated end to end."),
  exp("x10", "Adoption intervention", "Help connecting the second repository", "Customers that connect a second repository within 30 days retain better; a 20-minute call makes that happen.", "Organisations with one active repository", "Offer the call to alternate organisations.", "Second repository connected within 30 days", 40, "%", "Days 31 to 90", "Expansion inside an account is the cheapest growth there is."),
];

/**
 * Competitive positioning, from Proofline's own comparison pages (read 2026-12-01).
 * Columns are kinds of evidence a review can draw on. A mark means the comparison page
 * attributes that capability to the product; it is not my assessment of quality.
 */
export const EVIDENCE_KINDS = ["Reads the change", "Team rules and tools", "Runs code in a sandbox", "Cloud and runtime posture", "Recorded state of the deploy target"] as const;
export interface Positioned { name: string; note: string; marks: number[]; url: string; self?: "today" | "partner" }
export const POSITIONING: Positioned[] = [
  { name: "CodeRabbit", note: "Repository analysis, team instructions, linked repositories, external tools. Proofline's page concedes IDE and CLI reviews and cross-repository context.", marks: [1, 1, 0, 0, 0], url: U.coderabbit },
  { name: "GitHub Copilot code review", note: "Custom instructions, agent skills and MCP servers, with a hand-off to its coding agent.", marks: [1, 1, 0, 0, 0], url: "https://proofline.sh/compare/github-copilot/" },
  { name: "Claude Code Review", note: "Several agents investigate and a verification step checks findings before publishing.", marks: [1, 1, 0, 0, 0], url: "https://proofline.sh/compare/claude-code/" },
  { name: "Greptile", note: "Runs relevant code in a sandbox and attaches logs and scripts. A pass there says nothing about production configuration.", marks: [1, 1, 1, 0, 0], url: "https://proofline.sh/compare/greptile/" },
  { name: "CodeAnt AI", note: "Adds cloud misconfiguration, attack-path and runtime security. The page says infrastructure context is not exclusive to Proofline.", marks: [1, 1, 0, 1, 0], url: "https://proofline.sh/compare/codeant/" },
  { name: "Proofline, new workspace today", note: "Exact-commit review, review rules, accepted-risk memory, optional sandbox checks. Environment checks are currently disabled.", marks: [1, 1, 1, 0, 0], url: U.coderabbit, self: "today" },
  { name: "Proofline, with environment checks", note: "The same, plus findings that cite a recorded snapshot of the environment the change deploys into. Design partners only, for now.", marks: [1, 1, 1, 0, 1], url: U.checks, self: "partner" },
];
/** The founder's own argument for the product available today, from his November essay. */
export const FOUNDER_ARGUMENT = {
  url: "https://proofline.sh/blog/managing-your-own-ai-code-review/",
  points: [
    "The objection he hears: engineers already run a review command in their coding agent, so why add a tool?",
    "His answer is the last 20%: remembering an accepted risk so the same warning is not repeated, and telling a one-off worker from a service that runs dozens of copies.",
    "Control stays with the team: which model reads the code, where the money goes, rules owned by the engineers who own the service.",
    "He says plainly that environment checks are disabled while Kian rolls out, and that the production connection budget stays an open question until then.",
    "His suggested trial: run it beside the usual review on a repository the team knows, through a second push and into the next pull request.",
  ],
};
